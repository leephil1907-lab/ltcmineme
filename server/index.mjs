import http from "node:http";
import { randomUUID } from "node:crypto";
import { getLitecoinHealth, litecoinConfigured } from "./providers/litecoin-core.mjs";
import { getPoolHealth } from "./providers/pool-api.mjs";
import { DepositWatcher } from "./deposits/watcher.mjs";
import { DepositIntake } from "./deposits/intake.mjs";
import { EmissionService, ltcPerGhPerDay } from "./mining/emissions.mjs";
import { ContractService, PAYABLE_ASSETS, userAccountCode } from "./contracts/purchase.mjs";
import { WithdrawalService } from "./payouts/withdraw.mjs";
import { createSupabaseDb } from "./db.mjs";

const PORT = Number(process.env.PORT || 10000);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const allowedOrigins = new Set((process.env.CORS_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean));
const buckets = new Map();

// Deposit reconciliation runs only when a node, a database and an explicit
// switch are all present. Financial writes are never enabled by accident.
const DEPOSIT_WATCHER_INTERVAL_MS = Number(process.env.DEPOSIT_WATCHER_INTERVAL_MS || 120_000);
const DEPOSIT_REQUIRED_CONFIRMATIONS = Number(process.env.DEPOSIT_REQUIRED_CONFIRMATIONS || 6);
const PAYOUT_RECONCILE_INTERVAL_MS = Number(process.env.PAYOUT_RECONCILE_INTERVAL_MS || 60_000);
// Mining rewards run on their own switch. They need network data and a database;
// without either, nothing is credited and the run says why.
const MINING_EMISSIONS_INTERVAL_MS = Number(process.env.MINING_EMISSIONS_INTERVAL_MS || 600_000);
const MINING_POOL_FEE_PCT = Number(process.env.MINING_POOL_FEE_PCT ?? 3);
const miningEmissionsEnabled =
  process.env.MINING_EMISSIONS_ENABLED === "true" &&
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

const depositWatcherEnabled =
  process.env.DEPOSIT_WATCHER_ENABLED === "true" &&
  litecoinConfigured() &&
  Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

function startPayoutReconciliation() {
  if (!litecoinConfigured() || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return () => {};
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const result = await createWithdrawalService().reconcileBroadcasts();
      if (result.confirmed || result.errors.length) {
        process.stdout.write(`payout reconciliation: ${JSON.stringify(result)}\\n`);
      }
    } catch (err) {
      process.stderr.write(`payout reconciliation failed: ${err?.message || "unknown"}\\n`);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, PAYOUT_RECONCILE_INTERVAL_MS);
  if (typeof timer.unref === "function") timer.unref();
  void tick();
  return () => clearInterval(timer);
}

function createDepositWatcher() {
  return new DepositWatcher({
    db: createSupabaseDb(),
    requiredConfirmations: DEPOSIT_REQUIRED_CONFIRMATIONS,
    logger: (message) => process.stdout.write(`${message}\n`)
  });
}

/**
 * Withdrawals: validate the address, hold the balance, then let the node send.
 * Needs the same service-role credentials as purchases plus, for the send
 * itself, a reachable Litecoin node.
 */
function createWithdrawalService() {
  return new WithdrawalService({
    db: createSupabaseDb(),
    userAccountCode,
    logger: (message) => process.stdout.write(`${message}\n`)
  });
}

/**
 * Mining rewards: live network hashrate in, balanced ledger credits out.
 * The reader is the same cached snapshot the console shows, so a reward is
 * always computed from data a customer can see.
 */
function createEmissionService() {
  return new EmissionService({
    db: createSupabaseDb(),
    network: () => cachedFetch("network", 120_000, fetchNetworkSnapshot),
    poolFeePct: MINING_POOL_FEE_PCT,
    logger: (message) => process.stdout.write(`${message}\n`)
  });
}

/** Self-serve deposits: address issuing and the customer's deposit history. */
function createDepositIntake() {
  return new DepositIntake({
    db: createSupabaseDb(),
    requiredConfirmations: DEPOSIT_REQUIRED_CONFIRMATIONS,
    watcherEnabled: depositWatcherEnabled,
    logger: (message) => process.stdout.write(`${message}\n`)
  });
}

function createContractService() {
  return new ContractService({
    db: createSupabaseDb(),
    logger: (message) => process.stdout.write(`${message}\n`)
  });
}

