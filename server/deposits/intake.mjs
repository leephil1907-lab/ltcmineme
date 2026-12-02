// Self-serve deposits.
//
// A signed-in customer is given a Litecoin address that belongs to them, kept in
// `public.wallets` (the table the watcher already scans). The address is issued
// by the node itself — the platform never invents one, and when no node is
// reachable the screen says deposits are closed rather than showing a stand-in.
//
// The watcher does the rest: it notices the payment, tracks confirmations and
// posts the balance once the deposit is deep enough. Nobody posts an adjustment
// by hand.

import { litecoinConfigured, litecoinRpc } from "../providers/litecoin-core.mjs";
import { depositIdempotencyKey } from "./watcher.mjs";

export const DEPOSIT_NETWORK = "litecoin-mainnet";
export const DEPOSIT_ASSET = "LTC";
export const HISTORY_LIMIT = 20;

export class DepositIntakeError extends Error {
  constructor(code, message, status = 400, detail = {}) {
    super(message);
    this.name = "DepositIntakeError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const number = (value) => Number(Number(value || 0).toFixed(8));

export class DepositIntake {
  constructor({
    db,
    rpc = litecoinRpc,
    nodeConfigured = litecoinConfigured,
    watcherEnabled = process.env.DEPOSIT_WATCHER_ENABLED === "true",
    requiredConfirmations = Number(process.env.DEPOSIT_REQUIRED_CONFIRMATIONS || 6),
    logger = () => {}
  } = {}) {
    if (!db) throw new Error("DepositIntake requires a db adapter");
    this.db = db;
    this.rpc = rpc;
    this.nodeConfigured = nodeConfigured;
    this.watcherEnabled = watcherEnabled;
    this.requiredConfirmations = requiredConfirmations;
    this.logger = logger;
  }

  /** Whether deposits can be taken at all right now. */
  availability() {
    const nodeReady = Boolean(this.nodeConfigured());
    const open = nodeReady && Boolean(this.watcherEnabled);
    return {
      asset: DEPOSIT_ASSET,
      network: DEPOSIT_NETWORK,
      open,
      requiredConfirmations: this.requiredConfirmations,
      reason: open ? null : !nodeReady ? "node_not_configured" : "deposit_watcher_not_configured",
      message: open
        ? null
        : !nodeReady
          ? "The Litecoin node is not connected to this deployment, so no deposit address can be issued. No stand-in address is shown."
          : "Deposits open shortly. Automatic deposit monitoring is not enabled, so a new address cannot be issued yet."
    };
  }

  label(userId) {
    return `user:${userId}`;
  }

  async currentAddress(userId) {
    const wallet = await this.db.getWalletForUser(userId, DEPOSIT_NETWORK);
    return wallet || null;
  }

  /**
   * Return the customer's address, issuing one from the node the first time.
   * Idempotent: a customer keeps one address, so a second visit (or a double
   * click) cannot scatter funds across several.
   */
  async ensureAddress(userId) {
    const availability = this.availability();
    if (!availability.open) {
      throw new DepositIntakeError("deposits_not_open", availability.message, 503);
    }
    const existing = await this.currentAddress(userId);
    if (existing) return { wallet: existing, created: false };

    
    if (!availability.open) {
      throw new DepositIntakeError("deposits_not_open", availability.message, 503);
    }

    let address;
    try {
      address = await this.rpc("getnewaddress", [this.label(userId)]);
    } catch (err) {
      throw new DepositIntakeError(
        "address_generation_failed",
        `The node could not issue a deposit address: ${err?.message || "unknown error"}`,
        502
      );
    }
    if (typeof address !== "string" || !address.trim()) {
      throw new DepositIntakeError("address_generation_failed", "The node returned no address.", 502);
    }

    try {
      const wallet = await this.db.insertWallet({
        user_id: userId,
        network: DEPOSIT_NETWORK,
        address: address.trim(),
        label: this.label(userId)
      });
      await this.db.audit({
        action: "deposit.address_issued",
        target_type: "wallet",
        target_id: wallet?.id ?? address.trim(),
        metadata: { network: DEPOSIT_NETWORK }
      });
      this.logger(`deposit address issued for ${userId}: ${address.trim()}`);
      return { wallet: wallet ?? { address: address.trim(), user_id: userId }, created: true };
    } catch (err) {
      // Unique(network,address) lost a race: the address exists, so read it back.
      const raced = await this.currentAddress(userId);
      if (raced) return { wallet: raced, created: false };
      throw new DepositIntakeError("address_record_failed", `The address could not be stored: ${err?.message || "unknown"}`, 500);
    }
  }

  /** Address, deposit history and the totals the screen shows. */
  async overview(userId) {
    const availability = this.availability();
    const wallet = availability.open ? await this.currentAddress(userId) : null;
    const rows = wallet ? await this.db.listDepositsForUser(userId, HISTORY_LIMIT) : [];

    const deposits = [];
    let confirmedLtc = 0;
    let pendingLtc = 0;
    for (const row of rows) {
      const posted = row.status === "confirmed"
        ? await this.db.getLedgerTransaction(depositIdempotencyKey(row.txid))
        : null;
      const amount = number(row.amount_ltc);
      if (row.status === "confirmed") confirmedLtc += amount;
      if (row.status === "detected" || row.status === "confirming") pendingLtc += amount;
      deposits.push({
        id: row.id,
        txid: row.txid,
        amount_ltc: amount.toFixed(8),
        confirmations: Number(row.confirmations || 0),
        required_confirmations: Number(row.required_confirmations || this.requiredConfirmations),
        status: row.status,
        first_seen_at: row.first_seen_at,
        confirmed_at: row.confirmed_at,
        credited: Boolean(posted),
        ledger_transaction_id: posted?.id ?? null
      });
    }

    return {
      availability,
      asset: DEPOSIT_ASSET,
      network: DEPOSIT_NETWORK,
      address: wallet?.address ?? null,
      address_issued_at: wallet?.created_at ?? null,
      deposits,
      totals: {
        confirmedLtc: number(confirmedLtc).toFixed(8),
        pendingLtc: number(pendingLtc).toFixed(8)
      },
      observedAt: new Date().toISOString()
    };
  }
}
