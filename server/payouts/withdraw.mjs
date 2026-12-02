// Withdrawals.
//
// A customer asks for LTC to an external Litecoin address. Three things happen,
// in this order, so no step can spend money twice:
//   1. the request is checked (address, amount, balance, today's allowance);
//   2. the amount is held on the ledger: debited from the customer's balance and
//      credited to `platform:ltc:payouts_pending` — the money leaves the
//      spendable balance immediately, so a second request cannot reuse it;
//   3. the node sends the payment. If it cannot, the hold is reversed by a new
//      transaction and the request is marked failed. Nothing is hidden.
//
// The daily allowance comes from the plan the customer holds: a bigger plan
// carries a bigger allowance. Plans without a stated allowance do not raise it;
// accounts with no active plan fall back to PAYOUT_DEFAULT_DAILY_LTC, which
// defaults to zero — mining is what unlocks withdrawals.

import { litecoinConfigured, litecoinRpc } from "../providers/litecoin-core.mjs";

export const PAYOUT_PENDING_ACCOUNT = "platform:ltc:payouts_pending";
export const PAYOUT_CLEARING_ACCOUNT = "platform:ltc:custody";

/** Mainnet base58 addresses (L…, M…, 3…) and native segwit (ltc1…). */
const BASE58 = /^[LM3][1-9A-HJ-NP-Za-km-z]{25,34}$/;
const BECH32 = /^ltc1[02-9ac-hj-np-z]{25,50}$/;
const BECH32_TESTNET = /^(tltc1|Q|m|n)[0-9a-z]{20,60}$/;

export function looksLikeLitecoinAddress(address) {
  if (typeof address !== "string") return false;
  const value = address.trim();
  if (!value || value.length > 90) return false;
  return BECH32.test(value) || BASE58.test(value) || BECH32_TESTNET.test(value);
}

/** Fixed precision the ledger's amount regex accepts. */
const formatAmount = (value) => Number(value).toFixed(8);

/** Live payouts, i.e. ones that count against today's allowance. */
const COUNTS_AS_USED = new Set(["requested", "reviewing", "approved", "broadcasting", "confirmed"]);

