// Self-serve deposits: issuing an address, showing the pending payment, and
// crediting it once the chain agrees. The address is always the node's.
import test from "node:test";
import assert from "node:assert/strict";
import { createMemoryDb } from "./helpers/memory-db.mjs";
import { DepositIntake, DepositIntakeError } from "../deposits/intake.mjs";
import { DepositWatcher, depositIdempotencyKey } from "../deposits/watcher.mjs";
import { userAccountCode } from "../contracts/purchase.mjs";

const USER = "3f7c1b52-8f24-4f0b-9d21-6a9c5e2b7d10";
const OTHER_USER = "aa11bb22-cc33-dd44-ee55-ff6677889900";
const ADDRESS = "ltc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";

function nodeStub({ address = ADDRESS, addresses = null, amount = 0.25, confirmations = 0, failNewAddress = false } = {}) {
  const state = { confirmations, newAddressCalls: 0, txid: "ab".repeat(32) };
  const rpc = async (method, params = []) => {
    if (method === "getnewaddress") {
      state.newAddressCalls += 1;
      if (failNewAddress) throw new Error("wallet is locked");
      // A real node hands out a fresh address each time.
      return addresses ? addresses[state.newAddressCalls - 1] ?? address : address;
    }
    if (method === "listtransactions") {
      return [{ txid: state.txid, category: "receive", address, amount, confirmations: state.confirmations }];
    }
    if (method === "gettransaction") {
      return { txid: params[0], confirmations: state.confirmations, details: [{ category: "receive", address, amount }] };
    }
    throw new Error(`unexpected rpc ${method}`);
  };
  return { rpc, state };
}

test("with no node, deposits are closed and no address is invented", async () => {
  const db = createMemoryDb();
  const intake = new DepositIntake({ db, rpc: nodeStub().rpc, nodeConfigured: () => false });

  const availability = intake.availability();
  assert.equal(availability.open, false);
  assert.equal(availability.reason, "node_not_configured");

  await assert.rejects(
    intake.ensureAddress(USER),
    (err) => err instanceof DepositIntakeError && err.code === "deposits_not_open" && err.status === 503
  );

  const overview = await intake.overview(USER);
  assert.equal(overview.address, null);
  assert.deepEqual(overview.deposits, []);
});

test("addresses stay unavailable when automatic watcher is disabled", async () => {
  const db = createMemoryDb();
  const node = nodeStub();
  const intake = new DepositIntake({ db, rpc: node.rpc, nodeConfigured: () => true, watcherEnabled: false });
  const availability = intake.availability();
  assert.equal(availability.open, false);
  assert.equal(availability.reason, "deposit_watcher_not_configured");
  assert.match(availability.message, /Deposits open shortly/);
  await assert.rejects(intake.ensureAddress(USER), (err) => err.code === "deposits_not_open");
  assert.equal(node.state.newAddressCalls, 0);
});

test("the node issues one address per customer, and it is reused", async () => {
  const db = createMemoryDb();
  const node = nodeStub({ addresses: [ADDRESS, "LdP8Qox1VAhCzLJNqrr74YovaWYyNBUWvL"] });
  const intake = new DepositIntake({ db, rpc: node.rpc, nodeConfigured: () => true });

  const first = await intake.ensureAddress(USER);
  assert.equal(first.created, true);
  assert.equal(first.wallet.address, ADDRESS);
  assert.equal(first.wallet.label, `user:${USER}`);
  assert.equal(node.state.newAddressCalls, 1);

  const second = await intake.ensureAddress(USER);
  assert.equal(second.created, false);
  assert.equal(second.wallet.address, ADDRESS);
  assert.equal(node.state.newAddressCalls, 1, "the node is not asked twice");

  // A different customer gets their own row from the node's next address.
  const other = await intake.ensureAddress(OTHER_USER);
  assert.equal(other.wallet.user_id, OTHER_USER);
  assert.notEqual(other.wallet.address, ADDRESS);
});

