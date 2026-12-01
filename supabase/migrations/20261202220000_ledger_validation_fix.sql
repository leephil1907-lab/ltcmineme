-- Correct validation and pgcrypto schema reference in the ledger posting function.
create or replace function public.post_ledger_transaction(
 p_idempotency_key text,p_event_type text,p_asset text,p_entries jsonb,p_metadata jsonb default '{}'::jsonb
) returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_transaction_id uuid; v_inserted integer; v_count integer; v_debits numeric(30,12); v_credits numeric(30,12); v_account_count integer; v_fingerprint text;
begin
 if p_idempotency_key is null or length(trim(p_idempotency_key))<8 then raise exception 'A valid idempotency key is required.'; end if;
 if p_event_type is null or p_event_type not in ('deposit','payout','mining_reward','contract_purchase','fee','adjustment','reversal') then raise exception 'Unsupported ledger event type.'; end if;
 if p_asset is null or length(trim(p_asset))=0 then raise exception 'Asset is required.'; end if;
 if p_entries is null or jsonb_typeof(p_entries)<>'array' or jsonb_array_length(p_entries)<2 then raise exception 'At least two ledger entries are required.'; end if;
 select count(*),coalesce(sum((e->>'amount')::numeric) filter(where e->>'direction'='debit'),0),coalesce(sum((e->>'amount')::numeric) filter(where e->>'direction'='credit'),0) into v_count,v_debits,v_credits from jsonb_array_elements(p_entries) e;
 if exists(select 1 from jsonb_array_elements(p_entries) e where coalesce(e->>'direction','') not in ('debit','credit') or coalesce(e->>'account_id','')='' or coalesce(e->>'amount','') !~ '^[0-9]+(\\.[0-9]{1,12})?$' or (e->>'amount')::numeric<=0) then raise exception 'Ledger entries contain invalid account, direction or amount values.'; end if;
 if v_debits<>v_credits then raise exception 'Ledger transaction is not balanced.'; end if;
 select count(*) into v_account_count from jsonb_array_elements(p_entries) e join public.ledger_accounts a on a.id=(e->>'account_id')::uuid where a.asset=p_asset;
 if v_account_count<>v_count then raise exception 'Every ledger account must exist and use the transaction asset.'; end if;
 v_fingerprint:=encode(extensions.digest(jsonb_build_object('event_type',p_event_type,'asset',p_asset,'entries',p_entries,'metadata',coalesce(p_metadata,'{}'::jsonb))::text,'sha256'),'hex');
 insert into public.ledger_transactions(idempotency_key,event_type,asset,metadata,request_fingerprint) values(p_idempotency_key,p_event_type,p_asset,coalesce(p_metadata,'{}'::jsonb),v_fingerprint) on conflict(idempotency_key) do nothing;
 get diagnostics v_inserted=row_count; select id into v_transaction_id from public.ledger_transactions where idempotency_key=p_idempotency_key;
 if v_inserted=0 then if not exists(select 1 from public.ledger_transactions where id=v_transaction_id and event_type=p_event_type and asset=p_asset and request_fingerprint=v_fingerprint) then raise exception 'Idempotency key was already used for a different transaction payload.'; end if; return v_transaction_id; end if;
 insert into public.ledger_entries(transaction_ref,ledger_transaction_id,account_id,user_id,direction,amount,asset,event_type,status,metadata,posted_at)
 select v_transaction_id,v_transaction_id,(e->>'account_id')::uuid,nullif(e->>'user_id','')::uuid,e->>'direction',(e->>'amount')::numeric,p_asset,p_event_type,'posted',coalesce(e->'metadata','{}'::jsonb),now() from jsonb_array_elements(p_entries) e;
 return v_transaction_id;
end $$;
revoke all on function public.post_ledger_transaction(text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.post_ledger_transaction(text,text,text,jsonb,jsonb) to service_role;
