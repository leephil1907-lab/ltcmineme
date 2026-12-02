// Deposit watcher.
//
// Polls a Litecoin Core node through the existing RPC provider, reconciles the
// `deposits` table with chain state, and posts a balanced double-entry ledger
// transaction exactly once when a deposit reaches the required depth.
//
// Two passes per run, because discovery and reconciliation answer different
// questions:
//   1. Discovery — `listtransactions` finds receives to addresses we watch.
//   2. Reconciliation — `gettransaction` is asked directly about every open
//      deposit. This is authoritative: a conflicted or reorged transaction
//      stops appearing as a normal receive in the wallet listing, so discovery
//      alone would miss exactly the cases that matter.
//
// Invariants this module enforces:
//   - A deposit is only posted to the ledger while status = 'confirmed'.
//   - Posting is idempotent: the ledger key is derived from the txid, and the
//     ledger function rejects a replayed payload under the same key.
//   - Confirmation depth never decreases except when the node reports a
//     conflict, in which case the deposit becomes 'orphaned' — never deleted.
//   - A confirmed-and-posted deposit that the chain drops is never mutated. It
//     is reported for manual reversal, because the ledger is append-only:
//     corrections are new transactions, never edits.

import { litecoinRpc } from "../providers/litecoin-core.mjs";

export const CLEARING_ACCOUNT_CODE = "platform:ltc:custody";
export const DEFAULT_REQUIRED_CONFIRMATIONS = 6;

/** Ledger account holding the user's claim on deposited funds (a liability). */
export const userAccountCode = (userId) => `user:${userId}:ltc`;

/** Ledger idempotency key. Derived from the txid, so a replay is a no-op. */
export const depositIdempotencyKey = (txid) => `deposit:${txid}`;

/** Fixed-precision string accepted by the ledger function's amount regex. */
export const formatAmount = (value) => Number(value).toFixed(8);

/** Sum every output paying `address` in this wallet transaction. */
export function receivedAmount(tx, address) {
  if (address && Array.isArray(tx?.details)) {
    const sum = tx.details
      .filter((d) => d && d.category === "receive" && d.address === address)
      .reduce((total, d) => total + Number(d.amount || 0), 0);
    if (sum > 0) return sum;
  }
  // Nodes that omit or rewrite `details` still report a net wallet amount for
  // a receive; only trust it when there is no per-address breakdown at all.
  if (Number(tx?.amount) > 0 && !Array.isArray(tx?.details)) return Number(tx.amount);
  return 0;
}

/** Chain state for one deposit, given the node's view of the transaction. */
export function classifyDeposit({ confirmations, requiredConfirmations, conflicted }) {
  if (conflicted) return "orphaned";
  if (confirmations >= requiredConfirmations) return "confirmed";
  if (confirmations > 0) return "confirming";
  return "detected";
}

export class DepositWatcher {
  /**
   * @param {object} options
   * @param {object} options.db   Persistence adapter (see deposits/supabase-db.mjs).
   * @param {Function} [options.rpc] Litecoin JSON-RPC caller.
   * @param {number} [options.requiredConfirmations]
   * @param {number} [options.maxTransactions] Wallet transactions scanned per run.
   * @param {number} [options.reconcileLimit] Open deposits re-checked per run.
   * @param {Function} [options.logger]
   */
  constructor({
    db,
    rpc = litecoinRpc,
    requiredConfirmations = DEFAULT_REQUIRED_CONFIRMATIONS,
    maxTransactions = 400,
    reconcileLimit = 200,
    logger = () => {}
  }) {
    if (!db) throw new Error("DepositWatcher requires a db adapter");
    this.db = db;
    this.rpc = rpc;
    this.requiredConfirmations = requiredConfirmations;
    this.maxTransactions = maxTransactions;
    this.reconcileLimit = reconcileLimit;
    this.logger = logger;
  }