export class WithdrawalError extends Error {
  constructor(code, message, status = 400, detail = {}) {
    super(message);
    this.name = "WithdrawalError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export class WithdrawalService {
  constructor({
    db,
    rpc = litecoinRpc,
    nodeConfigured = litecoinConfigured,
    userAccountCode,
    autoSend = process.env.PAYOUTS_AUTO_SEND !== "false",
    defaultDailyLtc = Number(process.env.PAYOUT_DEFAULT_DAILY_LTC || 0),
    minLtc = Number(process.env.PAYOUT_MIN_LTC || 0),
    maxLtc = Number(process.env.PAYOUT_MAX_LTC || 0),
    logger = () => {}
  } = {}) {
    if (!db) throw new Error("WithdrawalService requires a db adapter");
    if (typeof userAccountCode !== "function") throw new Error("WithdrawalService requires userAccountCode");
    this.db = db;
    this.rpc = rpc;
    this.nodeConfigured = nodeConfigured;
    this.userAccountCode = userAccountCode;
    this.autoSend = autoSend;
    this.defaultDailyLtc = Number.isFinite(defaultDailyLtc) ? defaultDailyLtc : 0;
    this.minLtc = Number.isFinite(minLtc) ? minLtc : 0;
    this.maxLtc = Number.isFinite(maxLtc) ? maxLtc : 0;
    this.logger = logger;
  }

  /** The daily allowance: the best active plan, else the configured base. */
  async allowance(userId) {
    const contracts = await this.db.listActiveContracts(userId);
    let daily = null;
    let planName = null;
    for (const contract of contracts) {
      if (!contract?.offer_id) continue;
      const offer = await this.db.getOffer(contract.offer_id);
      const cap = offer?.daily_withdrawal_ltc;
      if (cap == null) continue;
      const value = Number(cap);
      if (!Number.isFinite(value)) continue;
      if (daily == null || value > daily) {
        daily = value;
        planName = offer.name ?? null;
      }
    }
    if (daily == null) {
      return { dailyLtc: this.defaultDailyLtc, source: "base", planName: null };
    }
    return { dailyLtc: daily, source: "plan", planName };
  }

  async usedToday(userId) {
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const rows = await this.db.listPayoutsSince(userId, since.toISOString());
    return rows
      .filter((row) => COUNTS_AS_USED.has(row.status))
      .reduce((sum, row) => sum + Number(row.amount_ltc || 0), 0);
  }

  /** Everything the payout screen needs, in one read. */
  async summary(userId) {
    const [account, allowance, usedToday, history] = await Promise.all([
      this.account(userId),
      this.allowance(userId),
      this.usedToday(userId),
      this.db.listPayoutsForUser(userId, 25)
    ]);
    const balance = await this.db.getAccountBalance(account.id);
    const remainingToday = Math.max(0, allowance.dailyLtc - usedToday);
    return {
      balanceLtc: Number(Number(balance).toFixed(8)),
      dailyLtc: allowance.dailyLtc,
      dailySource: allowance.source,
      planName: allowance.planName,
      usedTodayLtc: Number(usedToday.toFixed(8)),
      remainingTodayLtc: Number(remainingToday.toFixed(8)),
      minLtc: this.minLtc,
      maxLtc: this.maxLtc,
      autoSend: Boolean(this.nodeConfigured()) && this.autoSend,
      nodeConfigured: Boolean(this.nodeConfigured()),
      history: history.map((row) => ({
        id: row.id,
        address: row.destination_address,
        amount_ltc: row.amount_ltc,
        fee_ltc: row.fee_ltc,
        status: row.status,
        txid: row.txid,
        created_at: row.created_at
      }))
    };
  }

  async account(userId) {
    return this.db.ensureAccount({
      code: this.userAccountCode(userId),
      accountType: "liability",
      ownerUserId: userId
    });
  }

  /** Validate, hold, then send. Returns what actually happened. */
  async request({ userId, amountLtc, address }) {
    const amount = Number(amountLtc);
    const destination = typeof address === "string" ? address.trim() : "";

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new WithdrawalError("invalid_amount", "Enter an amount greater than zero.", 400);
    }
    if (!looksLikeLitecoinAddress(destination)) {
      throw new WithdrawalError(
        "invalid_address",
        "That does not look like a Litecoin address. A Litecoin address starts with L, M, 3 or ltc1.",
        400
      );
    }
    if (this.minLtc > 0 && amount < this.minLtc) {
      throw new WithdrawalError("below_minimum", `The smallest withdrawal is ${this.minLtc} LTC.`, 400, { minLtc: this.minLtc });
    }
    if (this.maxLtc > 0 && amount > this.maxLtc) {
      throw new WithdrawalError("above_maximum", `A single withdrawal is capped at ${this.maxLtc} LTC.`, 400, { maxLtc: this.maxLtc });
    }

    const allowance = await this.allowance(userId);
    if (allowance.dailyLtc <= 0) {
      throw new WithdrawalError(
        "withdrawals_locked",
        "Withdrawals unlock with a mining plan. Activate one and your daily allowance appears here.",
        403
      );
    }

    const used = await this.usedToday(userId);
    const remaining = Math.max(0, allowance.dailyLtc - used);
    if (amount > remaining + 1e-9) {
      throw new WithdrawalError(
        "over_daily_limit",
        `This plan allows ${allowance.dailyLtc} LTC a day. ${remaining.toFixed(8)} LTC is left today — a bigger plan raises the allowance.`,
        409,
        { dailyLtc: allowance.dailyLtc, remainingLtc: Number(remaining.toFixed(8)), usedTodayLtc: Number(used.toFixed(8)) }
      );
    }

    const account = await this.account(userId);
    const balance = await this.db.getAccountBalance(account.id);
    if (amount > Number(balance) + 1e-9) {
      throw new WithdrawalError(
        "insufficient_funds",
        "That is more than your available balance.",
        409,
        { availableLtc: Number(Number(balance).toFixed(8)) }
      );
    }

    // The node is the authority on whether an address can receive Litecoin.
    if (this.nodeConfigured()) {
      const info = await this.rpc("validateaddress", [destination]).catch(() => null);
      if (!info || info.isvalid !== true) {
        throw new WithdrawalError(
          "invalid_address",
          "The Litecoin node does not recognise that address. Check it and try again.",
          400
        );
      }
    }

    const payout = await this.db.insertPayout({
      user_id: userId,
      destination_address: destination,
      amount_ltc: formatAmount(amount),
      fee_ltc: formatAmount(0),
      status: "requested"
    });
    if (!payout?.id) throw new WithdrawalError("payout_not_recorded", "The request could not be recorded.", 500);

    const pending = await this.db.ensureAccount({
      code: PAYOUT_PENDING_ACCOUNT,
      accountType: "asset"
    });

    // The hold: the amount leaves the spendable balance here, exactly once.
    await this.db.postLedger({
      idempotencyKey: `payout:${payout.id}`,
      eventType: "payout",
      asset: "LTC",
      entries: [
        { account_id: account.id, direction: "debit", amount: formatAmount(amount), user_id: userId },
        { account_id: pending.id, direction: "credit", amount: formatAmount(amount), user_id: userId }
      ],
      metadata: { payout_id: payout.id, address: destination }
    });

    await this.db.audit({
      action: "payout.requested",
      target_type: "payout",
      target_id: payout.id,
      metadata: { amount_ltc: formatAmount(amount), address: destination }
    });

    const canSend = Boolean(this.nodeConfigured()) && this.autoSend;
    if (!canSend) {
      return {
        payout: { ...payout, status: "requested" },
        sent: false,
        reason: this.nodeConfigured() ? "awaiting_approval" : "node_not_configured",
        allowance: { dailyLtc: allowance.dailyLtc, remainingTodayLtc: Number(Math.max(0, remaining - amount).toFixed(8)) }
      };
    }

    try {
      const txid = await this.rpc("sendtoaddress", [destination, formatAmount(amount)]);
      const updated = await this.db.updatePayout(payout.id, { status: "broadcasting", txid });
      await this.db.audit({
        action: "payout.broadcast",
        target_type: "payout",
        target_id: payout.id,
        metadata: { txid, amount_ltc: formatAmount(amount) }
      });
      this.logger(`payout ${payout.id} broadcast as ${txid}`);
      return {
        payout: updated ?? { ...payout, status: "broadcasting", txid },
        sent: true,
        allowance: { dailyLtc: allowance.dailyLtc, remainingTodayLtc: Number(Math.max(0, remaining - amount).toFixed(8)) }
      };
    } catch (err) {
      // The money never left the platform: mark it failed and undo the hold with
      // a new, auditable transaction (the ledger is never edited).
      await this.db.updatePayout(payout.id, { status: "failed" });
      await this.releaseHold(userId, payout, account, pending, amount);
      this.logger(`payout ${payout.id} failed: ${err?.message || "unknown"}`);
      throw new WithdrawalError(
        "broadcast_failed",
        "The node could not send that payment, so nothing left your balance. Try again in a moment.",
        502,
        { payoutId: payout.id }
      );
    }
  }

