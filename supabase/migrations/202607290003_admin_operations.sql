-- Final-service admin operations. All mutating functions verify the server-managed
-- profiles.role value; no client-controlled metadata is trusted for authorization.

create or replace function public.admin_settle_market(p_settlement_date date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  insert into public.admin_audit_logs(admin_user_id, action, target_type, target_id, reason)
  values (auth.uid(), 'SETTLEMENT_REQUESTED', 'market_session', p_settlement_date::text, 'Manual settlement request');

  return public.settle_market(p_settlement_date);
end;
$$;

create or replace function public.admin_set_market_status(
  p_market_date date,
  p_status public.market_status,
  p_opens_at timestamptz default null,
  p_closes_at timestamptz default null
)
returns public.market_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.market_sessions%rowtype;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  insert into public.market_sessions(market_date, status, settlement_status, opens_at, closes_at)
  values (
    p_market_date,
    p_status,
    case when p_status = 'SETTLED' then 'SETTLED' else 'PRE_OPEN' end,
    coalesce(p_opens_at, (p_market_date::timestamp + interval '12 hours') at time zone 'Asia/Seoul'),
    coalesce(p_closes_at, (p_market_date::timestamp + interval '22 hours') at time zone 'Asia/Seoul')
  )
  on conflict (market_date) do update set
    status = excluded.status,
    opens_at = coalesce(p_opens_at, public.market_sessions.opens_at),
    closes_at = coalesce(p_closes_at, public.market_sessions.closes_at),
    updated_at = now()
  returning * into v_session;

  insert into public.admin_audit_logs(admin_user_id, action, target_type, target_id, new_value)
  values (auth.uid(), 'MARKET_STATUS_CHANGED', 'market_session', p_market_date::text, jsonb_build_object('status', p_status));

  return v_session;
end;
$$;

create or replace function public.admin_update_setting(p_key text, p_value jsonb)
returns public.system_settings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_setting public.system_settings%rowtype;
begin
  if not public.is_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  update public.system_settings
  set value = p_value, updated_at = now()
  where key = p_key
  returning * into v_setting;

  if not found then
    raise exception 'SETTING_NOT_FOUND';
  end if;

  insert into public.admin_audit_logs(admin_user_id, action, target_type, target_id, new_value)
  values (auth.uid(), 'SETTING_UPDATED', 'system_setting', p_key, p_value);

  return v_setting;
end;
$$;

revoke all on function public.admin_settle_market(date) from public;
revoke all on function public.admin_set_market_status(date, public.market_status, timestamptz, timestamptz) from public;
revoke all on function public.admin_update_setting(text, jsonb) from public;
grant execute on function public.admin_settle_market(date) to authenticated;
grant execute on function public.admin_set_market_status(date, public.market_status, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_update_setting(text, jsonb) to authenticated;
