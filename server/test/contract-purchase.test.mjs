// Contract purchase & activation verification.
//
// Uses the stub Litecoin node so the balance a purchase spends is money that
// really arrived through the deposit watcher — not a hand-written number in a
// fixture. That is the whole point of the flow: a contract can only be bought
// with a confirmed deposit that has been posted to the ledger.
//
// Run: npm --prefix server test

import test from "node:test";
import assert from "node:assert/strict";

import { server as stub } from "../stub/ltc-node.mjs";
import { litecoinRpc } from "../providers/litecoin-core.mjs";
import { DepositWatcher, depositIdempotencyKey, formatAmount } from "../deposits/watcher.mjs";
import {
  ContractService,
  PurchaseError,
  REVENUE_ACCOUNT_CODES,
  CUSTODY_ACCOUNT_CODES,
  quotePurchase,
  round8,
  userAccountCode
} from "../contracts/purchase.mjs";
import { createMemoryDb } from "./helpers/memory-db.mjs";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const WALLET_ID = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "tltc1qstubaddress0000000000000000000000000";
const OFFER_ID = "33333333-3333-4333-8333-333333333333";

const REFERENCE_OFFER = {
  id: OFFER_ID,
  name: "Reference 1 GH/s",
  hashrate_gh: 1,
  duration_days: 30,
  price_usd: 100,
  available_slots: 5,
  published: true
};

// ---- stub node ----
const stubPort = await new Promise((resolve) => {
  stub.listen(0, "127.0.0.1", () => resolve(stub.address().port));
});
const STUB = `http://127.0.0.1:${stubPort}`;
process.env.LTC_RPC_URL = STUB;
process.env.LTC_RPC_USER = "stubuser";
process.env.LTC_RPC_PASSWORD = "stubpass";
test.after(() => stub.close());