  summary() {
    return {
      scanned: 0,
      examined: 0,
      detected: 0,
      confirming: 0,
      confirmed: 0,
      orphaned: 0,
      posted: 0,
      ignored: 0,
      needsReview: [],
      errors: []
    };
  }

  /**
   * One reconciliation pass. A single bad transaction never aborts the run, so
   * one malformed txid cannot stall the whole dataset.
   */
  async syncOnce() {
    const result = this.summary();
    const wallets = await this.db.listWallets();
    const byAddress = new Map();
    const byId = new Map();
    for (const wallet of wallets) {
      if (wallet?.address) byAddress.set(wallet.address, wallet);
      if (wallet?.id) byId.set(wallet.id, wallet);
    }
    if (byAddress.size === 0 && byId.size === 0) {
      result.errors.push(
        "no_watch_addresses: import deposit addresses into the node wallet (watch-only is supported) and register them in public.wallets"
      );
      return result;
    }

    const handled = new Set();

    // ---- pass 1: discovery ----
    if (byAddress.size > 0) {
      let transactions = null;
      try {
        transactions = await this.rpc("listtransactions", ["*", this.maxTransactions, 0, true]);
      } catch (err) {
        result.errors.push(`listtransactions_failed: ${err?.message || "unknown"}`);
      }
      if (transactions !== null && !Array.isArray(transactions)) {
        result.errors.push("listtransactions_unexpected_payload");
      }
      const grouped = new Map();
      for (const tx of Array.isArray(transactions) ? transactions : []) {
        if (!tx || tx.category !== "receive" || !byAddress.has(tx.address)) continue;
        const group = grouped.get(tx.txid) || [];
        group.push(tx);
        grouped.set(tx.txid, group);
      }
      result.scanned = grouped.size;
      for (const [txid, rows] of grouped) {
        handled.add(txid);
        try {
          await this.reconcile(txid, byAddress.get(rows[0].address), result);
        } catch (err) {
          result.errors.push(`${String(txid).slice(0, 12)}: ${err?.message || "unknown"}`);
        }
      }
    }

    // ---- pass 2: reconcile every open deposit directly ----
    let open = [];
    try {
      open = await this.db.listOpenDeposits(this.reconcileLimit);
    } catch (err) {
      result.errors.push(`list_open_deposits_failed: ${err?.message || "unknown"}`);
    }
    for (const deposit of open) {
      if (!deposit?.txid || handled.has(deposit.txid)) continue;
      handled.add(deposit.txid);
      const wallet = byId.get(deposit.wallet_id) || {
        id: deposit.wallet_id,
        user_id: deposit.user_id,
        address: null
      };
      try {
        await this.reconcile(deposit.txid, wallet, result, { known: deposit });
      } catch (err) {
        result.errors.push(`${String(deposit.txid).slice(0, 12)}: ${err?.message || "unknown"}`);
      }
    }

    result.examined = handled.size;
    return result;
  }

  /**
   * Reconcile one customer on demand ("check now"). Discovery is scoped to
   * their own address label, so this stays cheap no matter how many other
   * wallets exist.
   */
  async reconcileUser(userId, { maxTransactions = 100 } = {}) {
    const result = this.summary();
    const wallets = (await this.db.listWallets()).filter((wallet) => wallet?.user_id === userId);
    const handled = new Set();

    for (const wallet of wallets) {
      if (!wallet.address) continue;
      let transactions = null;
      try {
        transactions = await this.rpc("listtransactions", [wallet.label || wallet.address, maxTransactions, 0, true]);
      } catch (err) {
        result.errors.push(`listtransactions_failed: ${err?.message || "unknown"}`);
      }
      for (const tx of Array.isArray(transactions) ? transactions : []) {
        if (!tx || tx.category !== "receive" || tx.address !== wallet.address || handled.has(tx.txid)) continue;
        handled.add(tx.txid);
        try {
          await this.reconcile(tx.txid, wallet, result);
        } catch (err) {
          result.errors.push(`${String(tx.txid).slice(0, 12)}: ${err?.message || "unknown"}`);
        }
      }
    }

    let open = [];
    try {
      open = await this.db.listDepositsForUser(userId, this.reconcileLimit);
    } catch (err) {
      result.errors.push(`list_deposits_failed: ${err?.message || "unknown"}`);
    }
    for (const deposit of open) {
      if (!deposit?.txid || handled.has(deposit.txid)) continue;
      handled.add(deposit.txid);
      const wallet = wallets.find((w) => w.id === deposit.wallet_id) || {
        id: deposit.wallet_id,
        user_id: deposit.user_id,
        address: null
      };
      try {
        await this.reconcile(deposit.txid, wallet, result, { known: deposit });
      } catch (err) {
        result.errors.push(`${String(deposit.txid).slice(0, 12)}: ${err?.message || "unknown"}`);
      }
    }

    result.examined = handled.size;
    return result;
  }

