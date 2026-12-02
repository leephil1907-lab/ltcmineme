# Go live: purchases end to end

Everything below is what the code expects today. Nothing here invents capacity,
pricing or balances — the placeholder values are marked and must be replaced
with terms you can actually honour.

Supabase project: `https://rtnthgvztufppjotofdq.supabase.co`
(Keys: Supabase dashboard → Project Settings → API Keys → legacy `anon` and
`service_role`. The anon key is a public client value; the service-role key must
never appear in a `VITE_` variable or any static service.)

---

## 1. Render environment variables

### Static site — service `ltcmineme`

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://rtnthgvztufppjotofdq.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | the project's `anon` key |
| `VITE_API_BASE_URL` | the API service origin, e.g. `https://ltcmineme-api.onrender.com` |

Vite inlines these at **build** time. After changing any of them you must
trigger a redeploy — saving the variable alone changes nothing.

### API — service `ltcmineme-api`

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | `https://rtnthgvztufppjotofdq.supabase.co` |
| `SUPABASE_ANON_KEY` | the `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | the `service_role` key (server-side only) |
| `CORS_ORIGINS` | exact browser origins, comma-separated, no trailing slashes: `https://ltcmineme.onrender.com,https://ltcmineme-admin.onrender.com` |

Without `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, `/api/v1/balance` returns
`503` and `/api/v1/contracts/purchase` returns `503 purchases_not_configured`.
That is deliberate: no keys, no financial writes.

Leave these unset until you have the infrastructure behind them:

| Variable | Enable when |
| --- | --- |
| `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` | a synced node is reachable from Render |
| `DEPOSIT_WATCHER_ENABLED=true` | the node is up **and** deposit addresses are imported |
| `DEPOSIT_REQUIRED_CONFIRMATIONS` | optional, default `6` |
| `DEPOSIT_WATCHER_INTERVAL_MS` | optional, default `120000` |
| `MINING_POOL_API_URL`, `MINING_POOL_API_TOKEN` | a pool API exists |
| `PAYOUT_PROVIDER_URL`, `PAYOUT_PROVIDER_TOKEN` | withdrawals are implemented |

### Admin — service `ltcmineme-admin`

`VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — same
build-time redeploy rule. Never the service-role key.

### Check it took

```
curl -s https://<api>.onrender.com/api/v1/status
```

Expect `"purchases":"configured"` and `"database":"configured"`.

---

## 2. Publish one plan

Sign in once so a user exists, then find the id:

```sql
select id, email, created_at from auth.users order by created_at desc limit 5;
```

Insert the plan. **Replace every `<...>` value with real terms** — the numbers
below are shaped correctly but are placeholders, not an offer:

```sql
insert into public.market_offers
  (name, tier, hashrate_gh, duration_days, price_usd,
   maintenance_per_gh_day_usd, equipment, location, available_slots, published)
values
  ('<PLAN NAME>', '<TIER>', <HASHRATE_GH>, <DAYS>, <PRICE_USD>,
   <MAINTENANCE_USD_PER_GH_DAY>, '<EQUIPMENT>', '<LOCATION>', <SLOTS>, true)
returning id, name, price_usd, available_slots, published;
```

Rules the purchase path enforces on this row:
- `published` must be `true`, otherwise the plan is invisible and unbuyable.
- `price_usd`, `hashrate_gh` and `duration_days` must all be non-null and
  positive, otherwise the purchase returns `offer_incomplete`.
- `available_slots` is decremented by a guarded compare-and-set, so it cannot
  oversell. `null` means unlimited.

The storefront reads the same row, so the plan appears on `/mining-plans` and in
the console marketplace as soon as it is inserted — no redeploy.

---

## 3. Fund the test account without a node

A purchase can only spend a **posted ledger balance**, and the only thing that
posts one today is the deposit watcher. To test without a synced node, post an
explicit `adjustment` — this is real double-entry, so it is a genuine balance,
not a mock:

```sql
-- 1. the two accounts a deposit would have created
insert into public.ledger_accounts (account_code, asset, account_type)
values ('platform:ltc:custody', 'LTC', 'asset')
on conflict (account_code) do nothing;

insert into public.ledger_accounts (account_code, asset, account_type, owner_user_id)
values ('user:<USER_UUID>:ltc', 'LTC', 'liability', '<USER_UUID>')
on conflict (account_code) do nothing;

-- 2. the posting (debit custody, credit the user)
select public.post_ledger_transaction(
  'manual-test-funding-0001',
  'adjustment',
  'LTC',
  jsonb_build_array(
    jsonb_build_object(
      'account_id', (select id from public.ledger_accounts where account_code = 'platform:ltc:custody'),
      'direction', 'debit', 'amount', '1.00000000', 'user_id', '<USER_UUID>'
    ),
    jsonb_build_object(
      'account_id', (select id from public.ledger_accounts where account_code = 'user:<USER_UUID>:ltc'),
      'direction', 'credit', 'amount', '1.00000000', 'user_id', '<USER_UUID>'
    )
  ),
  jsonb_build_object('reason', 'manual end-to-end test funding')
);
```

