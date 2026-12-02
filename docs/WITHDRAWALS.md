# Withdrawals

A customer asks for LTC to any Litecoin address they control. The size of the
withdrawal is limited by the plan they hold: the entry plan moves a little per
day, bigger plans move more.

## How a request is handled

1. **Checks.** The address must be a Litecoin address (`ltc1…`, `L…`, `M…`,
   `3…`), and — when the node is connected — `validateaddress` must agree before
   any money moves.
2. **Allowance.** The daily allowance is the highest `daily_withdrawal_ltc` among
   the customer's **active** plans. No active plan means the account falls back to
   `PAYOUT_DEFAULT_DAILY_LTC` (default `0`, i.e. withdrawals stay locked).
3. **Hold.** The amount is debited from the customer's balance and credited to
   `platform:ltc:payouts_pending` in one ledger transaction keyed
   `payout:<payout id>`. It therefore leaves the spendable balance immediately and
   a second request cannot reuse it.
4. **Send.** With a node connected and `PAYOUTS_AUTO_SEND` not set to `false`, the
   API calls `sendtoaddress` and records the txid; the row becomes `broadcasting`.
   Without a node the request stays `requested` for an operator to send.
5. **Failure.** If `sendtoaddress` fails, the hold is undone by a **reversal**
   transaction (the ledger is never edited) and the row is marked `failed`.

## Environment (API service)

| Variable | Meaning |
| --- | --- |
| `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` | the node used to validate addresses and send payments |
| `PAYOUTS_AUTO_SEND` | `false` to record requests without sending (operator sends manually). Default: send when a node is configured |
| `PAYOUT_DEFAULT_DAILY_LTC` | allowance for accounts with no plan carrying its own limit. Default `0` |
| `PAYOUT_MIN_LTC` | smallest single withdrawal. Optional |
| `PAYOUT_MAX_LTC` | largest single withdrawal. Optional |

## Migration

Run `supabase/migrations/20261203030000_payout_limits.sql`. It adds
`market_offers.daily_withdrawal_ltc`, links each contract to the plan it was
bought from (`mining_contracts.offer_id`) and indexes payouts by customer.

## Set the allowance on your plans

```sql
update public.market_offers set daily_withdrawal_ltc = 0.02 where name = 'Starter';
update public.market_offers set daily_withdrawal_ltc = 0.15 where name = 'Standard';
update public.market_offers set daily_withdrawal_ltc = 1.00 where name = 'Pro';
```

`null` means "this plan does not state a limit"; it will not raise anyone's
allowance. Contracts created before the migration have no `offer_id`, so their
holders fall back to `PAYOUT_DEFAULT_DAILY_LTC` until they buy again.

## What to check after deploying

```
curl -s https://<api>.onrender.com/api/v1/payouts -H "authorization: Bearer $TOKEN"
```

Expect `dailyLtc`, `usedTodayLtc`, `remainingTodayLtc`, `nodeConfigured`, `autoSend`
and `history`. Then, with a throwaway account:

- request an amount above `remainingTodayLtc` → `409 over_daily_limit`;
- request to a Bitcoin address → `400 invalid_address`, balance untouched;
- request a valid amount → balance drops, one `payout` transaction with two
  balanced entries, row `broadcasting` with a txid;
- request again for more than what is left today → refused.
