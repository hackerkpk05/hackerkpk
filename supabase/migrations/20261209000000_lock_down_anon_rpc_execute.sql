-- Only these RPCs are meant for signed-out visitors.
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.proname in ('training_outline','verify_certificate','submit_contact') then
      execute format('grant execute on function %s to anon, authenticated', r.sig);
    end if;
  end loop;
end $$;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
-- RLS policies call these helpers for every role; they return false for signed-out users.
grant execute on function public.is_admin() to anon;
grant execute on function public.is_enrolled(uuid) to anon;
