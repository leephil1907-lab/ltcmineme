// Deposit watcher verification.
//
// Runs the real watcher against the stub Litecoin node over HTTP JSON-RPC and
// an in-memory persistence adapter that enforces the same invariants as the
// SQL ledger function (balanced entries, unique txid, unique idempotency key).
// No Supabase project and no real node are required.
//
// Run: npm --prefix server test

import test from "node:test";
import assert from "node:assert/strict";

import { server as stub } from "../stub/ltc-node.mjs";
import { litecoinRpc } from "../providers/litecoin-core.mjs";
import {
  DepositWatcher,
  CLEARING_ACCOUNT_CODE,
  depositIdempotencyKey,
  userAccountCode,
  classifyDeposit,
  receivedAmount,
  formatAmount
} from "../deposits/watcher.mjs";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const WALLET_ID = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "tltc1qstubaddress0000000000000000000000000";

/** In-memory stand-in for the Supabase service-role adapter. */
function createMemoryDb() {
  const deposits = new Map();
  const accounts = new Map();
  const ledgerTransactions = new Map();
  const entries = [];
  const audits = [];
  let accountSeq = 0;

  return {
    deposits,
    accounts,
    ledgerTransactions,
    entries,
    audits,

    async listWallets() {
      return [{ id: WALLET_ID, user_id: USER_ID, address: ADDRESS, network: "litecoin-testnet" }];
    },
    async getDeposit(txid) {
      return deposits.get(txid) || null;
    },
    async listOpenDeposits(limit = 200) {
      return [...deposits.values()].filter((d) => d.status !== "rejected").slice(0, limit);
    },
    async insertDeposit(row) {
      if (deposits.has(row.txid)) throw new Error("duplicate key value violates unique constraint \"deposits_txid_key\"");
      deposits.set(row.txid, { ...row });
      return deposits.get(row.txid);
    },
    async updateDeposit(txid, patch) {
      const current = deposits.get(txid);
      if (!current) throw new Error("deposit not found");
      deposits.set(txid, { ...current, ...patch });
      return deposits.get(txid);
    },
    async getLedgerTransaction(key) {
      return ledgerTransactions.get(key) || null;
    },
    async ensureAccount({ code, accountType, ownerUserId = null }) {
      if (accounts.has(code)) return accounts.get(code);
      const account = { id: `acct-${++accountSeq}`, account_code: code, account_type: accountType, owner_user_id: ownerUserId };
      accounts.set(code, account);
      return account;
    },
    /** Mirrors post_ledger_transaction: balanced, positive, idempotent. */
    async postLedger({ idempotencyKey, eventType, asset, entries: rows, metadata }) {
      if (!idempotencyKey || idempotencyKey.trim().length < 8) throw new Error("A valid idempotency key is required.");
      if (!Array.isArray(rows) || rows.length < 2) throw new Error("At least two ledger entries are required.");
      const debits = rows.filter((r) => r.direction === "debit").reduce((s, r) => s + Number(r.amount), 0);
      const credits = rows.filter((r) => r.direction === "credit").reduce((s, r) => s + Number(r.amount), 0);
      if (debits.toFixed(8) !== credits.toFixed(8)) throw new Error("Ledger transaction is not balanced.");
      for (const row of rows) {
        if (!row.account_id || !accounts.has(row.account_code || "")) {
          const exists = [...accounts.values()].some((a) => a.id === row.account_id);
          if (!exists) throw new Error("Every ledger account must exist and use the transaction asset.");
        }
        if (!(Number(row.amount) > 0)) throw new Error("Ledger entries contain invalid account, direction or amount values.");
      }
      const existing = ledgerTransactions.get(idempotencyKey);
      if (existing) {
        const same =
          JSON.stringify({ e: existing.eventType, rows: existing.rows, metadata: existing.metadata }) ===
          JSON.stringify({ e: eventType, rows, metadata });
        if (!same) throw new Error("Idempotency key was already used for a different transaction payload.");
        return existing.id;
      }
      const id = `txn-${ledgerTransactions.size + 1}`;
      ledgerTransactions.set(idempotencyKey, { id, eventType, asset, rows, metadata });
      for (const row of rows) entries.push({ ...row, ledger_transaction_id: id });
      return id;
    },
    async audit(event) {
      audits.push(event);
    }
  };
}

// ---- test server ----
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

async function credit(amount = 1, txid) {
  const result = await control("credit", { address: ADDRESS, amount, txid });
  return result;
}

