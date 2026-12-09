-- Keep the payer email captured at order creation when the webhook does not send one.
create or replace function public.finalize_payment(p_payment uuid, p_capture_id text, p_amount numeric, p_currency text, p_payer text, p_raw jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay record; t record;
begin
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'Payment not found'; end if;
  if pay.status = 'completed' then return jsonb_build_object('status', 'completed', 'duplicate', true); end if;
  if p_amount <> pay.amount or upper(p_currency) <> upper(pay.currency) then
    update public.payments set status = 'failed', failure_reason = 'Amount or currency mismatch', raw = p_raw where id = pay.id;
    return jsonb_build_object('status', 'failed', 'reason', 'amount_mismatch');
  end if;
  update public.payments set status = 'completed', provider_capture_id = p_capture_id, payer_email = coalesce(p_payer, payer_email), raw = p_raw, failure_reason = null where id = pay.id;
  insert into public.enrollments (user_id, training_id, source, payment_id)
  values (pay.user_id, pay.training_id, pay.provider, pay.id)
  on conflict (user_id, training_id) do update set status = 'active', payment_id = excluded.payment_id, source = excluded.source
    where public.enrollments.status = 'revoked';
  select * into t from public.trainings where id = pay.training_id;
  perform public._notify(pay.user_id, 'Payment received: ' || t.title,
    'Your payment of ' || pay.amount || ' ' || pay.currency || ' was verified. Your training is now unlocked.', '/portal/learn/' || t.slug);
  return jsonb_build_object('status', 'completed', 'duplicate', false);
end; $$;
revoke execute on function public.finalize_payment(uuid, text, numeric, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_payment(uuid, text, numeric, text, text, jsonb) to service_role;
