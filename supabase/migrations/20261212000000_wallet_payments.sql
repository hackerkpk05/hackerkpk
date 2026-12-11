-- JazzCash / Easypaisa manual-transfer payments, verified by an admin.
alter table public.payments
  add column if not exists txn_ref text,
  add column if not exists sender_phone text,
  add column if not exists proof_path text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_note text;

-- A wallet transaction id can back only one live payment.
create unique index if not exists payments_wallet_txn_uniq
  on public.payments (provider, lower(txn_ref))
  where txn_ref is not null and status in ('pending', 'completed');

create or replace function public.submit_wallet_payment(p_training uuid, p_provider text, p_txn text, p_sender text, p_proof text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t record; pid uuid; txn text := upper(btrim(coalesce(p_txn, ''))); snd text := regexp_replace(coalesce(p_sender, ''), '[^0-9+]', '', 'g'); a record;
begin
  if uid is null then raise exception 'Please log in first'; end if;
  if p_provider not in ('jazzcash', 'easypaisa') then raise exception 'Unknown payment method'; end if;
  if txn !~ '^[A-Z0-9]{6,30}$' then raise exception 'Enter the transaction ID exactly as shown in your payment message (letters and numbers only)'; end if;
  if snd !~ '^\+?[0-9]{10,15}$' then raise exception 'Enter the mobile number you paid from'; end if;
  if p_proof is not null and p_proof !~ ('^' || uid::text || '/') then raise exception 'Invalid proof file'; end if;
  select * into t from public.trainings where id = p_training and published;
  if not found then raise exception 'Training not found'; end if;
  if exists (select 1 from public.enrollments where user_id = uid and training_id = p_training and status <> 'revoked') then raise exception 'You are already enrolled in this training'; end if;
  if exists (select 1 from public.payments where user_id = uid and training_id = p_training and status = 'pending' and provider in ('jazzcash', 'easypaisa')) then raise exception 'You already have a payment waiting for review for this training'; end if;
  if (select count(*) from public.payments where user_id = uid and provider in ('jazzcash', 'easypaisa') and created_at > now() - interval '1 day') >= 5 then raise exception 'Too many attempts today. Please contact us.'; end if;
  begin
    insert into public.payments (user_id, training_id, provider, status, amount_pkr, amount, currency, txn_ref, sender_phone, proof_path)
    values (uid, p_training, p_provider, 'pending', t.price_pkr, t.price_pkr, 'PKR', txn, snd, p_proof) returning id into pid;
  exception when unique_violation then
    raise exception 'This transaction ID has already been submitted. If it is yours, please contact us.';
  end;
  for a in select user_id from public.user_roles where role = 'admin' loop
    perform public._notify(a.user_id, 'Payment to verify: ' || t.title, p_provider || ' · PKR ' || t.price_pkr || ' · TID ' || txn, '/admin/payments');
  end loop;
  perform public._notify(uid, 'Payment received for review', 'We got your ' || p_provider || ' payment details for ' || t.title || '. We will verify it and unlock your training soon.', '/portal/payments');
  return pid;
end $$;

create or replace function public.admin_review_wallet_payment(p_payment uuid, p_approve boolean, p_note text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay record; t record; res jsonb;
begin
  perform public._require_admin();
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.provider not in ('jazzcash', 'easypaisa') then raise exception 'Not a wallet payment'; end if;
  if pay.status <> 'pending' then raise exception 'This payment is already %', pay.status; end if;
  if p_approve then
    res := public.finalize_payment(pay.id, pay.provider || ':' || pay.txn_ref, pay.amount, pay.currency, null, jsonb_build_object('verified_by_admin', auth.uid(), 'txn', pay.txn_ref, 'sender', pay.sender_phone));
    update public.payments set reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(btrim(p_note), '') where id = pay.id;
    perform public._audit('wallet_payment_approved', 'payments', pay.id::text, jsonb_build_object('txn', pay.txn_ref));
  else
    if coalesce(btrim(p_note), '') = '' then raise exception 'Write a reason so the student knows what to do'; end if;
    update public.payments set status = 'failed', failure_reason = btrim(p_note), reviewed_by = auth.uid(), reviewed_at = now(), review_note = btrim(p_note) where id = pay.id;
    select * into t from public.trainings where id = pay.training_id;
    perform public._notify(pay.user_id, 'Payment could not be verified', 'Your ' || pay.provider || ' payment for ' || t.title || ' was not accepted: ' || btrim(p_note), '/trainings/' || t.slug);
    perform public._audit('wallet_payment_rejected', 'payments', pay.id::text, jsonb_build_object('txn', pay.txn_ref, 'note', p_note));
    res := jsonb_build_object('status', 'failed');
  end if;
  return res;
end $$;

revoke execute on function public.submit_wallet_payment(uuid, text, text, text, text) from public, anon;
revoke execute on function public.admin_review_wallet_payment(uuid, boolean, text) from public, anon;
grant execute on function public.submit_wallet_payment(uuid, text, text, text, text) to authenticated;
grant execute on function public.admin_review_wallet_payment(uuid, boolean, text) to authenticated;

-- Where students send money. Editable by admins in Website settings.
insert into public.website_settings (key, value, is_public) values
  ('wallets', '{"jazzcash":{"enabled":true,"number":"03295848605","name":"S Mohsin Ali"},"easypaisa":{"enabled":true,"number":"03295848605","name":"S Mohsin Ali"}}'::jsonb, true)
on conflict (key) do nothing;