const mine = (blocks) => control("mine", { blocks });
const orphan = (txid) => control("orphan", { txid });
const reset = () => control("reset");

function buildWatcher(db, { requiredConfirmations = 3 } = {}) {
  return new DepositWatcher({
    db,
    requiredConfirmations,
    logger: () => {}
  });
}

// ---------------------------------------------------------------------------

test("classifyDeposit maps chain depth to the deposit lifecycle", () => {
  assert.equal(classifyDeposit({ confirmations: 0, requiredConfirmations: 6, conflicted: false }), "detected");
  assert.equal(classifyDeposit({ confirmations: 1, requiredConfirmations: 6, conflicted: false }), "confirming");
  assert.equal(classifyDeposit({ confirmations: 6, requiredConfirmations: 6, conflicted: false }), "confirmed");
  assert.equal(classifyDeposit({ confirmations: 9, requiredConfirmations: 6, conflicted: false }), "confirmed");
  assert.equal(classifyDeposit({ confirmations: 4, requiredConfirmations: 6, conflicted: true }), "orphaned");
});

test("receivedAmount sums only outputs paying the watched address", () => {
  assert.equal(receivedAmount({ details: [{ category: "receive", address: ADDRESS, amount: 0.4 }] }, ADDRESS), 0.4);
  assert.equal(
    receivedAmount(
      {
        details: [
          { category: "receive", address: ADDRESS, amount: 0.25 },
          { category: "receive", address: ADDRESS, amount: 0.75 },
          { category: "receive", address: "other", amount: 5 }
        ]
      },
      ADDRESS
    ),
    1
  );
  assert.equal(receivedAmount({ details: [{ category: "send", address: "other", amount: 2 }] }, ADDRESS), 0);
});

test("a new deposit is detected at zero confirmations and not posted", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  const { txid } = await credit(1.25);

  const summary = await watcher.syncOnce();

  assert.equal(summary.scanned, 1);
  assert.equal(summary.detected, 1);
  assert.equal(summary.posted, 0);
  const deposit = db.deposits.get(txid);
  assert.equal(deposit.status, "detected");
  assert.equal(deposit.confirmations, 0);
  assert.equal(deposit.amount_ltc, "1.25000000");
  assert.equal(db.entries.length, 0);
});

test("confirmations advance the status through confirming", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db); // required: 3
  const { txid } = await credit(2);

  await watcher.syncOnce();
  await mine(1);
  const second = await watcher.syncOnce();

  assert.equal(second.confirming, 1);
  assert.equal(db.deposits.get(txid).status, "confirming");
  assert.equal(db.deposits.get(txid).confirmations, 1);
  assert.equal(db.entries.length, 0);
});

test("reaching the required depth posts one balanced ledger transaction", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  const { txid } = await credit(3.5);

  await watcher.syncOnce();
  await mine(3);
  const summary = await watcher.syncOnce();

  assert.equal(summary.confirmed, 1);
  assert.equal(summary.posted, 1);

  const deposit = db.deposits.get(txid);
  assert.equal(deposit.status, "confirmed");
  assert.equal(deposit.confirmations, 3);
  assert.ok(deposit.confirmed_at);

  const txn = db.ledgerTransactions.get(depositIdempotencyKey(txid));
  assert.ok(txn, "ledger transaction exists");
  assert.equal(txn.eventType, "deposit");
  assert.equal(txn.asset, "LTC");
  assert.equal(db.entries.length, 2);

  const [debit, creditEntry] = db.entries;
  assert.equal(debit.direction, "debit");
  assert.equal(creditEntry.direction, "credit");
  assert.equal(debit.amount, "3.50000000");
  assert.equal(creditEntry.amount, "3.50000000");
  assert.equal(db.accounts.get(CLEARING_ACCOUNT_CODE).id, debit.account_id);
  assert.equal(db.accounts.get(userAccountCode(USER_ID)).id, creditEntry.account_id);
  assert.equal(userAccountCode(USER_ID).includes(USER_ID), true);
  assert.ok(db.audits.some((a) => a.action === "deposit.posted"));
});

test("repeat passes never post the same deposit twice", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  const { txid } = await credit(1);
  await watcher.syncOnce();
  await mine(3);
  await watcher.syncOnce();

  const entriesAfterFirst = db.entries.length;
  const second = await watcher.syncOnce();
  await mine(5);
  const third = await watcher.syncOnce();

  assert.equal(second.posted, 0);
  assert.equal(third.posted, 0);
  assert.equal(db.entries.length, entriesAfterFirst);
  assert.equal(db.ledgerTransactions.size, 1);
  assert.equal(db.deposits.get(txid).status, "confirmed");
});