  /** Reconcile a single txid against the node's current view. */
  async reconcile(txid, wallet, result, { known = null } = {}) {
    const existing = known || (await this.db.getDeposit(txid));
    const key = depositIdempotencyKey(txid);
    const now = new Date().toISOString();

    let tx = null;
    let missing = false;
    try {
      tx = await this.rpc("gettransaction", [txid, true]);
    } catch {
      missing = true;
    }

    // The node no longer knows this transaction at all.
    if (missing) {
      if (!existing) {
        result.errors.push(`${String(txid).slice(0, 12)}: transaction unavailable`);
        return;
      }
      const posted = await this.db.getLedgerTransaction(key);
      if (posted) {
        await this.db.audit({
          action: "deposit.vanished_after_posting",
          target_type: "deposit",
          target_id: txid,
          metadata: { txid, ledgerTransactionId: posted.id }
        });
        result.needsReview.push({ txid, reason: "vanished_after_posting", ledgerTransactionId: posted.id });
        return;
      }
      if (existing.status !== "orphaned") {
        await this.db.updateDeposit(txid, { status: "orphaned", confirmations: 0 });
        result.orphaned += 1;
        this.logger(`deposit ${txid} vanished from the node -> orphaned`);
      }
      return;
    }

    const rawConfirmations = Number(tx?.confirmations ?? 0);
    const conflicted = Number.isFinite(rawConfirmations) && rawConfirmations < 0;
    const confirmations = conflicted ? 0 : Math.max(0, rawConfirmations || 0);
    const required = Number(existing?.required_confirmations) || this.requiredConfirmations;
    const intended = classifyDeposit({ confirmations, requiredConfirmations: required, conflicted });
    const amount = receivedAmount(tx, wallet?.address) || Number(existing?.amount_ltc || 0);

    if (!(amount > 0)) {
      result.ignored += 1;
      return;
    }

    // Confirmed and posted, but the chain no longer agrees: never edit it.
    if (existing && existing.status === "confirmed" && intended !== "confirmed") {
      const posted = await this.db.getLedgerTransaction(key);
      if (posted) {
        await this.db.audit({
          action: "deposit.reorg_after_posting",
          target_type: "deposit",
          target_id: txid,
          metadata: { txid, intendedStatus: intended, confirmations, ledgerTransactionId: posted.id }
        });
        result.needsReview.push({
          txid,
          reason: "reorg_after_posting",
          confirmations,
          ledgerTransactionId: posted.id
        });
        return;
      }
    }

    // Confirmation depth is monotonic for an unposted deposit: a reorg can only
    // take it back to 'orphaned', never silently to a lower confirm count.
    let nextStatus = intended;
    let nextConfirmations = confirmations;
    if (existing && existing.status === "confirmed" && intended === "confirming") {
      nextStatus = "confirming";
    }

    let changed = false;
    if (!existing) {
      await this.db.insertDeposit({
        user_id: wallet.user_id,
        wallet_id: wallet.id,
        txid,
        amount_ltc: formatAmount(amount),
        confirmations: nextConfirmations,
        required_confirmations: required,
        status: nextStatus,
        first_seen_at: now,
        confirmed_at: nextStatus === "confirmed" ? now : null
      });
      changed = true;
      this.logger(`deposit ${txid} first seen as ${nextStatus} (${nextConfirmations}/${required})`);
    } else if (existing.status !== nextStatus || Number(existing.confirmations) !== nextConfirmations) {
      const patch = { confirmations: nextConfirmations, status: nextStatus };
      if (nextStatus === "confirmed" && !existing.confirmed_at) patch.confirmed_at = now;
      await this.db.updateDeposit(txid, patch);
      changed = true;
      this.logger(`deposit ${txid} ${existing.status} -> ${nextStatus} (${nextConfirmations}/${required})`);
    }

    if (changed) this.count(result, nextStatus);

    if (nextStatus === "confirmed") {
      const fresh = changed ? await this.db.getDeposit(txid) : existing;
      await this.postIfNeeded(fresh || existing, txid, wallet, amount, nextConfirmations, result, now);
    }
  }

