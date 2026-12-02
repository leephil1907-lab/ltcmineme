// Persistence adapter for the deposit watcher.
//
// Uses the service role, so it must never be reachable from a browser: the
// server keeps this key in its own environment and RLS is bypassed on purpose
// for financial writes. Every table it touches has RLS enabled with no client
// write policy (see supabase/migrations/20261201170000_ltcmineme_core.sql).

const REST = "/rest/v1";

function requireConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("Deposit watcher needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }
  return { url, key };
}

function encode(value) {
  return encodeURIComponent(String(value));
}

export function createSupabaseDb({ url = null, serviceKey = null, timeoutMs = 12000 } = {}) {
  const config = url && serviceKey ? { url, key: serviceKey } : requireConfig();

  async function request(path, { method = "GET", body, prefer } = {}) {
    const response = await fetch(`${config.url}${REST}${path}`, {
      method,
      headers: {
        apikey: config.key,
        authorization: `Bearer ${config.key}`,
        "content-type": "application/json",
        ...(prefer ? { prefer: prefer } : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const detail = data?.message || data?.error || `HTTP ${response.status}`;
      throw new Error(`supabase ${method} ${path.split("?")[0]}: ${detail}`);
    }
    return data;
  }

  return {
    async listWallets() {
      const rows = await request("/wallets?select=id,user_id,address,network");
      return Array.isArray(rows) ? rows : [];
    },

    async getDeposit(txid) {
      const rows = await request(`/deposits?txid=eq.${encode(txid)}&select=*&limit=1`);
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    },

    /**
     * Deposits still worth asking the chain about. Deliberately includes
     * 'confirmed' rows: a deep reorg must be detectable, not assumed away.
     */
    async listOpenDeposits(limit = 200) {
      const rows = await request(
        `/deposits?status=not.eq.rejected&select=*&order=first_seen_at.desc&limit=${Number(limit) || 200}`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async insertDeposit(row) {
      const rows = await request(`/deposits?on_conflict=txid`, {
        method: "POST",
        body: row,
        prefer: "return=representation,resolution=merge-duplicates"
      });
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    },

    async updateDeposit(txid, patch) {
      const rows = await request(`/deposits?txid=eq.${encode(txid)}`, {
        method: "PATCH",
        body: patch,
        prefer: "return=representation"
      });
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    },

    async getLedgerTransaction(idempotencyKey) {
      const rows = await request(
        `/ledger_transactions?idempotency_key=eq.${encode(idempotencyKey)}&select=id,event_type,asset,created_at&limit=1`
      );
      return Array.isArray(rows) && rows.length ? rows[0] : null;
    },

    /**
     * Return an existing account by code or create it. Account creation is
     * additive only: a code is never repointed at a different owner.
     */
    async ensureAccount({ code, accountType, ownerUserId = null }) {
      const existing = await request(`/ledger_accounts?account_code=eq.${encode(code)}&select=id,account_code,account_type&limit=1`);
      if (Array.isArray(existing) && existing.length) return existing[0];
      const payload = {
        account_code: code,
        account_type: accountType,
        owner_user_id: ownerUserId,
        asset: "LTC"
      };
      try {
        const created = await request(`/ledger_accounts`, {
          method: "POST",
          body: payload,
          prefer: "return=representation"
        });
        return Array.isArray(created) && created.length ? created[0] : null;
      } catch (err) {
        // Another worker created it first (unique account_code): re-read.
        const raced = await request(`/ledger_accounts?account_code=eq.${encode(code)}&select=id,account_code,account_type&limit=1`);
        if (Array.isArray(raced) && raced.length) return raced[0];
        throw err;
      }
    },

    async postLedger({ idempotencyKey, eventType, asset, entries, metadata }) {
      return request(`/rpc/post_ledger_transaction`, {
        method: "POST",
        body: {
          p_idempotency_key: idempotencyKey,
          p_event_type: eventType,
          p_asset: asset,
          p_entries: entries,
          p_metadata: metadata || {}
        }
      });
    },

    async audit({ action, target_type, target_id, metadata }) {
      try {
        await request(`/audit_events`, {
          method: "POST",
          body: { action, target_type, target_id, actor_role: "service", metadata: metadata || {} },
          prefer: "return=minimal"
        });
      } catch {
        // Auditing must not roll back a posting that already committed.
      }
    }
  };
}
