import http from "node:http";
import { randomUUID } from "node:crypto";
import { getLitecoinHealth } from "./providers/litecoin-core.mjs";
import { getPoolHealth } from "./providers/pool-api.mjs";

const PORT = Number(process.env.PORT || 10000);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const allowedOrigins = new Set((process.env.CORS_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean));
const buckets = new Map();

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
    res.setHeader("access-control-allow-methods", "GET,OPTIONS");
  }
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
  return user?.id ? { id: user.id, email: user.email, token: match[1] } : null;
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
      observedAt: new Date().toISOString()
    });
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
        payoutProviderConfigured: Boolean(process.env.PAYOUT_PROVIDER_URL && process.env.PAYOUT_PROVIDER_TOKEN)
      });
      return;
    }
    send(res, 404, { error: "not_found" });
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