/** Small JSON body reader. Bounded so a large upload cannot exhaust memory. */
function readJsonBody(req, limit = 8_192) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("payload_too_large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

function rateLimit(req, res) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = buckets.get(ip) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  buckets.set(ip, entry);
  if (entry.count > 120) { send(res, 429, { error: "rate_limited" }); return false; }
  if (buckets.size > 5000) buckets.clear();
  return true;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("vary", "Origin");
    res.setHeader("access-control-allow-headers", "authorization,content-type");
    res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  }
}

// ---- Live public data (cached server-side so visitor traffic never burns
// the free public-API quotas per client). Sources are attributed; on upstream
// failure the last good value is served flagged stale, or a 502 is returned —
// data is never substituted or invented.
const dataCache = new Map();

async function cachedFetch(key, ttlMs, fn) {
  const now = Date.now();
  const hit = dataCache.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value;
  try {
    const value = await fn();
    dataCache.set(key, { at: now, value });
    return value;
  } catch (err) {
    if (hit) return { ...hit.value, stale: true };
    throw err;
  }
}

async function upstreamJson(url, timeoutMs = 9000) {
  const response = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error("upstream_failed");
  return response.json();
}

const num = v => (typeof v === "number" && Number.isFinite(v) ? v : null);

async function fetchMarketSnapshot() {
  try {
    const d = await upstreamJson("https://api.coinpaprika.com/v1/tickers/ltc-litecoin");
    const q = d?.quotes?.USD;
    if (typeof q?.price === "number") {
      return {
        priceUsd: q.price,
        changePct24h: num(q.percent_change_24h) ?? 0,
        volumeUsd24h: num(q.volume_24h),
        marketCapUsd: num(q.market_cap),
        rank: num(d.rank),
        source: "CoinPaprika",
        updatedAt: new Date().toISOString()
      };
    }
  } catch { /* fall through to CoinGecko */ }
  const d2 = await upstreamJson("https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true");
  const l = d2?.litecoin;
  if (typeof l?.usd !== "number") throw new Error("market_upstream_failed");
  return {
    priceUsd: l.usd,
    changePct24h: num(l.usd_24h_change) ?? 0,
    volumeUsd24h: num(l.usd_24h_vol),
    marketCapUsd: num(l.usd_market_cap),
    rank: null,
    source: "CoinGecko",
    updatedAt: new Date().toISOString()
  };
}

async function fetchNetworkSnapshot() {
  const d = await upstreamJson("https://api.blockchair.com/litecoin/stats");
  const s = d?.data;
  if (num(s?.best_block_height) == null || num(s?.difficulty) == null) throw new Error("chain_upstream_failed");
  return {
    blockHeight: s.best_block_height,
    bestBlockTime: typeof s.best_block_time === "string" ? s.best_block_time : null,
    bestBlockHash: typeof s.best_block_hash === "string" ? s.best_block_hash : "",
    difficulty: s.difficulty,
    networkHashrateHs: num(s.hashrate_24h),
    nextDifficultyEstimate: num(s.next_difficulty_estimate),
    nextRetargetEstimate: typeof s.next_retarget_time_estimate === "string" ? s.next_retarget_time_estimate : null,
    mempoolTx: num(s.mempool_transactions) ?? 0,
    mempoolBytes: num(s.mempool_size) ?? 0,
    mempoolTps: num(s.mempool_tps) ?? 0,
    blocks24h: num(s.blocks_24h) ?? 0,
    tx24h: num(s.transactions_24h) ?? 0,
    medianFeeUsd24h: num(s.median_transaction_fee_usd_24h),
    suggestedFeePerByteSat: num(s.suggested_transaction_fee_per_byte_sat),
    nodes: num(s.nodes),
    source: "Blockchair",
    updatedAt: new Date().toISOString()
  };
}

async function fetchPriceHistory(days) {
  const d = await upstreamJson(`https://api.coingecko.com/api/v3/coins/litecoin/market_chart?vs_currency=usd&days=${days}`, 12000);
  const points = (d?.prices ?? []).map(([t, usd]) => ({ t, usd }));
  if (!points.length) throw new Error("history_upstream_failed");
  return { points, source: "CoinGecko", updatedAt: new Date().toISOString() };
}

async function supabase(path, { token, service = false } = {}) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("database_not_configured");
  const key = service ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  if (!key) throw new Error("database_credentials_incomplete");
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    headers: {
      apikey: key,
      authorization: `Bearer ${service ? key : token || key}`,
      "content-type": "application/json"
    },
    signal: AbortSignal.timeout(9000)
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error("database_request_failed");
  return data;
}

