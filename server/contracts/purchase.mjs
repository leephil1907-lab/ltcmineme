// Contract purchase and activation.
//
// A purchase spends a user's *posted ledger balance* — the credit side of a
// confirmed deposit — and turns published marketplace inventory into an active
// mining contract. Nothing here creates money: it moves value from the user's
// liability account to contract revenue, and only when the balance genuinely
// exists on the ledger.
//
// Settlement assets are LTC and USDT only. Inventory is priced in USD, so:
//   - USDT is treated 1:1 with USD (it is the settlement unit).
//   - LTC is quoted at the live rate at purchase time and the rate is stored in
//     the ledger metadata. If no rate is available the LTC purchase fails — an
//     invented rate would misprice someone's contract.
// Each asset keeps its own ledger accounts, so a USDT purchase posts a USDT
// transaction and an LTC purchase posts an LTC one. They never mix.
//
// Crash safety: the contract is reserved as 'pending' with the caller's
// idempotency key as its unique external ref, the ledger is posted under
// `<asset>:contract:<key>`, and the row is flipped to 'active' last. A retry
// resumes from whatever step committed, so a process death can leave a
// reservable contract, never a free one.

import { formatAmount, userAccountCode as ltcAccountCode } from "../deposits/watcher.mjs";

export const PAYABLE_ASSETS = ["LTC", "USDT"];
export const CONTRACT_PURCHASE_PREFIX = "contract:";
export const MIN_IDEMPOTENCY_KEY_LENGTH = 8;
export const MAX_QUANTITY = 50;

/** Asset the user is charged in. USDT is the settlement unit (1 USDT = 1 USD). */
export const SETTLEMENT_ASSET = "USDT";

export const CUSTODY_ACCOUNT_CODES = {
  LTC: "platform:ltc:custody",
  USDT: "platform:usdt:custody"
};

export const REVENUE_ACCOUNT_CODES = {
  LTC: "platform:ltc:revenue:contracts",
  USDT: "platform:usdt:revenue:contracts"
};

/** Per-user liability account code for an asset. */
export function userAccountCode(userId, asset = "LTC") {
  const upper = String(asset).toUpperCase();
  if (upper === "LTC") return ltcAccountCode(userId);
  return `user:${userId}:${upper.toLowerCase()}`;
}

export function normalizeAsset(value) {
  const upper = String(value ?? "LTC").toUpperCase();
  if (!PAYABLE_ASSETS.includes(upper)) {
    throw new PurchaseError(
      "unsupported_asset",
      `Contracts can only be paid in ${PAYABLE_ASSETS.join(" or ")}.`,
      400
    );
  }
  return upper;
}

export class PurchaseError extends Error {
  constructor(code, message, status = 400, detail = {}) {
    super(message);
    this.name = "PurchaseError";
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

/** Round to the 8 decimals the ledger stores. */
export const round8 = (value) => Number(Number(value).toFixed(8));

/**
 * Price a purchase. Pure: no I/O, so the maths is testable on its own.
 * Throws PurchaseError when the offer lacks a field needed to charge for it.
 */
export function quotePurchase({ offer, quantity = 1, ltcUsdPrice, asset = "LTC" }) {
  const settled = normalizeAsset(asset);
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY) {
    throw new PurchaseError("invalid_quantity", `Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`);
  }
  if (!offer) throw new PurchaseError("offer_not_found", "No plan matches that id.", 404);
  if (offer.published !== true) throw new PurchaseError("offer_not_found", "No plan matches that id.", 404);

  const priceUsd = Number(offer.price_usd);
  const hashrateGh = Number(offer.hashrate_gh);
  const durationDays = Number(offer.duration_days);
  if (!(priceUsd > 0) || !(hashrateGh > 0) || !(durationDays > 0)) {
    throw new PurchaseError(
      "offer_incomplete",
      "This plan has no published price, hashrate or term, so it cannot be sold.",
      409
    );
  }

  const totalUsd = Number((priceUsd * qty).toFixed(2));
  let amount;
  let ltcUsd = null;

  if (settled === "USDT") {
    // Settlement unit: one USDT is one dollar, so the price is the amount.
    amount = round8(totalUsd);
  } else {
    const rate = Number(ltcUsdPrice);
    if (!(rate > 0)) {
      throw new PurchaseError("price_unavailable", "The LTC/USD rate is unavailable, so no LTC amount can be quoted.", 503);
    }
    ltcUsd = rate;
    amount = round8(totalUsd / rate);
  }

  if (!(amount > 0)) {
    throw new PurchaseError("amount_too_small", "The quoted amount rounds to zero.", 409);
  }

  return {
    asset: settled,
    quantity: qty,
    priceUsd: totalUsd,
    ltcUsd,
    amount,
    amountText: formatAmount(amount),
    hashrateGh: Number((hashrateGh * qty).toFixed(4)),
    durationDays
  };
}

export class ContractService {
  /**
   * @param {object} options
   * @param {object} options.db Persistence adapter (server/db.mjs).
   * @param {Function} [options.logger]
   */
  constructor({ db, logger = () => {} }) {
    if (!db) throw new Error("ContractService requires a db adapter");
    this.db = db;
    this.logger = logger;
  }

