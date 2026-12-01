export function poolConfigured() {
  return Boolean(process.env.MINING_POOL_API_URL && process.env.MINING_POOL_API_TOKEN);
}
export async function getPoolHealth() {
  if (!poolConfigured()) return { configured: false, state: "not_configured" };
  try {
    const response = await fetch(new URL("/health", process.env.MINING_POOL_API_URL), {
      headers: { authorization: `Bearer ${process.env.MINING_POOL_API_TOKEN}` },
      signal: AbortSignal.timeout(8000)
    });
    return { configured: true, state: response.ok ? "connected" : "degraded" };
  } catch {
    return { configured: true, state: "unreachable" };
  }
}