test("a locked node produces a clear failure, not a placeholder address", async () => {
  const db = createMemoryDb();
  const intake = new DepositIntake({
    db,
    rpc: nodeStub({ failNewAddress: true }).rpc,
    nodeConfigured: () => true
  });
  await assert.rejects(
    intake.ensureAddress(USER),
    (err) => err.code === "address_generation_failed" && err.status === 502
  );
  assert.equal(db.accounts.size, 0, "nothing was written");
});

test("a pending deposit is shown with its confirmation count, not credited yet", async () => {
  const db = createMemoryDb();
  const node = nodeStub({ confirmations: 2 });
  const intake = new DepositIntake({ db, rpc: node.rpc, nodeConfigured: () => true, requiredConfirmations: 4 });
  await intake.ensureAddress(USER);
  await db.insertDeposit({
    user_id: USER,
    wallet_id: (await intake.currentAddress(USER)).id,
    txid: node.state.txid,
    amount_ltc: "0.25000000",
    confirmations: 2,
    required_confirmations: 4,
    status: "confirming",
    first_seen_at: new Date().toISOString(),
    confirmed_at: null
  });

  const overview = await intake.overview(USER);
  assert.equal(overview.deposits.length, 1);
  assert.equal(overview.deposits[0].status, "confirming");
  assert.equal(overview.deposits[0].confirmations, 2);
  assert.equal(overview.deposits[0].required_confirmations, 4);
  assert.equal(overview.deposits[0].credited, false);
  assert.equal(overview.totals.pendingLtc, "0.25000000");
  assert.equal(overview.totals.confirmedLtc, "0.00000000");
});

test("checking a customer reconciles only their deposit and credits it when deep enough", async () => {
  const db = createMemoryDb();
  const node = nodeStub({ confirmations: 3, amount: 0.4 });
  const intake = new DepositIntake({ db, rpc: node.rpc, nodeConfigured: () => true, requiredConfirmations: 3 });
  const wallet = (await intake.ensureAddress(USER)).wallet;

  const watcher = new DepositWatcher({ db, rpc: node.rpc, requiredConfirmations: 3 });
  await watcher.reconcileUser(USER);

  const stored = await db.getDeposit(node.state.txid);
  assert.ok(stored, "the payment was discovered");
  assert.equal(stored.status, "confirmed");
  assert.equal(stored.user_id, USER);
  assert.ok(
    db.ledgerTransactions.get(depositIdempotencyKey(node.state.txid)),
    "a ledger transaction was posted"
  );

  const account = db.accounts.get(userAccountCode(USER));
  assert.equal(await db.getAccountBalance(account.id), 0.4, "the balance is spendable");

  const overview = await intake.overview(USER);
  assert.equal(overview.deposits[0].credited, true);
  assert.equal(overview.totals.confirmedLtc, "0.40000000");
  assert.equal(overview.address, wallet.address);

  // A second check changes nothing: same one transaction, same balance.
  await watcher.reconcileUser(USER);
  assert.equal(db.ledgerTransactions.size, 1);
  assert.equal(await db.getAccountBalance(account.id), 0.4);
});

test("one customer's check never touches another customer's deposits", async () => {
  const db = createMemoryDb();
  const node = nodeStub({ confirmations: 1, amount: 0.1 });
  const intake = new DepositIntake({ db, rpc: node.rpc, nodeConfigured: () => true, requiredConfirmations: 1 });
  const wallet = (await intake.ensureAddress(USER)).wallet;

  await db.insertDeposit({
    user_id: OTHER_USER,
    wallet_id: "someone-else",
    txid: "cd".repeat(32),
    amount_ltc: "9.00000000",
    confirmations: 0,
    required_confirmations: 3,
    status: "detected",
    first_seen_at: new Date().toISOString(),
    confirmed_at: null
  });

  const watcher = new DepositWatcher({ db, rpc: node.rpc, requiredConfirmations: 1 });
  await watcher.reconcileUser(USER);

  const other = await db.getDeposit("cd".repeat(32));
  assert.equal(other.status, "detected", "untouched");
  assert.equal(other.user_id, OTHER_USER);
  assert.equal(db.deposits.size, 2, "one row per customer");
  assert.ok(wallet.id);
});
