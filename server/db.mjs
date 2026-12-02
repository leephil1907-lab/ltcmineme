// Persistence adapter (service role) shared by the deposit watcher and the
// contract purchase service.
//
// This key bypasses RLS on purpose and must never reach a browser: it lives in
// the API service's own environment. Every table it writes has RLS enabled with
// no client write policy (see supabase/migrations/20261201170000_ltcmineme_core.sql).

const REST = "/rest/v1";

function requireConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("Requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }
  return { url, key };
}

const encode = (value) => encodeURIComponent(String(value));

export function createSupabaseDb({ url = null, serviceKey = null, timeoutMs = 12000 } = {}) {
  const config = url && serviceKey ? { url, key: serviceKey } : requireConfig();

  async function request(path, { method = "GET", body, prefer } = {}) {
    const response = await fetch(`${config.url}${REST}${path}`, {
      method,
      headers: {
        apikey: config.key,
        authorization: `Bearer ${config.key}`,
        "content-type": "application/json",
        ...(prefer ? { prefer } : {})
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

  const first = (rows) => (Array.isArray(rows) && rows.length ? rows[0] : null);

  return {
    // ---- deposits ----
    async listWallets() {
      const rows = await request("/wallets?select=id,user_id,address,network");
      return Array.isArray(rows) ? rows : [];
    },

    async getDeposit(txid) {
      return first(await request(`/deposits?txid=eq.${encode(txid)}&select=*&limit=1`));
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
      return first(
        await request(`/deposits?on_conflict=txid`, {
          method: "POST",
          body: row,
          prefer: "return=representation,resolution=merge-duplicates"
        })
      );
    },

    async updateDeposit(txid, patch) {
      return first(
        await request(`/deposits?txid=eq.${encode(txid)}`, {
          method: "PATCH",
          body: patch,
          prefer: "return=representation"
        })
      );
    },

    /** The customer's deposit address for a network, if one was issued. */
    async getWalletForUser(userId, network = "litecoin-mainnet") {
      return first(
        await request(
          `/wallets?user_id=eq.${encode(userId)}&network=eq.${encode(network)}&select=*&limit=1`
        )
      );
    },

    async insertWallet(row) {
      return first(
        await request(`/wallets`, {
          method: "POST",
          body: row,
          prefer: "return=representation"
        })
      );
    },

    async listDepositsForUser(userId, limit = 20) {
      const rows = await request(
        `/deposits?user_id=eq.${encode(userId)}&select=*&order=first_seen_at.desc&limit=${Number(limit) || 20}`
      );
      return Array.isArray(rows) ? rows : [];
    },

    // ---- payouts & allowances ----
    /** Active contracts, with the plan each one was bought from. */
    async listActiveContracts(userId) {
      const rows = await request(
        `/mining_contracts?user_id=eq.${encode(userId)}&status=eq.active&select=id,offer_id,name,status,hashrate,hashrate_unit&order=created_at.desc`
      );
      return Array.isArray(rows) ? rows : [];
    },

    /** Every active contract across the platform — the emission run's input. */
    async listActiveContractsAll() {
      const rows = await request(
        "/mining_contracts?status=eq.active&select=id,user_id,offer_id,name,hashrate,hashrate_unit,starts_at,ends_at&order=created_at.asc"
      );
      return Array.isArray(rows) ? rows : [];
    },

    async listPayoutsSince(userId, sinceIso) {
      const rows = await request(
        `/payouts?user_id=eq.${encode(userId)}&created_at=gte.${encode(sinceIso)}&select=id,amount_ltc,status,created_at`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async listPayoutsForAdmin(limit = 100) {
      const rows = await request(
        `/payouts?status=in.(requested,approved,broadcasting)&select=id,user_id,destination_address,amount_ltc,fee_ltc,status,txid,created_at,updated_at&order=created_at.asc&limit=${Number(limit) || 100}`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async getPayout(id) {
      return first(await request(`/payouts?id=eq.${encode(id)}&select=*&limit=1`));
    },

    /** Atomic claim: only one admin request can move a payout out of requested. */
    async claimPayout(id, actorUserId) {
      return first(await request(`/payouts?id=eq.${encode(id)}&status=eq.requested`, {
        method: "PATCH",
        body: { status: "approved", reviewed_by: actorUserId, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        prefer: "return=representation"
      }));
    },

    async listBroadcastingPayouts(limit = 250) {
      const rows = await request(
        `/payouts?status=eq.broadcasting&txid=not.is.null&select=id,user_id,amount_ltc,txid,status&order=updated_at.asc&limit=${Number(limit) || 250}`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async listPayoutsForUser(userId, limit = 25) {
      const rows = await request(
        `/payouts?user_id=eq.${encode(userId)}&select=*&order=created_at.desc&limit=${Number(limit) || 25}`
      );
      return Array.isArray(rows) ? rows : [];
    },

    async insertPayout(row) {
      return first(
        await request(`/payouts`, {
          method: "POST",
          body: row,
          prefer: "return=representation"
        })
      );
    },

    async updatePayout(id, patch) {
      return first(
        await request(`/payouts?id=eq.${encode(id)}`, {
          method: "PATCH",
          body: { ...patch, updated_at: new Date().toISOString() },
          prefer: "return=representation"
        })
      );
    },

    // ---- ledger ----
    async getLedgerTransaction(idempotencyKey) {
      return first(
        await request(
          `/ledger_transactions?idempotency_key=eq.${encode(idempotencyKey)}&select=id,event_type,asset,created_at&limit=1`
        )
      );
    },

    /**
     * Return an existing account by code or create it. Account creation is
     * additive only: a code is never repointed at a different owner.
     */
    async ensureAccount({ code, accountType, ownerUserId = null, asset = "LTC" }) {
      const existing = await request(
        `/ledger_accounts?account_code=eq.${encode(code)}&select=id,account_code,account_type,asset&limit=1`
      );
      if (Array.isArray(existing) && existing.length) return existing[0];
      const payload = {
        account_code: code,
        account_type: accountType,
        owner_user_id: ownerUserId,
        asset
      };
      try {
        const created = await request(`/ledger_accounts`, {
          method: "POST",
          body: payload,
          prefer: "return=representation"
        });
        return first(created);
      } catch (err) {
        // Another worker created it first (unique account_code): re-read.
        const raced = await request(
          `/ledger_accounts?account_code=eq.${encode(code)}&select=id,account_code,account_type,asset&limit=1`
        );
        if (Array.isArray(raced) && raced.length) return raced[0];
        throw err;
      }
    },

    /**
     * Signed balance of one account from posted entries: credits minus debits.
     * Summed in the API rather than the database so the number matches exactly
     * the entries an auditor sees. Replace with an aggregate view if this ever
     * has to run over a large posting history.
     */
    async getAccountBalance(accountId) {
      const rows = await request(
        `/ledger_entries?account_id=eq.${encode(accountId)}&status=eq.posted&select=direction,amount`
      );
      if (!Array.isArray(rows)) return 0;
      return rows.reduce(
        (total, row) => total + (row.direction === "credit" ? 1 : -1) * Number(row.amount || 0),
        0
      );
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
    },

    // ---- marketplace & contracts ----
    async getOffer(id) {
      return first(await request(`/market_offers?id=eq.${encode(id)}&select=*&limit=1`));
    },

    /** Insert, or return null when the external ref already exists (unique). */
    async insertContract(row) {
      return first(
        await request(`/mining_contracts?on_conflict=external_contract_ref`, {
          method: "POST",
          body: row,
          prefer: "return=representation,resolution=ignore-duplicates"
        })
      );
    },

    async getContractByRef(ref) {
      return first(
        await request(`/mining_contracts?external_contract_ref=eq.${encode(ref)}&select=*&limit=1`)
      );
    },

    async updateContract(id, patch) {
      return first(
        await request(`/mining_contracts?id=eq.${encode(id)}`, {
          method: "PATCH",
          body: { ...patch, updated_at: new Date().toISOString() },
          prefer: "return=representation"
        })
      );
    },

    /**
     * Compare-and-set on remaining slots. The `available_slots=eq.<expected>`
     * filter makes this a guarded decrement: if another purchase won the race,
     * zero rows match and the caller is told the count changed.
     */
    async decrementSlots(offerId, expected, next) {
      const rows = await request(
        `/market_offers?id=eq.${encode(offerId)}&available_slots=eq.${Number(expected)}`,
        {
          method: "PATCH",
          body: { available_slots: Number(next), updated_at: new Date().toISOString() },
          prefer: "return=representation"
        }
      );
      return Array.isArray(rows) && rows.length > 0;
    }
  };
}
