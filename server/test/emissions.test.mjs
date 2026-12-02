// Mining rewards: the hourly accrual that turns hashrate into a real balance.
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryDb } from "./helpers/memory-db.mjs";
import {
  EmissionService,
  bucketKey,
  ltcPerGhPerDay,
  previousHour,
  toGigahash,
  MINING_REWARDS_ACCOUNT
} from "../mining/emissions.mjs";
import { userAccountCode } from "../contracts/purchase.mjs";

const USER = "11111111-2222-3333-4444-555555555555";
const USER_B = "66666666-7777-8888-9999-aaaaaaaaaaaa";
const NETWORK = { networkHashrateHs: 2.57e15, source: "Blockchair" }; // 2.57 PH/s
const NOW = new Date("2026-12-02T04:30:00.000Z"); // the 03:00–04:00 hour just ended

const closeness = (actual, expected, epsilon = 1e-8) =>
  assert.ok(Math.abs(Number(actual) - Number(expected)) < epsilon, `${actual} !≈ ${expected}`);

function makeDb({ user = USER, hashrate = 1000, unit = "GH/s", startsAt = "2026-11-20T00:00:00.000Z", endsAt = null, status = "active" } = {}) {
  const db = createMemoryDb();
  db.insertContract({
    user_id: user,
    offer_id: "offer-1",
    external_contract_ref: `ref-${user}`,
    name: "Starter",
    hashrate,
    hashrate_unit: unit,
    status,
    starts_at: startsAt,
    ends_at: endsAt
  });
  return db;
}

const service = (db, network = async () => NETWORK, options = {}) =>
  new EmissionService({ db, network, poolFeePct: 3, ...options });

const balance = (db, code) => db.getAccountBalance(db.accounts.get(code).id);
/** Expenses hold debits, so their signed balance is negative — compare size. */
const magnitude = async (db, code) => Math.abs(await balance(db, code));

test("daily reward per GH/s follows the chain, not a hardcoded rate", () => {
  const perDay = ltcPerGhPerDay({ networkHashrateHs: 2.57e15 });
  // 6.25 LTC × 576 blocks = 3600 LTC a day over 2.57 million GH/s.
  closeness(perDay, 3600 / 2_570_000, 1e-12);

  // Twice the network hashrate halves each GH/s share.
  closeness(ltcPerGhPerDay({ networkHashrateHs: 5.14e15 }), perDay / 2, 1e-15);

  assert.equal(ltcPerGhPerDay({ networkHashrateHs: 0 }), null);
  assert.equal(ltcPerGhPerDay({ networkHashrateHs: null }), null);
});

test("hashrate units convert to GH/s", () => {
  assert.equal(toGigahash(1000, "GH/s"), 1000);
  assert.equal(toGigahash(1, "TH/s"), 1000);
  assert.equal(toGigahash(1000, "MH/s"), 1);
  assert.equal(toGigahash(1_000_000, "KH/s"), 1);
  assert.equal(toGigahash(1, "PH/s"), 1_000_000);
  assert.equal(toGigahash(100, "hashes"), null);
  assert.equal(toGigahash(0, "GH/s"), null);
});

test("the hour bucket is the completed hour before now", () => {
  const { start, end } = previousHour(NOW);
  assert.equal(start.toISOString(), "2026-12-02T03:00:00.000Z");
  assert.equal(end.toISOString(), "2026-12-02T04:00:00.000Z");
  assert.equal(bucketKey("c1", start), "mining:c1:2026-12-02T03");
});

test("an active contract earns one hour of LTC into the customer's balance", async () => {
  const db = makeDb({ hashrate: 1000 });
  const result = await service(db).runOnce(NOW);

  assert.equal(result.credited, 1);
  assert.equal(result.errors.length, 0);

  const perHour = (3600 / 2_570_000) * 0.97 / 24;
  const expected = 1000 * perHour;
  closeness(await balance(db, userAccountCode(USER)), expected);
  closeness(result.totalLtc, expected);

  const txn = db.ledgerTransactions.get("mining:c1:2026-12-02T03") ||
    [...db.ledgerTransactions.entries()].find(([key]) => key.startsWith("mining:"))?.[1];
  assert.ok(txn, "one ledger transaction was posted");
  assert.equal(txn.eventType, "mining_reward");
  assert.equal(txn.asset, "LTC");

  // The other side is the platform's reward account, not thin air.
  closeness(await magnitude(db, MINING_REWARDS_ACCOUNT), expected);
  assert.equal(db.accounts.get(MINING_REWARDS_ACCOUNT).account_type, "expense");
});

