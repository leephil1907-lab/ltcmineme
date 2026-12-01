const required = ["LTC_RPC_URL", "LTC_RPC_USER", "LTC_RPC_PASSWORD"];
export function litecoinConfigured() {
  return required.every((key) => Boolean(process.env[key]));
}
export async function litecoinRpc(method, params = []) {
  if (!litecoinConfigured()) throw new Error("Litecoin Core RPC is not configured");
  const auth = Buffer.from(`${process.env.LTC_RPC_USER}:${process.env.LTC_RPC_PASSWORD}`).toString("base64");
  const response = await fetch(process.env.LTC_RPC_URL, {
    method: "POST",
    headers: { authorization: `Basic ${auth}`, "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "1.0", id: "ltcmineme-api", method, params }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Litecoin RPC returned HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "Litecoin RPC error");
  return payload.result;
}
export async function getLitecoinHealth() {
  if (!litecoinConfigured()) return { configured: false, state: "not_configured" };
  try {
    const info = await litecoinRpc("getblockchaininfo");
    return { configured: true, state: "connected", chain: info.chain, blocks: info.blocks, headers: info.headers, initialBlockDownload: info.initialblockdownload };
  } catch {
    return { configured: true, state: "unreachable" };
  }
}
