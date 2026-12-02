// Withdrawal tests: address rules, per-plan daily allowance, the ledger hold,
// and what happens when the node refuses to send.
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryDb } from "./helpers/memory-db.mjs";
import {
  WithdrawalService,
  WithdrawalError,
  looksLikeLitecoinAddress,
  PAYOUT_PENDING_ACCOUNT
} from "../payouts/withdraw.mjs";
import { userAccountCode } from "../contracts/purchase.mjs";
import { formatAmount } from "../deposits/watcher.mjs";

const USER_ID = "9d1f0f3a-5f0c-4d0e-9a3b-2c7e5f8a1b4d";
const ADDRESS = "ltc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
const OTHER_ADDRESS = "LdP8Qox1VAhCzLJNqrr74YovaWYyNBUWvL";

/** A node stub: addresses valid unless listed, sends succeed unless told otherwise. */
function fakeNode({ invalid = [], sendFails = false, confirmations = 0 } = {}) {
  const sent = [];
  const rpc = async (method, params = []) => {
    if (method === "validateaddress") return { isvalid: !invalid.includes(params[0]) };
    if (method === "gettransaction") return { confirmations };
    if (method === "sendtoaddress") {
      if (sendFails) throw new Error("insufficient funds in the node wallet");
      sent.push({ address: params[0], amount: params[1] });
      return `txid-${sent.length}`;
    }
    throw new Error(`unexpected rpc ${method}`);
  };
  return { rpc, sent };
}

async function setup({
  dailyWithdrawal = 0.05,
  fundLtc = 1,
  node = fakeNode(),
  nodeConfigured = true,
  defaultDailyLtc = 0,
  autoSend = true
} = {}) {
  const db = createMemoryDb();
  const offer = db.seedOffer({
    id: "offer-1",
    name: "Starter",
    price_usd: 25,
    hashrate_gh: 1000,
    duration_days: 30,
    daily_withdrawal_ltc: dailyWithdrawal
  });

  const custody = await db.ensureAccount({ code: "platform:ltc:custody", accountType: "asset" });
  const user = await db.ensureAccount({
    code: userAccountCode(USER_ID),
    accountType: "liability",
    ownerUserId: USER_ID
  });
  if (fundLtc > 0) {
    await db.postLedger({
      idempotencyKey: `deposit:seed-${fundLtc}`,
      eventType: "deposit",
      asset: "LTC",
      entries: [
        { account_id: custody.id, direction: "debit", amount: formatAmount(fundLtc), user_id: USER_ID },
        { account_id: user.id, direction: "credit", amount: formatAmount(fundLtc), user_id: USER_ID }
      ],
      metadata: {}
    });
  }

  const contract = await db.insertContract({
    user_id: USER_ID,
    offer_id: offer.id,
    name: offer.name,
    status: "active",
    hashrate: 1000,
    hashrate_unit: "GH/s"
  });

  const service = new WithdrawalService({
    db,
    rpc: node.rpc,
    nodeConfigured: () => nodeConfigured,
    userAccountCode,
    autoSend,
    defaultDailyLtc
  });

  return { db, offer, contract, service, node, user };
}

const balanceOf = (db, code) => db.getAccountBalance(db.accounts.get(code).id);

test("only Litecoin-shaped addresses are accepted", () => {
  assert.equal(looksLikeLitecoinAddress("ltc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh"), true);
  assert.equal(looksLikeLitecoinAddress("LdP8Qox1VAhCzLJNqrr74YovaWYyNBUWvL"), true);
  assert.equal(looksLikeLitecoinAddress("M8T1B2Z92eBTDMKGqxi123ff3eGxXy5F5P"), true);
  assert.equal(looksLikeLitecoinAddress("3QJmV3qfvL9SuYo34YihAf3sRCW3qSinyC"), true);

  assert.equal(looksLikeLitecoinAddress("bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4"), false, "bitcoin segwit");
  assert.equal(looksLikeLitecoinAddress("1BoatSLRHtKNngkdXEeobR76b53LETtpyT"), false, "bitcoin legacy");
  assert.equal(looksLikeLitecoinAddress("ltc1"), false);
  assert.equal(looksLikeLitecoinAddress(""), false);
  assert.equal(looksLikeLitecoinAddress(null), false);
  assert.equal(looksLikeLitecoinAddress("not an address"), false);
});