Verify the balance the console will show:

```sql
select a.account_code,
       coalesce(sum(case e.direction when 'credit' then e.amount else -e.amount end), 0) as balance_ltc
from public.ledger_accounts a
left join public.ledger_entries e on e.account_id = a.id and e.status = 'posted'
where a.account_code = 'user:<USER_UUID>:ltc'
group by a.account_code;
```

The idempotency key is single-use. To fund again, change
`manual-test-funding-0001` to a new value — a replay returns the same
transaction and adds nothing.

### The same, in USDT

USDT is settled 1:1 with USD and has its own ledger accounts, so it needs its
own funding posting. Substituting the asset is enough:

```sql
insert into public.ledger_accounts (account_code, asset, account_type)
values ('platform:usdt:custody', 'USDT', 'asset')
on conflict (account_code) do nothing;

insert into public.ledger_accounts (account_code, asset, account_type, owner_user_id)
values ('user:<USER_UUID>:usdt', 'USDT', 'liability', '<USER_UUID>')
on conflict (account_code) do nothing;

select public.post_ledger_transaction(
  'manual-test-funding-usdt-0001',
  'adjustment',
  'USDT',
  jsonb_build_array(
    jsonb_build_object(
      'account_id', (select id from public.ledger_accounts where account_code = 'platform:usdt:custody'),
      'direction', 'debit', 'amount', '500.00000000', 'user_id', '<USER_UUID>'
    ),
    jsonb_build_object(
      'account_id', (select id from public.ledger_accounts where account_code = 'user:<USER_UUID>:usdt'),
      'direction', 'credit', 'amount', '500.00000000', 'user_id', '<USER_UUID>'
    )
  ),
  jsonb_build_object('reason', 'manual end-to-end test funding, USDT')
);
```

`post_ledger_transaction` refuses any entry whose account asset differs from
`p_asset`, so an LTC posting can never carry a USDT leg. `user:<UUID>:usdt` is
the account the API's balance endpoint reads when you choose USDT.

---

## 4. Buy it

In the browser: sign in → **Marketplace** → the balance panel shows both
currencies (`1.00000000 LTC`, `500.00000000 USDT`) → **Buy** on the plan →
quantity 1 → pick **LTC** or **USDT** under "Pay with" → **Confirm purchase**.

Expect: a "Contract active" panel with the LTC amount, the rate used and the
ledger transaction id, the balance reduced by that amount, and the slot count
down by one.

Or by API:

```
TOKEN=<the user's access_token>
curl -s -X POST https://<api>.onrender.com/api/v1/contracts/purchase \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"offer_id":"<OFFER_ID>","quantity":1,"asset":"USDT","idempotency_key":"buy-test-0001"}'
```

Then confirm what actually happened:

```sql
select id, name, status, hashrate, hashrate_unit, principal_ltc, starts_at, ends_at
from public.mining_contracts order by created_at desc limit 1;

select idempotency_key, event_type, metadata
from public.ledger_transactions order by created_at desc limit 1;

select direction, amount, account_id
from public.ledger_entries where ledger_transaction_id = '<TXN_UUID>';
```

`asset` must be `LTC` or `USDT`; anything else is refused with
`unsupported_asset` before a single row is read.

Correct results:
- contract `status = 'active'`, `starts_at` set, `ends_at` = start + term days
- for LTC: one `contract_purchase` transaction with `metadata.ltc_usd` equal to the rate used
- for USDT: `metadata.asset = 'USDT'` and `principal_ltc` left null, because no LTC was involved
- exactly two entries, `debit` = `credit`, both equal to the charged amount
- only the matching currency's balance drops; the other is untouched

Re-run the same `idempotency_key` and the contract comes back unchanged with
`replayed: true` — no second charge, no second slot decrement.

**Do the test in a throwaway account.** Ledger rows are append-only by trigger;
you cannot delete a posting afterwards. A reversal is a new transaction, not a
deletion.

---

## 5. Known gaps after this test passes

- No automatic funding: without a synced node and imported addresses, the only
  way to obtain a balance is the manual adjustment above.
- No emissions: contract profit depends on pool rewards, which are not
  implemented (`MINING_POOL_*` is a health probe only).
- No withdrawals: `payouts` rows exist but nothing broadcasts or settles them.