test("running twice credits the same hour once", async () => {
  const db = makeDb({ hashrate: 500 });
  const svc = service(db);

  await svc.runOnce(NOW);
  const afterFirst = await balance(db, userAccountCode(USER));
  const second = await svc.runOnce(new Date("2026-12-02T04:45:00.000Z"));

  assert.equal(second.credited, 0, "the hour was already credited");
  assert.equal(second.skipped, 1);
  closeness(await balance(db, userAccountCode(USER)), afterFirst);
  assert.equal(db.ledgerTransactions.size, 1);
});

test("a contract that started mid-hour is paid only for its share", async () => {
  const db = makeDb({ hashrate: 1000, startsAt: "2026-12-02T03:30:00.000Z" });
  const result = await service(db).runOnce(NOW);

  const perHour = (3600 / 2_570_000) * 0.97 / 24;
  closeness(await balance(db, userAccountCode(USER)), 1000 * perHour * 0.5);
  assert.equal(result.credited, 1);
});

test("contracts that are finished or not yet started earn nothing", async () => {
  const ended = makeDb({ hashrate: 1000, endsAt: "2026-12-02T02:00:00.000Z" });
  const endedRun = await service(ended).runOnce(NOW);
  assert.equal(endedRun.credited, 0);
  assert.equal(endedRun.skipped, 1);

  const future = makeDb({ hashrate: 1000, startsAt: "2026-12-02T05:00:00.000Z" });
  const futureRun = await service(future).runOnce(NOW);
  assert.equal(futureRun.credited, 0);
  assert.equal(futureRun.skipped, 1);

  // A paused contract is not in the active set at all.
  const paused = makeDb({ status: "paused" });
  const pausedRun = await service(paused).runOnce(NOW);
  assert.equal(pausedRun.contracts, 0);
  assert.equal(pausedRun.credited, 0);
});

test("no network data means no credit, and the reason is reported", async () => {
  const db = makeDb();
  const result = await service(db, async () => { throw new Error("upstream down"); }).runOnce(NOW);
  assert.equal(result.credited, 0);
  assert.match(result.errors[0], /network_unavailable/);
  assert.equal(db.accounts.size, 0, "nothing was written");

  const zero = await service(db, async () => ({ networkHashrateHs: null })).runOnce(NOW);
  assert.equal(zero.credited, 0);
  assert.ok(zero.errors.includes("network_hashrate_unavailable"));
});

test("an unknown hashrate unit is reported, never guessed", async () => {
  const db = makeDb({ unit: "widgets" });
  const result = await service(db).runOnce(NOW);
  assert.equal(result.credited, 0);
  assert.equal(result.needsReview[0].reason, "unknown_hashrate_unit");
  assert.equal(db.accounts.size, 0);
});

test("two customers are credited into their own balances", async () => {
  const db = makeDb({ user: USER, hashrate: 1000 });
  db.insertContract({
    user_id: USER_B,
    offer_id: "offer-1",
    external_contract_ref: "ref-b",
    name: "Starter",
    hashrate: 2000,
    hashrate_unit: "GH/s",
    status: "active",
    starts_at: "2026-11-20T00:00:00.000Z",
    ends_at: null
  });

  const result = await service(db).runOnce(NOW);
  assert.equal(result.credited, 2);

  const perHour = (3600 / 2_570_000) * 0.97 / 24;
  closeness(await balance(db, userAccountCode(USER)), 1000 * perHour);
  closeness(await balance(db, userAccountCode(USER_B)), 2000 * perHour);
  closeness(await magnitude(db, MINING_REWARDS_ACCOUNT), 3000 * perHour);
});

test("the pool fee reduces what the customer receives", async () => {
  const db = makeDb({ hashrate: 1000 });
  const noFee = makeDb({ hashrate: 1000 });
  await service(noFee, async () => NETWORK, { poolFeePct: 0 }).runOnce(NOW);
  await service(db, async () => NETWORK, { poolFeePct: 5 }).runOnce(NOW);

  const gross = await balance(noFee, userAccountCode(USER));
  const net = await balance(db, userAccountCode(USER));
  closeness(net, gross * 0.95, 1e-8);
  assert.ok(net < gross);
});