test("an account with no plan cannot withdraw", async () => {
  const db = createMemoryDb();
  const service = new WithdrawalService({
    db,
    rpc: fakeNode().rpc,
    nodeConfigured: () => true,
    userAccountCode
  });
  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.01, address: ADDRESS }),
    (err) => err instanceof WithdrawalError && err.code === "withdrawals_locked" && err.status === 403
  );
});

test("the plan's daily allowance is enforced, and says how much is left", async () => {
  const { service } = await setup({ dailyWithdrawal: 0.05 });
  const summary = await service.summary(USER_ID);
  assert.equal(summary.dailyLtc, 0.05);
  assert.equal(summary.dailySource, "plan");
  assert.equal(summary.planName, "Starter");

  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.08, address: ADDRESS }),
    (err) =>
      err.code === "over_daily_limit" &&
      err.detail.dailyLtc === 0.05 &&
      err.detail.remainingLtc === 0.05
  );
});

test("a bigger plan raises the allowance", async () => {
  const db = createMemoryDb();
  db.seedOffer({ id: "small", name: "Starter", price_usd: 25, hashrate_gh: 1000, duration_days: 30, daily_withdrawal_ltc: 0.05 });
  db.seedOffer({ id: "big", name: "Pro", price_usd: 1850, hashrate_gh: 20000, duration_days: 180, daily_withdrawal_ltc: 1.5 });
  await db.insertContract({ user_id: USER_ID, offer_id: "small", name: "Starter", status: "active" });
  const service = new WithdrawalService({ db, rpc: fakeNode().rpc, nodeConfigured: () => true, userAccountCode });

  assert.equal((await service.allowance(USER_ID)).dailyLtc, 0.05);

  await db.insertContract({ user_id: USER_ID, offer_id: "big", name: "Pro", status: "active" });
  const raised = await service.allowance(USER_ID);
  assert.equal(raised.dailyLtc, 1.5, "the best active plan wins");
  assert.equal(raised.planName, "Pro");
});

test("a withdrawal holds the balance and the node sends it", async () => {
  const { db, service, node } = await setup({ dailyWithdrawal: 0.05, fundLtc: 1 });
  const result = await service.request({ userId: USER_ID, amountLtc: 0.02, address: ADDRESS });

  assert.equal(result.sent, true);
  assert.equal(result.payout.status, "broadcasting");
  assert.equal(result.payout.txid, "txid-1");
  assert.deepEqual(node.sent, [{ address: ADDRESS, amount: "0.02000000" }]);

  assert.equal(await balanceOf(db, userAccountCode(USER_ID)), 0.98, "balance drops by the amount");
  assert.equal(await balanceOf(db, PAYOUT_PENDING_ACCOUNT), 0.02, "the hold sits in the pending account");

  const summary = await service.summary(USER_ID);
  assert.equal(summary.balanceLtc, 0.98);
  assert.equal(summary.usedTodayLtc, 0.02);
  assert.equal(summary.remainingTodayLtc, 0.03);
  assert.equal(summary.history.length, 1);
  assert.equal(summary.history[0].status, "broadcasting");
});

test("manual approval dispatches a held payout once with a recoverable wallet comment", async () => {
  const node = fakeNode();
  const { db, service } = await setup({ node, fundLtc: 1, dailyWithdrawal: 0.05, autoSend: false });
  const held = await service.request({ userId: USER_ID, amountLtc: 0.02, address: ADDRESS });
  assert.equal(held.sent, false);
  assert.equal(held.payout.status, "requested");

  const approved = await service.approve(held.payout.id, "admin-user");
  assert.equal(approved.payout.status, "broadcasting");
  assert.equal(approved.payout.txid, "txid-1");
  assert.equal(node.sent.length, 1);
  assert.ok(db.audits.some((event) => event.action === "payout.broadcast"));

  const replay = await service.approve(held.payout.id, "admin-user");
  assert.equal(replay.replayed, true);
  assert.equal(node.sent.length, 1, "retry does not send a second payment");
});