async function authenticate(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  if (!match) return null;
  const user = await supabase("/auth/v1/user", { token: match[1] });
  if (!user?.id) return null;
  // Financial actions wait until the address is confirmed: an unconfirmed
  // account is a typo waiting to lose money.
  return {
    id: user.id,
    email: user.email,
    token: match[1],
    verified: Boolean(user.email_confirmed_at || user.confirmed_at)
  };
}

async function requireAdmin(user) {
  if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error("admin_authorization_not_configured");
  const rows = await supabase(
    `/rest/v1/admin_roles?user_id=eq.${encodeURIComponent(user.id)}&active=eq.true&select=role&limit=1`,
    { service: true }
  );
  return Array.isArray(rows) && rows.length ? rows[0].role : null;
}

async function getInfrastructure() {
  const [litecoin, pool] = await Promise.all([getLitecoinHealth(), getPoolHealth()]);
  return { litecoin, miningPool: pool };
}

async function handle(req, res) {
  applyCors(req, res);
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (!rateLimit(req, res)) return;

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/") {
    send(res, 200, { service: "SilverHash API", status: "online", health: "/healthz", apiStatus: "/api/v1/status" });
    return;
  }
  if (req.method === "GET" && url.pathname === "/healthz") {
    send(res, 200, { ok: true, service: "silverhash-api", requestId: randomUUID() });
    return;
  }
  if (req.method === "GET" && url.pathname === "/api/v1/status") {
    const infrastructure = await getInfrastructure();
    send(res, 200, {
      api: "online",
      database: SUPABASE_URL && SUPABASE_ANON_KEY ? "configured" : "not_configured",
      adminAuthorization: SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY ? "configured" : "not_configured",
      ...infrastructure,
      payments: process.env.PAYOUT_PROVIDER_URL && process.env.PAYOUT_PROVIDER_TOKEN ? "configured" : "not_configured",
      depositWatcher: {
        enabled: depositWatcherEnabled,
        intervalMs: DEPOSIT_WATCHER_INTERVAL_MS,
        requiredConfirmations: DEPOSIT_REQUIRED_CONFIRMATIONS
      },
      purchases: SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? "configured" : "not_configured",
      miningEmissions: {
        enabled: miningEmissionsEnabled,
        intervalMs: MINING_EMISSIONS_INTERVAL_MS,
        poolFeePct: MINING_POOL_FEE_PCT
      },
      deposits: {
        asset: "LTC",
        addressIssuing: litecoinConfigured() ? "enabled" : "not_configured",
        watcher: depositWatcherEnabled ? "enabled" : "disabled"
      },
      observedAt: new Date().toISOString()
    });
    return;
  }

  // Public live-data endpoints (no auth required — public data only).
  if (req.method === "GET" && url.pathname === "/api/v1/market") {
    try {
      send(res, 200, await cachedFetch("market", 60_000, fetchMarketSnapshot));
    } catch {
      send(res, 502, { error: "market_data_unavailable", message: "Public market sources could not be reached. No data is substituted." });
    }
    return;
  }
  if (req.method === "GET" && url.pathname === "/api/v1/network") {
    try {
      send(res, 200, await cachedFetch("network", 120_000, fetchNetworkSnapshot));
    } catch {
      send(res, 502, { error: "chain_data_unavailable", message: "The chain data source could not be reached. No data is substituted." });
    }
    return;
  }
  if (req.method === "GET" && url.pathname === "/api/v1/network/history") {
    const days = Math.min(365, Math.max(1, Number(url.searchParams.get("days")) || 90));
    try {
      send(res, 200, await cachedFetch(`history:${days}`, 1_800_000, () => fetchPriceHistory(days)));
    } catch {
      send(res, 502, { error: "history_unavailable", message: "Price history source could not be reached." });
    }
    return;
  }

  // What one GH/s earns right now, before the pool fee. Public because it is
  // derived only from public chain data.
  if (req.method === "GET" && url.pathname === "/api/v1/mining/rate") {
    try {
      const network = await cachedFetch("network", 120_000, fetchNetworkSnapshot);
      const perDay = ltcPerGhPerDay({ networkHashrateHs: network?.networkHashrateHs });
      if (perDay == null) {
        send(res, 502, { error: "rate_unavailable", message: "The network hashrate is not available, so no rate can be quoted." });
        return;
      }
      const netOfFee = perDay * (1 - MINING_POOL_FEE_PCT / 100);
      send(res, 200, {
        ltcPerGhPerDay: Number(netOfFee.toFixed(12)),
        ltcPerGhPerHour: Number((netOfFee / 24).toFixed(12)),
        grossLtcPerGhPerDay: Number(perDay.toFixed(12)),
        poolFeePct: MINING_POOL_FEE_PCT,
        networkHashrateHs: Number(network.networkHashrateHs),
        source: network.source ?? null,
        observedAt: new Date().toISOString()
      });
    } catch {
      send(res, 502, { error: "rate_unavailable", message: "The network hashrate could not be read. No rate is invented." });
    }
    return;
  }

  let user;
  try {
    user = await authenticate(req);
  } catch {
    send(res, 503, { error: "authentication_service_unavailable" });
    return;
  }
  if (!user) { send(res, 401, { error: "authentication_required" }); return; }

  if (req.method === "GET" && url.pathname === "/api/v1/me") {
    send(res, 200, { id: user.id, email: user.email });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/v1/overview") {
    try {
      const [contracts, ledger, wallets, deposits, payouts] = await Promise.all([
        supabase("/rest/v1/mining_contracts?select=id,name,algorithm,hashrate,hashrate_unit,starts_at,ends_at,status,principal_ltc,created_at&order=created_at.desc", { token: user.token }),
        supabase("/rest/v1/ledger_entries?select=id,transaction_ref,direction,amount,asset,event_type,status,external_txid,created_at,posted_at&order=created_at.desc&limit=100", { token: user.token }),
        supabase("/rest/v1/wallets?select=id,network,address,label,verified_at,created_at&order=created_at.desc", { token: user.token }),
        supabase("/rest/v1/deposits?select=id,txid,amount_ltc,confirmations,required_confirmations,status,first_seen_at,confirmed_at&order=first_seen_at.desc&limit=100", { token: user.token }),
        supabase("/rest/v1/payouts?select=id,destination_address,amount_ltc,fee_ltc,status,txid,created_at,updated_at&order=created_at.desc&limit=100", { token: user.token })
      ]);
      send(res, 200, { user: { id: user.id, email: user.email }, contracts, ledger, wallets, deposits, payouts, observedAt: new Date().toISOString() });
    } catch {
      send(res, 503, { error: "account_data_unavailable", message: "The account database is not configured or the account schema is not ready." });
    }
    return;
  }

  if (url.pathname.startsWith("/api/admin/")) {
    let role;
    try { role = await requireAdmin(user); } catch {
      send(res, 503, { error: "admin_authorization_unavailable" });
      return;
    }
    if (!role) { send(res, 403, { error: "admin_access_denied" }); return; }
    if (req.method === "GET" && url.pathname === "/api/admin/summary") {
      const infrastructure = await getInfrastructure();
      send(res, 200, {
        role,
        infrastructure: { litecoin: infrastructure.litecoin, pool: infrastructure.miningPool },
        databaseConfigured: Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY),
        payoutProviderConfigured: Boolean(process.env.PAYOUT_PROVIDER_URL && process.env.PAYOUT_PROVIDER_TOKEN),
        depositWatcherEnabled
      });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/admin/payouts") {
      if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        send(res, 503, { error: "payouts_not_configured" });
        return;
      }
      try {
        const payouts = await createSupabaseDb().listPayoutsForAdmin();
        send(res, 200, { payouts, observedAt: new Date().toISOString() });
      } catch (err) {
        send(res, 503, { error: "payouts_unavailable", message: err?.message || "Payouts could not be loaded." });
      }
      return;
    }
    const approvePrefix = "/api/admin/payouts/";
    const approveSuffix = "/approve";
    const isApproveRoute = url.pathname.startsWith(approvePrefix) && url.pathname.endsWith(approveSuffix);
    const payoutId = isApproveRoute ? url.pathname.slice(approvePrefix.length, -approveSuffix.length) : "";
    if (req.method === "POST" && isApproveRoute && payoutId && !payoutId.includes("/")) {
      if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
        send(res, 503, { error: "payouts_not_configured" });
        return;
      }
      try {
        const result = await createWithdrawalService().approve(decodeURIComponent(payoutId), user.id);
        send(res, 200, result);
      } catch (err) {
        send(res, Number.isInteger(err?.status) ? err.status : 502, {
          error: err?.code || "payout_approval_failed",
          message: err?.message || "The payout could not be approved."
        });
      }
      return;
    }
    // Manual reconciliation, so an operator can run a pass without waiting for
    // the interval. Same code path, same idempotency guarantees.
    if (req.method === "POST" && url.pathname === "/api/admin/deposits/sync") {
      if (!depositWatcherEnabled) {
        send(res, 503, {
          error: "deposit_watcher_not_configured",
          message: "Set DEPOSIT_WATCHER_ENABLED=true, the LTC_RPC_* credentials and SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY."
        });
        return;
      }
      const summary = await createDepositWatcher().syncOnce();
      send(res, 200, { role, ...summary, observedAt: new Date().toISOString() });
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/admin/mining/run") {
      const summary = await createEmissionService().runOnce();
      send(res, summary.errors.length && !summary.credited ? 503 : 200, { role, ...summary, observedAt: new Date().toISOString() });
      return;
    }
    send(res, 404, { error: "not_found" });
    return;
  }

  // Spendable balance for the signed-in user: the liability account the deposit
  // watcher credits. Read server-side so the browser never derives money itself.
  if (req.method === "GET" && url.pathname === "/api/v1/balance") {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "balance_not_configured",
        message: "Balances require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    try {
      const db = createSupabaseDb();
      // One balance per settlement asset. Contracts are payable in LTC or USDT
      // only; no other asset is read or reported.
      const balances = {};
      const accounts = {};
      for (const asset of PAYABLE_ASSETS) {
        const account = await db.ensureAccount({
          code: userAccountCode(user.id, asset),
          accountType: "liability",
          ownerUserId: user.id,
          asset
        });
        balances[asset] = Number(Number(await db.getAccountBalance(account.id)).toFixed(8));
        accounts[asset] = account.account_code;
      }
      send(res, 200, {
        balances,
        accounts,
        availableLtc: balances.LTC,
        observedAt: new Date().toISOString()
      });
    } catch {
      send(res, 503, { error: "balance_unavailable", message: "The balance could not be read from the ledger." });
    }
    return;
  }

  // Buy a published plan with posted balance. The contract is reserved as
  // 'pending', the purchase is posted under contract:<key>, then it is marked
  // active — so a retry resumes rather than double-charging.
  if (req.method === "POST" && url.pathname === "/api/v1/contracts/purchase") {
    if (!user.verified) {
      send(res, 403, {
        error: "email_not_verified",
        message: "Confirm your email address to buy a plan. Open the link we sent you, or resend it from the account screen."
      });
      return;
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "purchases_not_configured",
        message: "Purchases require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      send(res, 400, { error: "invalid_json" });
      return;
    }
    let market;
    try {
      market = await cachedFetch("market", 60_000, fetchMarketSnapshot);
    } catch {
      send(res, 503, {
        error: "price_unavailable",
        message: "The LTC/USD rate could not be reached, so no LTC amount can be quoted. No rate is invented."
      });
      return;
    }
    try {
      const result = await createContractService().purchase({
        userId: user.id,
        offerId: String(body?.offer_id || ""),
        quantity: Number(body?.quantity ?? 1),
        idempotencyKey: String(body?.idempotency_key || ""),
        ltcUsdPrice: market?.priceUsd,
        asset: String(body?.asset || "LTC").toUpperCase()
      });
      send(res, result.replayed ? 200 : 201, result);
    } catch (err) {
      const status = Number.isInteger(err?.status) ? err.status : 500;
      send(res, status, {
        error: err?.code || "purchase_failed",
        message: err?.message || "The purchase could not be completed.",
        ...(err?.detail && Object.keys(err.detail).length ? { detail: err.detail } : {})
      });
    }
    return;
  }

  // ---- self-serve deposits -------------------------------------------------
  // The address, the pending payment and its confirmation depth, in one read.
  if (req.method === "GET" && url.pathname === "/api/v1/deposits") {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "deposits_not_configured",
        message: "Deposits require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    try {
      send(res, 200, await createDepositIntake().overview(user.id));
    } catch (err) {
      send(res, Number.isInteger(err?.status) ? err.status : 503, {
        error: err?.code || "deposits_unavailable",
        message: err?.message || "The deposit account could not be read."
      });
    }
    return;
  }

  // Issue (or hand back) the customer's own Litecoin address.
  if (req.method === "POST" && url.pathname === "/api/v1/deposits/address") {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "deposits_not_configured",
        message: "Deposits require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    try {
      const intake = createDepositIntake();
      const { wallet, created } = await intake.ensureAddress(user.id);
      send(res, created ? 201 : 200, {
        address: wallet.address,
        network: wallet.network || "litecoin-mainnet",
        asset: "LTC",
        created,
        requiredConfirmations: intake.availability().requiredConfirmations
      });
    } catch (err) {
      send(res, Number.isInteger(err?.status) ? err.status : 500, {
        error: err?.code || "address_unavailable",
        message: err?.message || "A deposit address could not be issued."
      });
    }
    return;
  }

  // "Check now": reconcile this customer's deposits against the chain.
  if (req.method === "POST" && url.pathname === "/api/v1/deposits/check") {
    if (!depositWatcherEnabled) {
      send(res, 503, {
        error: "deposit_watcher_not_configured",
        message: "Checking now needs DEPOSIT_WATCHER_ENABLED=true, the LTC_RPC_* credentials and the service-role key. Deposits still credit automatically once the watcher runs."
      });
      return;
    }
    try {
      const summary = await createDepositWatcher().reconcileUser(user.id);
      send(res, 200, { ...summary, deposits: await createDepositIntake().overview(user.id) });
    } catch (err) {
      send(res, 503, { error: "deposit_check_failed", message: err?.message || "The check could not run." });
    }
    return;
  }

  // Withdrawal screen data: balance, today's allowance and the last requests.
  if (req.method === "GET" && url.pathname === "/api/v1/payouts") {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "payouts_not_configured",
        message: "Withdrawals require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    try {
      send(res, 200, { ...(await createWithdrawalService().summary(user.id)), observedAt: new Date().toISOString() });
    } catch (err) {
      send(res, Number.isInteger(err?.status) ? err.status : 503, {
        error: err?.code || "payouts_unavailable",
        message: err?.message || "The withdrawal account could not be read."
      });
    }
    return;
  }

  // Ask for LTC to an external address. The amount is held on the ledger before
  // anything is sent, so a retry or a second tab cannot spend it twice.
  if (req.method === "POST" && url.pathname === "/api/v1/payouts") {
    if (!user.verified) {
      send(res, 403, {
        error: "email_not_verified",
        message: "Confirm your email address to withdraw. Open the link we sent you, or resend it from the account screen."
      });
      return;
    }
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      send(res, 503, {
        error: "payouts_not_configured",
        message: "Withdrawals require SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API service."
      });
      return;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      send(res, 400, { error: "invalid_json" });
      return;
    }
    try {
      const result = await createWithdrawalService().request({
        userId: user.id,
        amountLtc: body?.amount_ltc,
        address: body?.address
      });
      send(res, result.sent ? 201 : 202, result);
    } catch (err) {
      send(res, Number.isInteger(err?.status) ? err.status : 500, {
        error: err?.code || "withdrawal_failed",
        message: err?.message || "The withdrawal could not be requested.",
        ...(err?.detail && Object.keys(err.detail).length ? { detail: err.detail } : {})
      });
    }
    return;
  }

  if (url.pathname.startsWith("/api/v1/")) {
    send(res, 501, { error: "not_implemented", message: "This operation is not enabled until its verified provider and financial workflow are configured." });
    return;
  }
  send(res, 404, { error: "not_found" });
}