  /**
   * Buy `quantity` units of a published plan for `userId`, paid from posted
   * balance in `asset` (LTC or USDT). Safe to retry with the same key.
   */
  async purchase({ userId, offerId, quantity = 1, idempotencyKey, ltcUsdPrice, asset = "LTC" }) {
    if (!userId) throw new PurchaseError("authentication_required", "A signed-in user is required.", 401);

    const key = String(idempotencyKey || "").trim();
    if (key.length < MIN_IDEMPOTENCY_KEY_LENGTH) {
      throw new PurchaseError(
        "idempotency_key_required",
        `Send an idempotency_key of at least ${MIN_IDEMPOTENCY_KEY_LENGTH} characters.`,
        400
      );
    }

    const settled = normalizeAsset(asset);

    // Replay of a completed purchase.
    const existing = await this.db.getContractByRef(key);
    if (existing && existing.status === "active") {
      return { contract: existing, replayed: true };
    }

    const offer = await this.db.getOffer(String(offerId || ""));
    if (!offer) throw new PurchaseError("offer_not_found", "No plan matches that id.", 404);

    const slots = offer.available_slots === null || offer.available_slots === undefined ? null : Number(offer.available_slots);
    const qty = Number(quantity);
    if (slots !== null && slots < qty) {
      throw new PurchaseError("offer_sold_out", `Only ${Math.max(0, slots)} slot(s) remain on this plan.`, 409);
    }

    const quote = quotePurchase({ offer, quantity: qty, ltcUsdPrice, asset: settled });

    const payerAccount = await this.db.ensureAccount({
      code: userAccountCode(userId, settled),
      accountType: "liability",
      ownerUserId: userId,
      asset: settled
    });
    const balance = round8(await this.db.getAccountBalance(payerAccount.id));
    if (balance + 1e-9 < quote.amount) {
      throw new PurchaseError(
        "insufficient_funds",
        `This plan costs ${quote.amountText} ${settled} but the available ${settled} balance is ${formatAmount(balance)}.`,
        402,
        { required: quote.amountText, available: formatAmount(balance), asset: settled }
      );
    }

    // ---- reserve (or resume) the contract ----
    let contract = existing;
    if (!contract) {
      contract = await this.db.insertContract({
        user_id: userId,
        offer_id: offer.id,
        external_contract_ref: key,
        name: quote.quantity > 1 ? `${offer.name} × ${quote.quantity}` : offer.name,
        algorithm: "Scrypt",
        hashrate: quote.hashrateGh,
        hashrate_unit: "GH/s",
        status: "pending",
        principal_ltc: settled === "LTC" ? quote.amountText : null,
        starts_at: null,
        ends_at: null
      });
      if (!contract) contract = await this.db.getContractByRef(key);
    }
    if (!contract?.id) throw new PurchaseError("contract_reservation_failed", "The contract could not be reserved.", 500);

    // ---- post the purchase once, in its own asset ----
    const revenue = await this.db.ensureAccount({
      code: REVENUE_ACCOUNT_CODES[settled],
      accountType: "revenue",
      asset: settled
    });
    const ledgerKey = `${settled}:${CONTRACT_PURCHASE_PREFIX}${key}`;
    let ledgerTransactionId = null;
    const alreadyPosted = await this.db.getLedgerTransaction(ledgerKey);
    if (alreadyPosted) {
      ledgerTransactionId = alreadyPosted.id;
    } else {
      ledgerTransactionId = await this.db.postLedger({
        idempotencyKey: ledgerKey,
        eventType: "contract_purchase",
        asset: settled,
        entries: [
          {
            account_id: payerAccount.id,
            direction: "debit",
            amount: quote.amountText,
            user_id: userId,
            metadata: { offer_id: offer.id, contract_ref: key, asset: settled }
          },
          {
            account_id: revenue.id,
            direction: "credit",
            amount: quote.amountText,
            user_id: userId,
            metadata: { offer_id: offer.id, contract_ref: key, asset: settled }
          }
        ],
        metadata: {
          offer_id: offer.id,
          offer_name: offer.name,
          quantity: quote.quantity,
          price_usd: quote.priceUsd,
          asset: settled,
          amount: quote.amountText,
          ltc_usd: quote.ltcUsd,
          contract_ref: key,
          contract_id: contract.id
        }
      });
    }

    // ---- activate ----
    const now = new Date();
    const startsAt = now.toISOString();
    const endsAt = new Date(now.getTime() + quote.durationDays * 86_400_000).toISOString();
    const activated =
      (await this.db.updateContract(contract.id, { status: "active", starts_at: startsAt, ends_at: endsAt })) || {
        ...contract,
        status: "active",
        starts_at: startsAt,
        ends_at: endsAt
      };

    // Slot accounting only on the run that actually reserved the contract, so a
    // retry never decrements inventory twice.
    if (slots !== null && contract.status !== "active") {
      const decremented = await this.db.decrementSlots(offer.id, slots, slots - quote.quantity);
      if (!decremented) {
        this.logger(`contract ${contract.id} activated, but slot count changed concurrently on offer ${offer.id}`);
      }
    }

    await this.db.audit({
      action: "contract.activated",
      target_type: "mining_contract",
      target_id: contract.id,
      metadata: {
        user_id: userId,
        offer_id: offer.id,
        quantity: quote.quantity,
        asset: settled,
        amount: quote.amountText,
        price_usd: quote.priceUsd,
        ltc_usd: quote.ltcUsd,
        ledger_transaction_id: ledgerTransactionId
      }
    });
    this.logger(`contract ${contract.id} active for user ${userId} (${quote.amountText} ${settled})`);

    return {
      contract: activated,
      ledgerTransactionId,
      quote,
      replayed: false
    };
  }
}
