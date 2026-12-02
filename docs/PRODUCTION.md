# Production checklist

Everything the running product needs, in the order to do it.

## 1. Database

Apply every migration in `supabase/migrations`, oldest first:

```
20261201170000_ltcmineme_core.sql
20261201200000_ledger_posting.sql
20261202210000_security_indexes.sql
20261202220000_ledger_validation_fix.sql
20261202230000_ledger_fingerprint_guard.sql
20261202240000_market_offers.sql
20261203000000_auth_signup_profile.sql
20261203030000_payout_limits.sql
```

Then publish your plans and their withdrawal allowances:

```sql
update public.market_offers set daily_withdrawal_ltc = 0.02 where name = 'Starter';
update public.market_offers set daily_withdrawal_ltc = 0.15 where name = 'Standard';
update public.market_offers set daily_withdrawal_ltc = 1.00 where name = 'Pro';
```

## 2. Email (signup confirmation and password reset)

The app sends through Supabase Auth. In **Authentication → URL Configuration**:

- Site URL: `https://<your-site>.onrender.com/`
- Redirect allow list: `https://<your-site>.onrender.com/**`,
  `https://ltcmineme-admin.onrender.com/**`

In **Authentication → Emails**, connect a real SMTP provider (Resend, Postmark,
SES, Mailgun). The built-in sender is rate-limited to a handful of messages an
hour and frequently lands in spam — with a custom SMTP, confirmations arrive
reliably. Set the sender to a domain you control (SPF + DKIM on that domain).

In **Authentication → Providers → Email**, keep "Confirm email" **on**: buying a
plan and withdrawing require a confirmed address. Receiving a deposit does not.

Confirm in the product: sign up with a real address, open the link, land in the
console with the banner gone.

## 3. API service (`ltcmineme-api`)

| Variable | Required for |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | balances, purchases, payouts |
| `CORS_ORIGINS` | exact browser origins, comma-separated |
| `LTC_RPC_URL`, `LTC_RPC_USER`, `LTC_RPC_PASSWORD` | deposit addresses, deposit watching, withdrawals |
| `DEPOSIT_WATCHER_ENABLED=true` | crediting deposits automatically |
| `DEPOSIT_REQUIRED_CONFIRMATIONS` | default 6 |
| `MINING_EMISSIONS_ENABLED=true` | crediting mined LTC every hour |
| `MINING_POOL_FEE_PCT` | default 3 |
| `PAYOUTS_AUTO_SEND` | `false` to review withdrawals before sending |
| `PAYOUT_DEFAULT_DAILY_LTC` | allowance for accounts without a plan limit |

`LTC_STUB_AUTOSTART` must stay unset (the fake node is opt-in only).

Check: `curl -s https://<api>.onrender.com/api/v1/status` must show
`database: configured`, `purchases: configured`, `deposits.addressIssuing:
enabled`, `deposits.watcher: enabled`, `miningEmissions.enabled: true`.

## 4. Static site (`ltcmineme`)

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`. These are
inlined at build time — redeploy after changing them. Never put the service-role
key in a `VITE_` variable.

## 5. Money-path test, once, on a throwaway account

1. **Add funds** → create address, send a small real amount, **Check now**,
   confirm it credits at depth.
2. **Plans** → buy with the credited balance; the contract appears as mining.
3. Wait one hour (or run `POST /api/admin/mining/run`) → **Mined today** and the
   balance increase by the rate shown on the plan card.
4. **Payouts** → withdraw a small amount inside the daily allowance to a wallet
   you control; the balance drops immediately and the row shows a txid.

## 6. What is deliberately not enabled

- USDT funding: no provider, so the screen says so.
- Automatic contract completion: ended contracts stop earning (prorated to
  `ends_at`) but stay `active` until an operator marks them completed.
- Refunds: a reversal is a new ledger transaction, never an edit.
