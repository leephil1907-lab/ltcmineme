// Stub Litecoin Core node — test and local-verification only.
//
// Speaks the same JSON-RPC shape the production provider uses, so switching to
// a real node is an environment change, not a code change. Chain state is
// driven by a small control API:
//
//   POST /__control/reset
//   POST /__control/credit   { address, amount, txid?, confirmations? }
//   POST /__control/mine     { blocks }        advance the chain by N blocks
//   POST /__control/orphan   { txid }          mark a tx conflicted (reorg)
//   GET  /__control/state
//
// Run: LTC_STUB_PORT=18543 node stub/ltc-node.mjs
// The watcher then uses LTC_RPC_URL=http://127.0.0.1:18543

import http from "node:http";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.LTC_STUB_PORT || 18543);
const EXPECTED_USER = process.env.LTC_RPC_USER || "";
const EXPECTED_PASSWORD = process.env.LTC_RPC_PASSWORD || "";

const state = {
  height: 2_800_000,
  transactions: new Map() // txid -> transaction
};

function randomTxid() {
  return randomBytes(32).toString("hex");
}

function blockHash(height) {
  return randomBytes(32).toString("hex").slice(0, 64) + String(height);
}

function newTx({ address, amount, txid, confirmations = 0 }) {
  const id = txid || randomTxid();
  const tx = {
    txid: id,
    address,
    amount: Number(amount),
    confirmations,
    blockhash: confirmations > 0 ? blockHash(state.height - confirmations + 1) : null,
    time: Math.floor(Date.now() / 1000)
  };
  state.transactions.set(id, tx);
  return tx;
}

/** Wallet-style projection of a transaction, as `listtransactions` returns it. */
function asWalletTx(tx) {
  return {
    address: tx.address,
    category: tx.confirmations < 0 ? "conflicted" : "receive",
    amount: tx.amount,
    vout: 0,
    confirmations: tx.confirmations,
    txid: tx.txid,
    time: tx.time,
    blockhash: tx.blockhash || undefined
  };
}

function rpcResult(method, params) {
  switch (method) {
    case "getblockchaininfo":
      return {
        chain: process.env.LTC_STUB_CHAIN || "test",
        blocks: state.height,
        headers: state.height,
        initialblockdownload: false,
        bestblockhash: blockHash(state.height)
      };
    case "getblockcount":
      return state.height;
    case "listtransactions": {
      const count = Number(params?.[1] ?? 100);
      const skip = Number(params?.[2] ?? 0);
      const all = [...state.transactions.values()]
        .sort((a, b) => b.time - a.time)
        .map(asWalletTx);
      return all.slice(skip, skip + count);
    }
    case "gettransaction": {
      const tx = state.transactions.get(String(params?.[0]));
      if (!tx) {
        const error = new Error("No such mempool or blockchain transaction");
        error.rpcCode = -5;
        throw error;
      }
      return {
        txid: tx.txid,
        amount: tx.amount,
        confirmations: tx.confirmations,
        blockhash: tx.blockhash || undefined,
        time: tx.time,
        details: [
          {
            address: tx.address,
            category: tx.confirmations < 0 ? "conflicted" : "receive",
            amount: tx.amount
          }
        ]
      };
    }
    case "getreceivedbyaddress": {
      const address = String(params?.[0]);
      const minconf = Number(params?.[1] ?? 1);
      return [...state.transactions.values()]
        .filter((tx) => tx.address === address && tx.confirmations >= minconf)
        .reduce((total, tx) => total + tx.amount, 0);
    }
    default: {
      const error = new Error(`Method not found: ${method}`);
      error.rpcCode = -32601;
      throw error;
    }
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

function authorized(req) {
  if (!EXPECTED_USER && !EXPECTED_PASSWORD) return true;
  const header = req.headers.authorization || "";
  const match = /^Basic\s+(.+)$/i.exec(header);
  if (!match) return false;
  const [user, password] = Buffer.from(match[1], "base64").toString("utf8").split(":");
  return user === EXPECTED_USER && password === EXPECTED_PASSWORD;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  // ---- control API (tests only; never part of the production provider) ----
  if (url.pathname.startsWith("/__control/")) {
    if (req.method === "GET" && url.pathname === "/__control/state") {
      sendJson(res, 200, { height: state.height, transactions: [...state.transactions.values()] });
      return;
    }
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "method_not_allowed" });
      return;
    }
    let body;
    try {
      body = await readBody(req);
    } catch {
      sendJson(res, 400, { error: "invalid_json" });
      return;
    }
    try {
      if (url.pathname === "/__control/reset") {
        state.transactions.clear();
        state.height = 2_800_000;
        sendJson(res, 200, { ok: true });
        return;
      }
      if (url.pathname === "/__control/credit") {
        if (!body.address || !(Number(body.amount) > 0)) {
          sendJson(res, 400, { error: "address_and_positive_amount_required" });
          return;
        }
        const tx = newTx(body);
        sendJson(res, 200, { ok: true, txid: tx.txid, transaction: tx });
        return;
      }
      if (url.pathname === "/__control/mine") {
        const blocks = Math.max(1, Number(body.blocks || 1));
        for (const tx of state.transactions.values()) {
          if (tx.confirmations >= 0) tx.confirmations += blocks;
          if (tx.confirmations > 0) tx.blockhash = tx.blockhash || blockHash(state.height);
        }
        state.height += blocks;
        sendJson(res, 200, { ok: true, height: state.height });
        return;
      }
      if (url.pathname === "/__control/orphan") {
        const tx = state.transactions.get(String(body.txid));
        if (!tx) {
          sendJson(res, 404, { error: "unknown_txid" });
          return;
        }
        tx.confirmations = -1;
        tx.blockhash = null;
        sendJson(res, 200, { ok: true, txid: tx.txid, confirmations: tx.confirmations });
        return;
      }
      sendJson(res, 404, { error: "unknown_control_endpoint" });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || "control_failed" });
    }
    return;
  }

  // ---- JSON-RPC ----
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "method_not_allowed" });
    return;
  }
  if (!authorized(req)) {
    res.writeHead(401, { "www-authenticate": 'Basic realm="litecoin-stub"' });
    res.end(JSON.stringify({ error: "unauthorized" }));
    return;
  }
  let payload;
  try {
    payload = await readBody(req);
  } catch {
    sendJson(res, 400, { error: "invalid_json" });
    return;
  }
  const id = payload?.id ?? null;
  try {
    const result = rpcResult(payload?.method, payload?.params);
    sendJson(res, 200, { result, error: null, id });
  } catch (err) {
    sendJson(res, 200, { result: null, error: { code: err?.rpcCode || -1, message: err?.message || "rpc_error" }, id });
  }
});

// Explicitly opt-in: a fake node must never start by accident in production.
if (process.env.LTC_STUB_AUTOSTART === "true") {
  server.listen(PORT, "127.0.0.1", () => {
    process.stdout.write(`stub Litecoin node listening on 127.0.0.1:${PORT}\n`);
  });
}

export { server, state };