const server = http.createServer((req, res) => {
  for (const [key, value] of Object.entries({
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'"
  })) res.setHeader(key, value);
  handle(req, res).catch(() => send(res, 500, { error: "internal_error" }));
});
server.listen(PORT, "0.0.0.0", () => process.stdout.write(`SilverHash API listening on ${PORT}\n`));

if (miningEmissionsEnabled) {
  const stopEmissions = createEmissionService().start({ intervalMs: MINING_EMISSIONS_INTERVAL_MS });
  process.on("SIGTERM", stopEmissions);
  process.on("SIGINT", stopEmissions);
  process.stdout.write(`mining rewards enabled: every ${MINING_EMISSIONS_INTERVAL_MS}ms, pool fee ${MINING_POOL_FEE_PCT}%\n`);
}

const stopPayoutReconciliation = startPayoutReconciliation();
process.on("SIGTERM", stopPayoutReconciliation);
process.on("SIGINT", stopPayoutReconciliation);

if (depositWatcherEnabled) {
  const stopDepositWatcher = createDepositWatcher().start({ intervalMs: DEPOSIT_WATCHER_INTERVAL_MS });
  process.on("SIGTERM", stopDepositWatcher);
  process.on("SIGINT", stopDepositWatcher);
  process.stdout.write(
    `deposit watcher enabled: every ${DEPOSIT_WATCHER_INTERVAL_MS}ms, ${DEPOSIT_REQUIRED_CONFIRMATIONS} confirmations\n`
  );
}