async function control(path, body = {}) {
  const response = await fetch(`${STUB}/__control/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  return response.json();
}

/** Fresh environment with one watched wallet and one published offer. */
function setup({ offer = REFERENCE_OFFER } = {}) {
  const db = createMemoryDb({
    wallets: [{ id: WALLET_ID, user_id: USER_ID, address: ADDRESS, network: "litecoin-testnet" }]
  });
  db.seedOffer(offer);
  const watcher = new DepositWatcher({ db, requiredConfirmations: 3, logger: () => {} });
  const contracts = new ContractService({ db, logger: () => {} });
  return { db, watcher, contracts };
}

/** Deposit LTC through the stub node and post it to the ledger. */
async function fund(db, watcher, amount) {
  await control("reset");
  const { txid } = await control("credit", { address: ADDRESS, amount });
  await watcher.syncOnce();
  await control("mine", { blocks: 3 });
  await watcher.syncOnce();
  const deposit = db.deposits.get(txid);
  assert.equal(deposit.status, "confirmed", "funding deposit must reach confirmed");
  assert.ok(db.ledgerTransactions.has(depositIdempotencyKey(txid)), "funding deposit must be posted");
  return txid;
}

/** Credit a USDT balance directly, as a confirmed USDT deposit would. */
async function fundUsdt(db, amount) {
  const custody = await db.ensureAccount({
    code: CUSTODY_ACCOUNT_CODES.USDT, accountType: "asset", asset: "USDT"
  });
  const user = await db.ensureAccount({
    code: userAccountCode(USER_ID, "USDT"), accountType: "liability", ownerUserId: USER_ID, asset: "USDT"
  });
  await db.postLedger({
    idempotencyKey: `usdt-seed-${String(amount).replace(".", "-")}`,
    eventType: "deposit",
    asset: "USDT",
    entries: [
      { account_id: custody.id, direction: "debit", amount: formatAmount(amount), user_id: USER_ID },
      { account_id: user.id, direction: "credit", amount: formatAmount(amount), user_id: USER_ID }
    ],
    metadata: {}
  });
}

const balanceOf = async (db) => {
  const account = db.accounts.get(userAccountCode(USER_ID));
  return account ? round8(await db.getAccountBalance(account.id)) : 0;
};

// ---------------------------------------------------------------------------

test("quotePurchase converts a USD price at the live rate", () => {
  const quote = quotePurchase({ offer: REFERENCE_OFFER, quantity: 2, ltcUsdPrice: 50 });
  assert.equal(quote.priceUsd, 200);
  assert.equal(quote.amount, 4);
  assert.equal(quote.amountText, "4.00000000");
  assert.equal(quote.hashrateGh, 2);
  assert.equal(quote.durationDays, 30);
});

test("quotePurchase refuses to price without a rate", () => {
  assert.throws(
    () => quotePurchase({ offer: REFERENCE_OFFER, quantity: 1, ltcUsdPrice: 0 }),
    (err) => err instanceof PurchaseError && err.code === "price_unavailable"
  );
});

test("quotePurchase refuses an offer with no published price", () => {
  assert.throws(
    () => quotePurchase({ offer: { ...REFERENCE_OFFER, price_usd: null }, quantity: 1, ltcUsdPrice: 50 }),
    (err) => err instanceof PurchaseError && err.code === "offer_incomplete"
  );
});

test("a purchase with no funded balance is rejected before anything is written", async () => {
  const { db, contracts } = setup();

  await assert.rejects(
    contracts.purchase({ userId: USER_ID, offerId: OFFER_ID, quantity: 1, idempotencyKey: "buy-with-no-funds", ltcUsdPrice: 50 }),
    (err) => err instanceof PurchaseError && err.code === "insufficient_funds" && err.status === 402
  );

  assert.equal(db.contracts.size, 0, "no contract row is created");
  assert.equal(db.entries.length, 0, "nothing is posted");
  assert.equal(db.audits.length, 0);
});

test("a confirmed deposit funds a purchase that activates the contract", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5); // 5 LTC posted; plan costs 100 USD at 50 => 2 LTC

  const before = await balanceOf(db);
  assert.equal(before, 5);

  const result = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-reference-plan-1",
    ltcUsdPrice: 50
  });

  assert.equal(result.replayed, false);
  assert.equal(result.quote.amount, 2);
  assert.equal(result.contract.status, "active");
  assert.ok(result.contract.starts_at, "contract start is stamped");
  assert.ok(result.contract.ends_at, "contract end is stamped from the term");
  assert.equal(result.contract.hashrate, 1);
  assert.equal(result.contract.hashrate_unit, "GH/s");
  assert.equal(result.contract.principal_ltc, "2.00000000");

  // The term is the offer's duration in days.
  const days = (Date.parse(result.contract.ends_at) - Date.parse(result.contract.starts_at)) / 86_400_000;
  assert.equal(Math.round(days), 30);

  // Balance moved: 5 - 2 = 3 LTC remains.
  assert.equal(await balanceOf(db), 3);

  // Ledger: two entries, balanced, user debited and revenue credited.
  const purchaseTxn = db.ledgerTransactions.get("LTC:contract:buy-reference-plan-1");
  assert.ok(purchaseTxn);
  assert.equal(purchaseTxn.eventType, "contract_purchase");
  assert.equal(purchaseTxn.rows.length, 2);
  const debit = purchaseTxn.rows.find((r) => r.direction === "debit");
  const credit = purchaseTxn.rows.find((r) => r.direction === "credit");
  assert.equal(debit.amount, "2.00000000");
  assert.equal(credit.amount, "2.00000000");
  assert.equal(db.accounts.get(userAccountCode(USER_ID)).id, debit.account_id);
  assert.equal(db.accounts.get(REVENUE_ACCOUNT_CODES.LTC).id, credit.account_id);

  // The rate used is recorded, so the charge can be audited later.
  assert.equal(purchaseTxn.metadata.ltc_usd, 50);
  assert.equal(purchaseTxn.metadata.price_usd, 100);

  // Slot accounting.
  assert.equal(db.offers.get(OFFER_ID).available_slots, 4);
  assert.ok(db.audits.some((a) => a.action === "contract.activated"));
});

test("the contract leaves pending and never returns to it", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);

  const result = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-pending-check",
    ltcUsdPrice: 50
  });

  const stored = db.contracts.get(result.contract.id);
  assert.equal(stored.status, "active");
  assert.ok(stored.starts_at);
  assert.equal([...db.contracts.values()].filter((c) => c.status === "pending").length, 0);
});

test("replaying the same idempotency key returns the contract without charging again", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);

  const first = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-replay-key",
    ltcUsdPrice: 50
  });
  const balanceAfterFirst = await balanceOf(db);
  const entriesAfterFirst = db.entries.length;
  const slotsAfterFirst = db.offers.get(OFFER_ID).available_slots;

  const second = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-replay-key",
    ltcUsdPrice: 50
  });

  assert.equal(second.replayed, true);
  assert.equal(second.contract.id, first.contract.id);
  assert.equal(await balanceOf(db), balanceAfterFirst, "balance is charged once");
  assert.equal(db.entries.length, entriesAfterFirst, "no extra ledger entries");
  assert.equal(db.offers.get(OFFER_ID).available_slots, slotsAfterFirst, "slots decrement once");
  assert.equal(db.contracts.size, 1);
});

test("a crash after posting but before activation resumes instead of charging twice", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);

  // Simulate a process that reserved the contract and posted, then died.
  const userAccount = db.accounts.get(userAccountCode(USER_ID));
  const revenue = await db.ensureAccount({ code: REVENUE_ACCOUNT_CODES.LTC, accountType: "revenue" });
  const quote = quotePurchase({ offer: REFERENCE_OFFER, quantity: 1, ltcUsdPrice: 50 });
  await db.insertContract({
    user_id: USER_ID,
    external_contract_ref: "buy-crash-resume",
    name: REFERENCE_OFFER.name,
    algorithm: "Scrypt",
    hashrate: quote.hashrateGh,
    hashrate_unit: "GH/s",
    status: "pending",
    principal_ltc: quote.amountText,
    starts_at: null,
    ends_at: null
  });
  await db.postLedger({
    idempotencyKey: "LTC:contract:buy-crash-resume",
    eventType: "contract_purchase",
    asset: "LTC",
    entries: [
      { account_id: userAccount.id, direction: "debit", amount: quote.amountText, user_id: USER_ID },
      { account_id: revenue.id, direction: "credit", amount: quote.amountText, user_id: USER_ID }
    ],
    metadata: { offer_id: OFFER_ID, contract_ref: "buy-crash-resume" }
  });

  const balanceBefore = await balanceOf(db);
  const entriesBefore = db.entries.length;

  const resumed = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-crash-resume",
    ltcUsdPrice: 50
  });

  assert.equal(resumed.contract.status, "active", "pending contract is activated");
  assert.equal(await balanceOf(db), balanceBefore, "the completed charge is not repeated");
  assert.equal(db.entries.length, entriesBefore, "no duplicate ledger entries");
  assert.equal(db.contracts.size, 1);
});

test("a second purchase is refused once the balance is spent", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 2); // exactly one plan's worth at 50 USD/LTC

  await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-first-plan",
    ltcUsdPrice: 50
  });
  assert.equal(await balanceOf(db), 0);

  await assert.rejects(
    contracts.purchase({
      userId: USER_ID,
      offerId: OFFER_ID,
      quantity: 1,
      idempotencyKey: "buy-second-plan",
      ltcUsdPrice: 50
    }),
    (err) =>
      err instanceof PurchaseError &&
      err.code === "insufficient_funds" &&
      err.detail.available === "0.00000000" &&
      err.detail.required === "2.00000000"
  );
  assert.equal(db.contracts.size, 1);
});

test("out-of-stock inventory cannot be bought", async () => {
  const { db, watcher, contracts } = setup({ offer: { ...REFERENCE_OFFER, available_slots: 1 } });
  await fund(db, watcher, 5);

  const entriesAfterFunding = db.entries.length;
  assert.equal(entriesAfterFunding, 2, "the funding deposit posted its two balanced entries");

  await assert.rejects(
    contracts.purchase({ userId: USER_ID, offerId: OFFER_ID, quantity: 2, idempotencyKey: "buy-two-slots", ltcUsdPrice: 50 }),
    (err) => err instanceof PurchaseError && err.code === "offer_sold_out"
  );
  assert.equal(db.entries.length, entriesAfterFunding, "a sold-out attempt writes no ledger entries");
  assert.equal(db.contracts.size, 0, "a sold-out attempt reserves no contract");
});

test("an unpublished offer cannot be bought even with funds", async () => {
  const { db, watcher, contracts } = setup({ offer: { ...REFERENCE_OFFER, published: false } });
  await fund(db, watcher, 5);

  await assert.rejects(
    contracts.purchase({ userId: USER_ID, offerId: OFFER_ID, quantity: 1, idempotencyKey: "buy-unpublished", ltcUsdPrice: 50 }),
    (err) => err instanceof PurchaseError && err.code === "offer_not_found"
  );
  assert.equal(db.contracts.size, 0);
});

test("a short idempotency key is rejected before any write", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);
  const entriesBefore = db.entries.length;

  await assert.rejects(
    contracts.purchase({ userId: USER_ID, offerId: OFFER_ID, quantity: 1, idempotencyKey: "short", ltcUsdPrice: 50 }),
    (err) => err instanceof PurchaseError && err.code === "idempotency_key_required"
  );
  assert.equal(db.entries.length, entriesBefore);
  assert.equal(db.contracts.size, 0);
});

test("a purchase at a different rate charges the quoted LTC amount", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);

  const result = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-rate-80",
    ltcUsdPrice: 80
  });

  assert.equal(result.quote.amount, 1.25);
  assert.equal(result.contract.principal_ltc, "1.25000000");
  assert.equal(await balanceOf(db), 3.75);
  assert.equal(db.ledgerTransactions.get("LTC:contract:buy-rate-80").metadata.ltc_usd, 80);
});

// ---- USDT settlement -------------------------------------------------------

test("quotePurchase prices a USDT purchase 1:1 with USD", () => {
  const quote = quotePurchase({ offer: REFERENCE_OFFER, quantity: 2, asset: "USDT" });
  assert.equal(quote.asset, "USDT");
  assert.equal(quote.priceUsd, 200);
  assert.equal(quote.amount, 200);
  assert.equal(quote.amountText, "200.00000000");
  assert.equal(quote.ltcUsd, null, "no LTC rate is needed or recorded");
});

test("quotePurchase rejects assets other than LTC and USDT", () => {
  assert.throws(
    () => quotePurchase({ offer: REFERENCE_OFFER, quantity: 1, ltcUsdPrice: 50, asset: "BTC" }),
    (err) => err instanceof PurchaseError && err.code === "unsupported_asset"
  );
  assert.throws(
    () => quotePurchase({ offer: REFERENCE_OFFER, quantity: 1, ltcUsdPrice: 50, asset: "ETH" }),
    (err) => err instanceof PurchaseError && err.code === "unsupported_asset"
  );
});

test("a USDT balance buys a plan and posts a USDT transaction", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);          // LTC balance exists too
  await fundUsdt(db, 250);             // 250 USDT; plan is 100 USD

  const ltcBefore = await balanceOf(db);
  const result = await contracts.purchase({
    userId: USER_ID,
    offerId: OFFER_ID,
    quantity: 1,
    idempotencyKey: "buy-with-usdt",
    asset: "USDT"
  });

  assert.equal(result.quote.asset, "USDT");
  assert.equal(result.quote.amount, 100);
  assert.equal(result.contract.status, "active");
  assert.equal(result.contract.principal_ltc, null, "no LTC principal for a USDT purchase");

  const txn = db.ledgerTransactions.get("USDT:contract:buy-with-usdt");
  assert.ok(txn, "the posting is keyed by asset and purchase key");
  assert.equal(db.ledgerTransactions.has("LTC:contract:buy-with-usdt"), false, "no LTC posting with the same key");
  assert.equal(txn.asset, "USDT");
  assert.equal(txn.metadata.asset, "USDT");

  const usdtAccount = db.accounts.get(userAccountCode(USER_ID, "USDT"));
  const usdtBalance = await db.getAccountBalance(usdtAccount.id);
  assert.equal(round8(usdtBalance), 150, "250 - 100 USDT");
  assert.equal(await balanceOf(db), ltcBefore, "the LTC balance is untouched");
});

test("a USDT purchase cannot spend an LTC-only balance", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 50); // plenty of LTC, no USDT

  await assert.rejects(
    contracts.purchase({
      userId: USER_ID,
      offerId: OFFER_ID,
      quantity: 1,
      idempotencyKey: "usdt-without-usdt",
      asset: "USDT"
    }),
    (err) =>
      err instanceof PurchaseError &&
      err.code === "insufficient_funds" &&
      err.detail.asset === "USDT" &&
      err.detail.available === "0.00000000"
  );
  assert.equal(db.contracts.size, 0);
});

test("an unsupported asset is refused before anything is read or written", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);

  await assert.rejects(
    contracts.purchase({
      userId: USER_ID,
      offerId: OFFER_ID,
      quantity: 1,
      idempotencyKey: "buy-with-btc",
      asset: "BTC"
    }),
    (err) => err instanceof PurchaseError && err.code === "unsupported_asset"
  );
  assert.equal(db.contracts.size, 0);
});

test("USDT and LTC purchases of the same plan charge their own currencies", async () => {
  const { db, watcher, contracts } = setup();
  await fund(db, watcher, 5);
  await fundUsdt(db, 500);

  const ltc = await contracts.purchase({
    userId: USER_ID, offerId: OFFER_ID, quantity: 1,
    idempotencyKey: "dual-asset-ltc", ltcUsdPrice: 50, asset: "LTC"
  });
  const usdt = await contracts.purchase({
    userId: USER_ID, offerId: OFFER_ID, quantity: 1,
    idempotencyKey: "dual-asset-usdt", asset: "USDT"
  });

  assert.equal(ltc.quote.asset, "LTC");
  assert.equal(ltc.quote.amount, 2);
  assert.equal(usdt.quote.asset, "USDT");
  assert.equal(usdt.quote.amount, 100);

  // Two separate transactions, each in its own asset, both balanced.
  const ltcTxn = db.ledgerTransactions.get("LTC:contract:dual-asset-ltc");
  const usdtTxn = db.ledgerTransactions.get("USDT:contract:dual-asset-usdt");
  assert.ok(ltcTxn && usdtTxn);
  assert.equal(ltcTxn.asset, "LTC");
  assert.equal(usdtTxn.asset, "USDT");
  assert.equal(db.contracts.size, 2);
  assert.equal(db.offers.get(OFFER_ID).available_slots, 3);
});