test("a conflicted transaction is marked orphaned and never posted", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  const { txid } = await credit(4);

  await watcher.syncOnce();
  await mine(1);
  await watcher.syncOnce();
  await orphan(txid);
  const summary = await watcher.syncOnce();

  const deposit = db.deposits.get(txid);
  assert.equal(summary.orphaned, 1);
  assert.equal(deposit.status, "orphaned");
  assert.equal(deposit.confirmations, 0);
  assert.equal(db.entries.length, 0);
  assert.equal(db.ledgerTransactions.size, 0);
});

test("an unposted deposit the node forgets is marked orphaned", async () => {
  await reset();
  const db = createMemoryDb();
  const { txid } = await credit(2);
  await buildWatcher(db).syncOnce();
  assert.equal(db.deposits.get(txid).status, "detected");

  // The node stops returning the transaction entirely (dropped from mempool).
  const forgetting = new DepositWatcher({
    db,
    requiredConfirmations: 3,
    logger: () => {},
    rpc: async (method, params) => {
      if (method === "gettransaction" && params[0] === txid) throw new Error("No such mempool or blockchain transaction");
      return litecoinRpc(method, params);
    }
  });
  const summary = await forgetting.syncOnce();

  assert.equal(db.deposits.get(txid).status, "orphaned");
  assert.equal(summary.orphaned, 1);
  assert.equal(db.entries.length, 0);
});

test("a posted deposit the node forgets is flagged, not orphaned", async () => {
  await reset();
  const db = createMemoryDb();
  const { txid } = await credit(1);
  await buildWatcher(db).syncOnce();
  await mine(3);
  await buildWatcher(db).syncOnce();
  assert.equal(db.deposits.get(txid).status, "confirmed");

  const forgetting = new DepositWatcher({
    db,
    requiredConfirmations: 3,
    logger: () => {},
    rpc: async (method, params) => {
      if (method === "gettransaction" && params[0] === txid) throw new Error("No such mempool or blockchain transaction");
      return litecoinRpc(method, params);
    }
  });
  const summary = await forgetting.syncOnce();

  assert.equal(db.deposits.get(txid).status, "confirmed");
  assert.equal(summary.needsReview.length, 1);
  assert.equal(summary.needsReview[0].reason, "vanished_after_posting");
  assert.ok(db.audits.some((a) => a.action === "deposit.vanished_after_posting"));
});

test("a reorg after posting is reported for manual reversal, never mutated", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  const { txid } = await credit(0.8);
  await watcher.syncOnce();
  await mine(3);
  await watcher.syncOnce();

  const postedEntries = db.entries.length;
  const postedTxn = db.ledgerTransactions.get(depositIdempotencyKey(txid));
  assert.ok(postedTxn);

  await orphan(txid);
  const summary = await watcher.syncOnce();

  const deposit = db.deposits.get(txid);
  assert.equal(deposit.status, "confirmed", "posted deposit status is untouched");
  assert.equal(summary.needsReview.length, 1);
  assert.equal(summary.needsReview[0].reason, "reorg_after_posting");
  assert.equal(summary.needsReview[0].ledgerTransactionId, postedTxn.id);
  assert.equal(db.entries.length, postedEntries, "no entries added or removed");
  assert.ok(db.audits.some((a) => a.action === "deposit.reorg_after_posting"));
});

test("transactions to unregistered addresses are ignored", async () => {
  await reset();
  const db = createMemoryDb();
  const watcher = buildWatcher(db);
  await control("credit", { address: "tltc1qnotourswallet", amount: 9 });

  const summary = await watcher.syncOnce();
  assert.equal(summary.scanned, 0);
  assert.equal(db.deposits.size, 0);
});

test("no watch addresses yields an actionable error instead of a silent pass", async () => {
  await reset();
  const db = createMemoryDb();
  db.listWallets = async () => [];
  const summary = await buildWatcher(db).syncOnce();

  assert.equal(summary.scanned, 0);
  assert.equal(summary.errors.length, 1);
  assert.match(summary.errors[0], /no_watch_addresses/);
});

test("amounts are emitted in the fixed precision the ledger requires", () => {
  assert.equal(formatAmount(0.1 + 0.2), "0.30000000");
  assert.match(formatAmount(1.000000005), /^[0-9]+\.[0-9]{1,12}$/);
});
