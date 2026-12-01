import http from "node:http";
import { randomUUID } from "node:crypto";
import { getLitecoinHealth } from "./providers/litecoin-core.mjs";
import { getPoolHealth } from "./providers/pool-api.mjs";

const PORT = Number(process.env.PORT || 10000);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const allowedOrigins = new Set((process.env.CORS_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean));
const buckets = new Map();

function send(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(JSON.stringify(body));
}
function rateLimit(req, res) {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const entry = buckets.get(ip) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count++;
  buckets.set(ip, entry);
  if (entry.count > 120) { send(res, 429, { error: "rate_limited" }); return false; }
  if (buckets.size > 5000) buckets.clear();
  return true;
}
function cors(req, res) {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("access-control-allow-origin", origin);
    res.setHeader("vary", "Origin");
    res.setHeader("access-control-allow-headers", "authorization,content-type");
    res.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  }
}
async function supabase(path, { method = "GET", token, body, service = false } = {}) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error("Supabase is not configured");
  const key = service ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  if (!key) throw new Error("Server database credential is not configured");
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${service ? key : token || key}`,
      "content-type": "application/json",
      ...(body ? { prefer: "return=representation" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(9000)
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || data?.msg || `Supabase request failed (${response.status})`);
  return data;
}
async function authenticate(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  if (!match) return null;
  const user = await supabase("/auth/v1/user", { token: match[1] });
  return user?.id ? { id: user.id, email: user.email, token: match[1] } : null;
}
async function requireAdmin(user) {
  if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error("Admin authorization is not configured");
  const rows = await supabase(`/rest/v1/admin_roles?user_id=eq.${encodeURIComponent(user.id)}&active=eq.true&select=role&limit=1`, { service: true });
  return Array.isArray(rows) && rows.length > 0 ? rows[0].role : null;
}
async function handle(req, res) {
  cors(req, res);
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (!rateLimit(req, res)) return;
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/healthz") {
    send(res, 200, { ok: true, service: "ltcmineme-api", requestId: randomUUID() }); return;
  }
  if (req.method === "GET" && url.pathname === "/api/v1/status") {
    const [litecoin, pool] = await Promise.all([getLitecoinHealth(), getPoolHealth()]);
    send(res, 200, { api: "online", database: SUPABASE_URL && SUPABASE_ANON_KEY ? "configured" : "not_configured", litecoin, miningPool: pool, payments: process.env.PAYMENT_PROVIDER ? "configured" : "not_configured", observedAt: new Date().toISOString() }); return;
  }
  let user;
  try { user = await authenticate(req); } catch (error) { send(res, 503, { error: "auth_unavailable", detail: error.message }); return; }
  if (!user) { send(res, 401, { error: "authentication_required" }); return; }
  if (req.method === "GET" && url.pathname === "/api/v1/me") {
    send(res, 200, { id: user.id, email: user.email }); return;
  }
  if (url.pathname.startsWith("/api/admin/")) {
    let role;
    try { role = await requireAdmin(user); } catch (error) { send(res, 503, { error: "admin_authorization_unavailable", detail: error.message }); return; }
    if (!role) { send(res, 403, { error: "admin_access_denied" }); return; }
    if (req.method === "GET" && url.pathname === "/api/admin/summary") {
      const [litecoin, pool] = await Promise.all([getLitecoinHealth(), getPoolHealth()]);
      send(res, 200, { role, infrastructure: { litecoin, pool }, databaseConfigured: Boolean(SUPABASE_SERVICE_ROLE_KEY), payoutProviderConfigured: Boolean(process.env.PAYOUT_PROVIDER_URL && process.env.PAYOUT_PROVIDER_TOKEN) }); return;
    }
    send(res, 404, { error: "not_found" }); return;
  }
  if (url.pathname.startsWith("/api/v1/")) { send(res, 501, { error: "not_implemented", message: "This operation is not enabled until its verified provider and ledger workflow are configured." }); return; }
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
server.listen(PORT, "0.0.0.0", () => process.stdout.write(`LTCMineMe API listening on ${PORT}\n`));
