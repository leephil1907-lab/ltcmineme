# Deposits (self-serve funding)

A signed-in customer is given their own Litecoin address, with a QR code, and
watches the payment confirm. No ledger adjustment is ever needed by hand.

## Flow

1. **Address.** The API asks the node for an address (`getnewaddress`), labelled
   `user:<uuid>`, and stores it in `public.wallets` (one per customer per
   network). A second visit returns the same address. With no node reachable the
   screen says deposits are closed and shows no address.
2. **Discovery.** The deposit watcher scans every wallet in `public.wallets`, so a
   payment is noticed on its next pass (default every 2 minutes).
3. **Confirmations.** The row moves `detected` → `confirming` → `confirmed` at
   `DEPOSIT_REQUIRED_CONFIRMATIONS` (default 6). The screen shows the count.
4. **Credit.** At `confirmed` the watcher posts one balanced ledger transaction
   (`deposit:<txid>`): debit `platform:ltc:custody`, credit
   `user:<uuid>:ltc`. Idempotent — a reorg after posting is reported for manual
   reversal, never edited.
5. **Check now.** The screen can trigger `POST /api/v1/deposits/check`, which
   reconciles only that customer's address and deposits.

## Environment

| Variable | Meaning |
| --- | --- |
| `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` | required to issue addresses and to watch them |
| `DEPOSIT_WATCHER_ENABLED=true` | turns the watcher on (requires the node and the service-role key) |
| `DEPOSIT_REQUIRED_CONFIRMATIONS` | default `6` |
| `DEPOSIT_WATCHER_INTERVAL_MS` | default `120000` |

Addresses are generated inside the node's wallet, so the node must hold the keys
(or be a watch-only wallet you control). USDT funding has no provider yet.

## Endpoints

- `GET /api/v1/deposits` — address, deposits, confirmation depth, totals.
- `POST /api/v1/deposits/address` — issue or return the customer's address.
- `POST /api/v1/deposits/check` — reconcile this customer now.

## Accounts and verification

Signup uses Supabase email confirmation. Buying a plan and withdrawing require a
confirmed address: the API returns `403 email_not_verified` otherwise, and the
console shows a banner with a resend button. Receiving a deposit is allowed
before confirmation — money in is never blocked.

## Check it after deploying

```
curl -s https://<api>.onrender.com/api/v1/status | grep -A4 deposits
```

Expect `"addressIssuing":"enabled"` and `"watcher":"enabled"`. Then, in the app:
**Add funds → Create my address**, send a small amount, watch the confirmation
count rise, and confirm the balance appears once it reaches the required depth.