  count(result, status) {
    if (status === "detected") result.detected += 1;
    else if (status === "confirming") result.confirming += 1;
    else if (status === "confirmed") result.confirmed += 1;
    else if (status === "orphaned") result.orphaned += 1;
  }

  /**
   * Post the deposit to the ledger once. Debits custody (the asset received)
   * and credits the user's liability account for the identical amount.
   */
  async postIfNeeded(deposit, txid, wallet, amount, confirmations, result, now) {
    const key = depositIdempotencyKey(txid);
    const already = await this.db.getLedgerTransaction(key);
    if (already) return already;

    const debitAccount = await this.db.ensureAccount({
      code: CLEARING_ACCOUNT_CODE,
      accountType: "asset"
    });
    const creditAccount = await this.db.ensureAccount({
      code: userAccountCode(wallet.user_id),
      accountType: "liability",
      ownerUserId: wallet.user_id
    });

    const entryAmount = formatAmount(amount);
    const entries = [
      {
        account_id: debitAccount.id,
        direction: "debit",
        amount: entryAmount,
        user_id: wallet.user_id,
        metadata: { txid, address: wallet.address || null }
      },
      {
        account_id: creditAccount.id,
        direction: "credit",
        amount: entryAmount,
        user_id: wallet.user_id,
        metadata: { txid, address: wallet.address || null }
      }
    ];

    const transactionId = await this.db.postLedger({
      idempotencyKey: key,
      eventType: "deposit",
      asset: "LTC",
      entries,
      metadata: {
        txid,
        wallet_id: wallet.id,
        address: wallet.address || null,
        amount_ltc: entryAmount,
        confirmations,
        confirmed_at: deposit?.confirmed_at || now
      }
    });

    await this.db.audit({
      action: "deposit.posted",
      target_type: "deposit",
      target_id: txid,
      metadata: { txid, ledgerTransactionId: transactionId, amount_ltc: entryAmount, confirmations }
    });
    result.posted += 1;
    this.logger(`deposit ${txid} posted to ledger as ${transactionId}`);
    return { id: transactionId };
  }

  /** Interval driver with overlap protection. Returns a stop function. */
  start({ intervalMs = 120_000 } = {}) {
    let running = false;
    let stopped = false;
    const tick = async () => {
      if (running || stopped) return;
      running = true;
      try {
        const summary = await this.syncOnce();
        if (summary.errors.length) this.logger(`deposit watcher: ${summary.errors.join("; ")}`);
        for (const item of summary.needsReview) {
          this.logger(`deposit ${item.txid} needs manual review: ${item.reason}`);
        }
      } catch (err) {
        this.logger(`deposit watcher failed: ${err?.message || "unknown"}`);
      } finally {
        running = false;
      }
    };
    const timer = setInterval(tick, intervalMs);
    if (typeof timer.unref === "function") timer.unref();
    tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }
}