test("broadcast payouts become confirmed only after three chain confirmations", async () => {
  const node = fakeNode({ confirmations: 2 });
  const { db, service } = await setup({ node, fundLtc: 1, dailyWithdrawal: 0.05 });
  const sent = await service.request({ userId: USER_ID, amountLtc: 0.02, address: ADDRESS });
  assert.equal(sent.payout.status, "broadcasting");

  const first = await service.reconcileBroadcasts();
  assert.equal(first.pending, 1);
  assert.equal((await service.summary(USER_ID)).history[0].status, "broadcasting");

  node.rpc = async (method, params = []) => {
    if (method === "gettransaction") return { confirmations: 3 };
    throw new Error(`unexpected rpc ${method}`);
  };
  const second = await service.reconcileBroadcasts();
  assert.equal(second.confirmed, 1);
  assert.equal((await service.summary(USER_ID)).history[0].status, "confirmed");
  assert.ok(db.audits.some((event) => event.action === "payout.confirmed"));
  assert.equal((await service.reconcileBroadcasts()).confirmed, 0, "confirmed payouts are not reprocessed");
});

test("the allowance is a daily total, not per request", async () => {
  const { service } = await setup({ dailyWithdrawal: 0.05, fundLtc: 1 });
  await service.request({ userId: USER_ID, amountLtc: 0.03, address: ADDRESS });

  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.03, address: ADDRESS }),
    (err) => err.code === "over_daily_limit" && err.detail.remainingLtc === 0.02
  );

  // A smaller request that fits is still allowed.
  const second = await service.request({ userId: USER_ID, amountLtc: 0.02, address: OTHER_ADDRESS });
  assert.equal(second.sent, true);
  assert.equal((await service.summary(USER_ID)).remainingTodayLtc, 0);
});

test("an address the node rejects is refused before anything is held", async () => {
  const node = fakeNode({ invalid: [OTHER_ADDRESS] });
  const { service, db } = await setup({ node, fundLtc: 1 });
  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.01, address: OTHER_ADDRESS }),
    (err) => err.code === "invalid_address"
  );
  assert.equal(db.payouts.size, 0, "no request recorded");
  assert.equal(await balanceOf(db, userAccountCode(USER_ID)), 1, "balance untouched");
});

test("a malformed address never reaches the node", async () => {
  const { service, db } = await setup({ fundLtc: 1 });
  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.01, address: "send me coins" }),
    (err) => err.code === "invalid_address"
  );
  assert.equal(db.payouts.size, 0);
});

test("more than the balance is refused", async () => {
  const { service } = await setup({ dailyWithdrawal: 5, fundLtc: 0.1 });
  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.2, address: ADDRESS }),
    (err) => err.code === "insufficient_funds" && err.detail.availableLtc === 0.1
  );
});

test("a failed broadcast releases the hold instead of keeping the money", async () => {
  const node = fakeNode({ sendFails: true });
  const { db, service } = await setup({ node, fundLtc: 1, dailyWithdrawal: 0.05 });

  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.02, address: ADDRESS }),
    (err) => err.code === "broadcast_failed"
  );

  assert.equal(await balanceOf(db, userAccountCode(USER_ID)), 1, "the balance is whole again");
  assert.equal(await balanceOf(db, PAYOUT_PENDING_ACCOUNT), 0, "nothing is left pending");

  const payout = [...db.payouts.values()][0];
  assert.equal(payout.status, "failed");
});

test("without a node the request is recorded but nothing is sent", async () => {
  const { db, service } = await setup({ nodeConfigured: false, fundLtc: 1, dailyWithdrawal: 0.05 });
  const result = await service.request({ userId: USER_ID, amountLtc: 0.02, address: ADDRESS });

  assert.equal(result.sent, false);
  assert.equal(result.reason, "node_not_configured");
  assert.equal(result.payout.status, "requested");
  assert.equal(await balanceOf(db, userAccountCode(USER_ID)), 0.98, "the amount is still held");
});

test("summary reports the base allowance when a plan states none", async () => {
  const { service } = await setup({ dailyWithdrawal: null, defaultDailyLtc: 0.01, fundLtc: 1 });
  const summary = await service.summary(USER_ID);
  assert.equal(summary.dailyLtc, 0.01);
  assert.equal(summary.dailySource, "base");
  await service.request({ userId: USER_ID, amountLtc: 0.01, address: ADDRESS });
  await assert.rejects(
    service.request({ userId: USER_ID, amountLtc: 0.01, address: ADDRESS }),
    (err) => err.code === "over_daily_limit"
  );
});
