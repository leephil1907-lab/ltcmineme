// In-memory persistence adapter for tests.
//
// Enforces the same invariants as post_ledger_transaction(): at least two
// entries, a balanced debit/credit total, positive amounts on existing
// accounts, and a unique idempotency key that cannot be reused with a
// different payload. Kept deliberately strict, so a watcher or purchase bug
// fails here rather than only in production.

export function createMemoryDb({ wallets = [] } = {}) {
  const walletRows = wallets.map((wallet) => ({ id: wallet.id || `wallet-${wallet.address}`, ...wallet }));
  const deposits = new Map();
  const accounts = new Map();
  const ledgerTransactions = new Map();
  const entries = [];
  const audits = [];
  const offers = new Map();
  const contracts = new Map();
  const payouts = new Map();
  let accountSeq = 0;
  let contractSeq = 0;

  const averageBalance = (accountId) =>
    entries
      .filter((entry) => entry.account_id === accountId && entry.status !== "reversed")
      .reduce((total, entry) => total + (entry.direction === "credit" ? 1 : -1) * Number(entry.amount), 0);

  return {
    // exposed for assertions
    deposits,
    accounts,
    ledgerTransactions,
    entries,
    audits,
    offers,
    contracts,
    payouts,

    // ---- wallets & deposits (deposit watcher) ----
    async listWallets() {
      return walletRows.map((wallet) => ({ ...wallet }));
    },
    async getWalletForUser(userId, network = "litecoin-mainnet") {
      const row = walletRows.find((w) => w.user_id === userId && (w.network ?? "litecoin-mainnet") === network);
      return row ? { ...row } : null;
    },
    async insertWallet(row) {
      const duplicate = walletRows.some((w) => w.address === row.address);
      if (duplicate) throw new Error('duplicate key value violates unique constraint "wallets_network_address_key"');
      const created = { id: `wallet-${walletRows.length + 1}`, network: "litecoin-mainnet", ...row };
      walletRows.push(created);
      return { ...created };
    },
    async listDepositsForUser(userId, limit = 20) {
      return [...deposits.values()]
        .filter((d) => d.user_id === userId)
        .sort((a, b) => new Date(b.first_seen_at).getTime() - new Date(a.first_seen_at).getTime())
        .slice(0, limit)
        .map((d) => ({ ...d }));
    },
    async getDeposit(txid) {
      const row = deposits.get(txid);
      return row ? { ...row } : null;
    },
    async listOpenDeposits(limit = 200) {
      return [...deposits.values()].filter((d) => d.status !== "rejected").slice(0, limit).map((d) => ({ ...d }));
    },
    async insertDeposit(row) {
      if (deposits.has(row.txid)) {
        throw new Error('duplicate key value violates unique constraint "deposits_txid_key"');
      }
      deposits.set(row.txid, { ...row });
      return { ...deposits.get(row.txid) };
    },
    async updateDeposit(txid, patch) {
      const current = deposits.get(txid);
      if (!current) throw new Error("deposit not found");
      deposits.set(txid, { ...current, ...patch });
      return { ...deposits.get(txid) };
    },

    // ---- payouts, allowances and contracts ----
    async listActiveContracts(userId) {
      return [...contracts.values()]
        .filter((c) => c.user_id === userId && c.status === "active")
        .map((c) => ({ id: c.id, offer_id: c.offer_id ?? null, name: c.name, status: c.status }));
    },
    async listActiveContractsAll() {
      return [...contracts.values()]
        .filter((c) => c.status === "active")
        .map((c) => ({
          id: c.id,
          user_id: c.user_id,
          offer_id: c.offer_id ?? null,
          name: c.name,
          hashrate: c.hashrate,
          hashrate_unit: c.hashrate_unit ?? "GH/s",
          starts_at: c.starts_at ?? null,
          ends_at: c.ends_at ?? null
        }));
    },
    async listPayoutsSince(userId, sinceIso) {
      const since = new Date(sinceIso).getTime();
      return [...payouts.values()]
        .filter((p) => p.user_id === userId && new Date(p.created_at).getTime() >= since)
        .map((p) => ({ id: p.id, amount_ltc: p.amount_ltc, status: p.status, created_at: p.created_at }));
    },
    async listPayoutsForAdmin(limit = 100) {
      return [...payouts.values()].filter((p) => ["requested", "approved", "broadcasting"].includes(p.status)).slice(0, limit).map((p) => ({ ...p }));
    },
    async getPayout(id) {
      const row = payouts.get(id);
      return row ? { ...row } : null;
    },
    async claimPayout(id, actorUserId) {
      const row = payouts.get(id);
      if (!row || row.status !== "requested") return null;
      const updated = { ...row, status: "approved", reviewed_by: actorUserId, reviewed_at: new Date().toISOString() };
      payouts.set(id, updated);
      return { ...updated };
    },
    async listBroadcastingPayouts(limit = 250) {
      return [...payouts.values()].filter((p) => p.status === "broadcasting" && p.txid).slice(0, limit).map((p) => ({ ...p }));
    },
    async listPayoutsForUser(userId, limit = 25) {
      return [...payouts.values()]
        .filter((p) => p.user_id === userId)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, limit)
        .map((p) => ({ ...p }));
    },
    async insertPayout(row) {
      const id = `payout-${payouts.size + 1}`;
      const created = {
        id,
        fee_ltc: "0.00000000",
        txid: null,
        created_at: new Date().toISOString(),
        status: "requested",
        ...row
      };
      payouts.set(id, created);
      return { ...created };
    },
    async updatePayout(id, patch) {
      const current = payouts.get(id);
      if (!current) return null;
      payouts.set(id, { ...current, ...patch });
      return { ...payouts.get(id) };
    },

    // ---- ledger ----
    async getLedgerTransaction(key) {
      const row = ledgerTransactions.get(key);
      return row ? { id: row.id, eventType: row.eventType, asset: row.asset } : null;
    },
    async ensureAccount({ code, accountType, ownerUserId = null, asset = "LTC" }) {
      if (accounts.has(code)) return { ...accounts.get(code) };
      const account = {
        id: `acct-${++accountSeq}`,
        account_code: code,
        account_type: accountType,
        owner_user_id: ownerUserId,
        asset
      };
      accounts.set(code, account);
      return { ...account };
    },
    async getAccountBalance(accountId) {
      return averageBalance(accountId);
    },
    async postLedger({ idempotencyKey, eventType, asset = "LTC", entries: rows, metadata = {} }) {
      if (!idempotencyKey || String(idempotencyKey).trim().length < 8) {
        throw new Error("A valid idempotency key is required.");
      }
      if (!Array.isArray(rows) || rows.length < 2) {
        throw new Error("At least two ledger entries are required.");
      }
      const known = new Map([...accounts.values()].map((a) => [a.id, a]));
      for (const row of rows) {
        const account = known.get(row.account_id);
        // Mirrors the SQL guard: every account must exist and carry the same asset.
        if (!account || (account.asset || "LTC") !== (asset || "LTC")) {
          throw new Error("Every ledger account must exist and use the transaction asset.");
        }
        if (row.direction !== "debit" && row.direction !== "credit") {
          throw new Error("Ledger entries contain invalid account, direction or amount values.");
        }
        if (!/^[0-9]+(\.[0-9]{1,12})?$/.test(String(row.amount)) || Number(row.amount) <= 0) {
          throw new Error("Ledger entries contain invalid account, direction or amount values.");
        }
      }
      const debits = rows.filter((r) => r.direction === "debit").reduce((s, r) => s + Number(r.amount), 0);
      const credits = rows.filter((r) => r.direction === "credit").reduce((s, r) => s + Number(r.amount), 0);
      if (debits.toFixed(12) !== credits.toFixed(12)) {
        throw new Error("Ledger transaction is not balanced.");
      }
      const existing = ledgerTransactions.get(idempotencyKey);
      if (existing) {
        const same =
          existing.eventType === eventType &&
          JSON.stringify(existing.rows) === JSON.stringify(rows) &&
          JSON.stringify(existing.metadata) === JSON.stringify(metadata);
        if (!same) throw new Error("Idempotency key was already used for a different transaction payload.");
        return existing.id;
      }
      const id = `txn-${ledgerTransactions.size + 1}`;
      ledgerTransactions.set(idempotencyKey, { id, eventType, asset, rows, metadata });
      for (const row of rows) entries.push({ ...row, status: "posted", ledger_transaction_id: id });
      return id;
    },
    async audit(event) {
      audits.push(event);
    },

    // ---- marketplace & contracts ----
    seedOffer(offer) {
      const row = {
        published: true,
        available_slots: null,
        price_usd: 100,
        hashrate_gh: 1000,
        duration_days: 30,
        maint: null,
        ...offer
      };
      offers.set(row.id, row);
      return row;
    },
    async getOffer(id) {
      const row = offers.get(String(id));
      return row ? { ...row } : null;
    },
    async insertContract(row) {
      if (row.external_contract_ref) {
        for (const existing of contracts.values()) {
          if (existing.external_contract_ref === row.external_contract_ref) return null; // unique violation
        }
      }
      const id = `contract-${++contractSeq}`;
      const created = {
        id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        ...row
      };
      contracts.set(id, created);
      return { ...created };
    },
    async getContractByRef(ref) {
      for (const row of contracts.values()) {
        if (row.external_contract_ref === ref) return { ...row };
      }
      return null;
    },
    async updateContract(id, patch) {
      const current = contracts.get(id);
      if (!current) return null;
      contracts.set(id, { ...current, ...patch, updated_at: new Date().toISOString() });
      return { ...contracts.get(id) };
    },
    /** Compare-and-set on remaining slots, mirroring the PATCH ...&available_slots=eq.<old> guard. */
    async decrementSlots(offerId, expected, next) {
      const offer = offers.get(offerId);
      if (!offer) return false;
      if (Number(offer.available_slots) !== Number(expected)) return false;
      offers.set(offerId, { ...offer, available_slots: Number(next) });
      return true;
    }
  };
}