  /**
   * Admin-controlled dispatch for a held request. The payout id is written
   * into Litecoin Core's transaction comment so an interrupted approval can
   * recover the original txid instead of blindly sending a second payment.
   */
  async approve(payoutId, actorUserId) {
    if (!this.nodeConfigured()) {
      throw new WithdrawalError("node_not_configured", "The Litecoin node is not connected.", 503);
    }
    let payout = await this.db.getPayout(payoutId);
    if (!payout) throw new WithdrawalError("payout_not_found", "Payout request was not found.", 404);
    if (payout.status === "broadcasting" || payout.status === "confirmed") {
      return { payout, replayed: true };
    }
    if (payout.status !== "requested" && payout.status !== "approved") {
      throw new WithdrawalError("payout_not_approvable", `Payout is ${payout.status} and cannot be approved.`, 409);
    }

    let newlyClaimed = false;
    if (payout.status === "requested") {
      const claimed = await this.db.claimPayout(payoutId, actorUserId);
      if (claimed) {
        payout = claimed;
        newlyClaimed = true;
      } else {
        payout = await this.db.getPayout(payoutId);
        if (!payout || payout.status !== "approved") {
          throw new WithdrawalError("payout_already_handled", "Another operator has already handled this request.", 409);
        }
      }
    }

    const comment = `silverhash:payout:${payout.id}`;
    let txid = null;
    if (!newlyClaimed) {
      // A previous approval may have reached the node before the API lost its
      // response. Recover it by its unique comment; never resend on ambiguity.
      const history = await this.rpc("listtransactions", ["*", 1000, 0, true]);
      const prior = Array.isArray(history) ? history.find((row) => row?.comment === comment && row?.txid) : null;
      if (!prior) {
        await this.db.audit({
          action: "payout.approval_needs_review",
          target_type: "payout",
          target_id: payout.id,
          metadata: { reason: "no_matching_wallet_transaction", comment }
        });
        throw new WithdrawalError("payout_dispatch_uncertain", "This payout was already approved but no matching wallet transaction was found. Review the Litecoin wallet before taking further action; it has not been resent.", 409);
      }
      txid = prior.txid;
    } else {
      txid = await this.rpc("sendtoaddress", [
        payout.destination_address,
        formatAmount(payout.amount_ltc),
        comment
      ]);
    }

    const updated = await this.db.updatePayout(payout.id, { status: "broadcasting", txid });
    await this.db.audit({
      action: "payout.broadcast",
      target_type: "payout",
      target_id: payout.id,
      metadata: { txid, amount_ltc: formatAmount(payout.amount_ltc), approved_by: actorUserId, comment }
    });
    return { payout: updated ?? { ...payout, status: "broadcasting", txid }, replayed: !newlyClaimed };
  }

