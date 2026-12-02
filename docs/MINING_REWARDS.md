# Mining rewards

Every completed hour, each active contract earns LTC into the customer's ledger
balance. "Mined today" on the dashboard and the balance itself are those entries
— nothing is estimated for display.

## The rate

```
LTC per GH/s per day = (block reward × blocks per day) / network hashrate
```

- block reward: `MINING_BLOCK_REWARD_LTC`, default `6.25`
- blocks per day: `MINING_BLOCKS_PER_DAY`, default `576`
- network hashrate: read live from Blockchair (`/api/v1/network`), cached 2 min
- pool fee: `MINING_POOL_FEE_PCT`, default `3` — deducted before crediting

`GET /api/v1/mining/rate` returns the net rate the console shows. If the network
hashrate cannot be read, nothing is credited and the run reports
`network_hashrate_unavailable`. A rate is never hardcoded or guessed.

## The posting

One balanced transaction per contract per hour:

- debit `platform:ltc:mining_rewards` (expense)
- credit `user:<uuid>:ltc` (liability)
- key `mining:<contract id>:<YYYY-MM-DDTHH>` — a repeat run, or two API
  instances, cannot credit the same hour twice
- metadata records the contract, hashrate, hour, rate, network hashrate, fee and
  any proration

An hour is prorated when the contract started or ended inside it. Contracts that
are paused, not yet started, already ended, or carry an unknown hashrate unit
earn nothing; the last case is reported for review.

## Running it

| Variable | Meaning |
| --- | --- |
| `MINING_EMISSIONS_ENABLED=true` | start the hourly worker (needs database credentials) |
| `MINING_EMISSIONS_INTERVAL_MS` | how often the worker runs, default `600000` |
| `MINING_POOL_FEE_PCT` | pool fee deducted from the gross rate, default `3` |

Manual run (admin role required):

```
curl -s -X POST https://<api>.onrender.com/api/admin/mining/run \
  -H "authorization: Bearer $TOKEN"
```

The response is the run summary: contracts seen, credited, skipped, total LTC,
the rate used, and any errors.

## What to check

1. `curl -s https://<api>.onrender.com/api/v1/status | grep -A3 miningEmissions`
   → `"enabled": true`.
2. `curl -s https://<api>.onrender.com/api/v1/mining/rate` → a plausible
   `ltcPerGhPerDay` (at 2.57 PH/s it is ≈ 0.0000566 LTC per GH/s per hour gross).
3. Run the manual trigger, then read the ledger:

```sql
select idempotency_key, event_type, metadata
from public.ledger_transactions
where event_type = 'mining_reward'
order by created_at desc limit 5;
```

4. In the app, the customer's **Mined today** tile and balance both move, and the
   plan card shows the same per-day figure the rate endpoint returns.