  /**
   * Reconcile transactions already broadcast by Litecoin Core. A payout is
   * marked paid only after the node reports three confirmations. Repeated
   * passes are safe: confirmed rows are no longer selected by the DB adapter.
   */
  async reconcileBroadcasts({ limit = 250 } = {}) {
    const rows = await this.db.listBroadcastingPayouts(limit);
    const result = { examined: rows.length, confirmed: 0, pending: 0, errors: [] };
    for (const payout of rows) {
      if (!payout?.id || !payout?.txid) continue;
      try {
        const tx = await this.rpc("gettransaction", [payout.txid]);
        const confirmations = Math.max(0, Number(tx?.confirmations || 0));
        if (confirmations >= 3) {
          const updated = await this.db.updatePayout(payout.id, {
            status: "confirmed",
            confirmations,
            confirmed_at: new Date().toISOString()
          });
          if (updated) {
            await this.db.audit({
              action: "payout.confirmed",
              target_type: "payout",
              target_id: payout.id,
              metadata: { txid: payout.txid, confirmations, amount_ltc: formatAmount(payout.amount_ltc) }
            });
            result.confirmed += 1;
          }
        } else {
          result.pending += 1;
        }
      } catch (err) {
        result.errors.push({ payoutId: payout.id, message: err?.message || "node_lookup_failed" });
      }
    }
    return result;
  }

  /** Undo a hold after a failed broadcast. */
  async releaseHold(userId, payout, account, pending, amount) {
    try {
      await this.db.postLedger({
        idempotencyKey: `payout-reversal:${payout.id}`,
        eventType: "reversal",
        asset: "LTC",
        entries: [
          { account_id: pending.id, direction: "debit", amount: formatAmount(amount), user_id: userId },
          { account_id: account.id, direction: "credit", amount: formatAmount(amount), user_id: userId }
        ],
        metadata: { payout_id: payout.id, reason: "broadcast_failed" }
      });
      await this.db.audit({
        action: "payout.hold_released",
        target_type: "payout",
        target_id: payout.id,
        metadata: { amount_ltc: formatAmount(amount) }
      });
    } catch (err) {
      // A stuck hold is visible in the pending account; never hide the failure.
      this.logger(`payout ${payout.id} hold release failed: ${err?.message || "unknown"}`);
    }
  }
}
