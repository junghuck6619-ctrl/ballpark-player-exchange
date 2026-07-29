create extension if not exists pgcrypto;

create type public.user_role as enum ('USER', 'ADMIN');
create type public.user_status as enum ('ACTIVE', 'SUSPENDED', 'WITHDRAWN');
create type public.order_side as enum ('BUY', 'SELL');
create type public.market_status as enum ('PRE_OPEN', 'OPEN', 'CLOSED', 'SETTLING', 'SETTLED', 'ERROR');
create type public.job_status as enum ('RUNNING', 'SUCCESS', 'PARTIAL_SUCCESS', 'FAILED');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text unique not null,
  point_balance bigint not null default 1000000 check (point_balance >= 0),
  role public.user_role not null default 'USER',
  status public.user_status not null default 'ACTIVE',
  terms_agreed_at timestamptz,
  privacy_agreed_at timestamptz,
  marketing_agreed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  team text not null,
  position text not null,
  comparison_group text not null,
  image_url text,
  opening_price bigint not null check (opening_price >= 100),
  current_price bigint not null check (current_price >= 100),
  previous_close_price bigint not null check (previous_close_price >= 100),
  previous_adjusted_score numeric not null default 0,
  current_adjusted_score numeric not null default 0,
  active boolean not null default true,
  data_source text not null default 'admin',
  environment text not null default 'production',
  is_test_data boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolios (
  user_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  quantity bigint not null default 0 check (quantity >= 0),
  average_buy_price bigint not null default 0 check (average_buy_price >= 0),
  realized_profit bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, player_id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  player_id uuid not null references public.players(id),
  transaction_type public.order_side not null,
  quantity bigint not null check (quantity > 0),
  execution_price bigint not null check (execution_price >= 100),
  gross_amount bigint not null check (gross_amount >= 0),
  fee bigint not null check (fee >= 0),
  net_amount bigint not null,
  realized_profit bigint not null default 0,
  created_at timestamptz not null default now()
);

create table public.order_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  idempotency_key text not null,
  transaction_id uuid references public.transactions(id),
  status text not null check (status in ('PROCESSING', 'COMPLETED', 'FAILED')),
  error_code text,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table public.market_sessions (
  id uuid primary key default gen_random_uuid(),
  market_date date unique not null,
  status public.market_status not null default 'PRE_OPEN',
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  settlement_status public.market_status not null default 'PRE_OPEN',
  settlement_started_at timestamptz,
  settlement_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_game_stats (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id),
  external_game_id text not null,
  game_date date not null,
  statistics jsonb not null default '{}'::jsonb,
  raw_score numeric not null default 0,
  official boolean not null default false,
  data_source text not null,
  updated_at timestamptz not null default now(),
  unique (player_id, external_game_id)
);

create table public.price_settlements (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id),
  settlement_date date not null,
  previous_price bigint not null,
  previous_adjusted_score numeric not null,
  current_adjusted_score numeric not null,
  score_delta numeric not null,
  amplification_factor numeric not null,
  amplified_score numeric not null,
  performance_change_rate numeric not null,
  event_adjustment_rate numeric not null default 0,
  final_change_rate numeric not null,
  new_price bigint not null,
  public boolean not null default true,
  created_at timestamptz not null default now(),
  unique (player_id, settlement_date)
);

create table public.player_price_history (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id),
  price bigint not null,
  change_amount bigint not null,
  change_rate numeric not null,
  recorded_at timestamptz not null default now()
);

create table public.system_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now()
);

insert into public.system_settings(key, value, description) values
('buy_fee_rate', '0.002', '매수 수수료율'),
('sell_fee_rate', '0.002', '매도 수수료율'),
('score_amplification_factor', '4.0', '가격 변화 증폭계수'),
('neutral_zone', '1.0', '가격 변화 중립구간'),
('max_increase_rate', '0.05', '일반 최대 상승률'),
('max_decrease_rate', '0.05', '일반 최대 하락률'),
('maximum_final_change_rate', '0.20', '이벤트 포함 최대 변동률'),
('minimum_player_price', '100', '최저 선수 가격')
on conflict (key) do nothing;

create table public.external_player_mappings (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_player_id text not null,
  internal_player_id uuid not null references public.players(id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, external_player_id)
);

create table public.data_sync_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  job_type text not null,
  target_date date,
  status public.job_status not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  records_received integer not null default 0,
  records_created integer not null default 0,
  records_updated integer not null default 0,
  error_message text,
  response_metadata jsonb
);

create table public.user_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null,
  document_version text not null,
  agreed_at timestamptz not null default now(),
  unique(user_id, document_type, document_version)
);

create table public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references public.profiles(id),
  action text not null,
  target_type text,
  target_id text,
  previous_value jsonb,
  new_value jsonb,
  reason text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, nickname, terms_agreed_at, privacy_agreed_at, marketing_agreed)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nickname', ''), '회원-' || left(new.id::text, 8)),
    case when coalesce((new.raw_user_meta_data->>'terms_agreed')::boolean, false) then now() end,
    case when coalesce((new.raw_user_meta_data->>'privacy_agreed')::boolean, false) then now() end,
    coalesce((new.raw_user_meta_data->>'marketing_agreed')::boolean, false)
  );
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'ADMIN' and status = 'ACTIVE')
$$;

create or replace function public.execute_order(
  p_player_id uuid,
  p_quantity bigint,
  p_idempotency_key text,
  p_side public.order_side
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user public.profiles%rowtype;
  v_player public.players%rowtype;
  v_portfolio public.portfolios%rowtype;
  v_existing public.order_requests%rowtype;
  v_transaction_id uuid;
  v_gross bigint;
  v_fee bigint;
  v_net bigint;
  v_realized bigint := 0;
  v_fee_rate numeric;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_quantity <= 0 or p_quantity > 100000 then raise exception 'INVALID_QUANTITY'; end if;
  if length(p_idempotency_key) < 8 or length(p_idempotency_key) > 128 then raise exception 'INVALID_IDEMPOTENCY_KEY'; end if;

  select * into v_existing from public.order_requests
  where user_id = auth.uid() and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('orderRequestId', v_existing.id, 'transactionId', v_existing.transaction_id, 'status', v_existing.status, 'duplicate', true);
  end if;

  insert into public.order_requests(user_id, idempotency_key, status)
  values(auth.uid(), p_idempotency_key, 'PROCESSING');

  if not exists (
    select 1 from public.market_sessions
    where market_date = (now() at time zone 'Asia/Seoul')::date
      and status = 'OPEN'
      and now() between opens_at and closes_at
  ) then raise exception 'MARKET_CLOSED'; end if;

  select * into v_user from public.profiles where id = auth.uid() for update;
  if not found or v_user.status <> 'ACTIVE' then raise exception 'USER_NOT_ACTIVE'; end if;
  select * into v_player from public.players where id = p_player_id and active for share;
  if not found then raise exception 'PLAYER_NOT_ACTIVE'; end if;

  v_gross := v_player.current_price * p_quantity;
  select (value #>> '{}')::numeric into v_fee_rate from public.system_settings
  where key = case when p_side = 'BUY' then 'buy_fee_rate' else 'sell_fee_rate' end;
  v_fee := greatest(1, round(v_gross * coalesce(v_fee_rate, 0.002)));

  if p_side = 'BUY' then
    v_net := v_gross + v_fee;
    if v_user.point_balance < v_net then raise exception 'INSUFFICIENT_POINTS'; end if;
    update public.profiles set point_balance = point_balance - v_net, updated_at = now() where id = auth.uid();
    insert into public.portfolios(user_id, player_id, quantity, average_buy_price)
    values(auth.uid(), p_player_id, p_quantity, round(v_net::numeric / p_quantity))
    on conflict(user_id, player_id) do update set
      average_buy_price = round(((public.portfolios.average_buy_price * public.portfolios.quantity) + v_net)::numeric / (public.portfolios.quantity + p_quantity)),
      quantity = public.portfolios.quantity + p_quantity,
      updated_at = now();
  else
    select * into v_portfolio from public.portfolios where user_id = auth.uid() and player_id = p_player_id for update;
    if not found or v_portfolio.quantity < p_quantity then raise exception 'INSUFFICIENT_HOLDINGS'; end if;
    v_net := v_gross - v_fee;
    v_realized := (v_player.current_price - v_portfolio.average_buy_price) * p_quantity - v_fee;
    update public.portfolios set quantity = quantity - p_quantity, realized_profit = realized_profit + v_realized, updated_at = now()
    where user_id = auth.uid() and player_id = p_player_id;
    update public.profiles set point_balance = point_balance + v_net, updated_at = now() where id = auth.uid();
  end if;

  insert into public.transactions(user_id, player_id, transaction_type, quantity, execution_price, gross_amount, fee, net_amount, realized_profit)
  values(auth.uid(), p_player_id, p_side, p_quantity, v_player.current_price, v_gross, v_fee, v_net, v_realized)
  returning id into v_transaction_id;
  update public.order_requests set transaction_id = v_transaction_id, status = 'COMPLETED'
  where user_id = auth.uid() and idempotency_key = p_idempotency_key;
  return jsonb_build_object('transactionId', v_transaction_id, 'status', 'COMPLETED', 'duplicate', false, 'executionPrice', v_player.current_price, 'quantity', p_quantity, 'fee', v_fee, 'netAmount', v_net);
end $$;

create or replace function public.execute_buy_order(player_id uuid, quantity bigint, idempotency_key text)
returns jsonb language sql security definer set search_path = public as $$
  select public.execute_order(player_id, quantity, idempotency_key, 'BUY')
$$;
create or replace function public.execute_sell_order(player_id uuid, quantity bigint, idempotency_key text)
returns jsonb language sql security definer set search_path = public as $$
  select public.execute_order(player_id, quantity, idempotency_key, 'SELL')
$$;

create or replace function public.settle_market(p_settlement_date date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_session public.market_sessions%rowtype;
  v_player public.players%rowtype;
  v_delta numeric;
  v_amplification numeric;
  v_neutral numeric;
  v_max_up numeric;
  v_max_down numeric;
  v_max_final numeric;
  v_min_price bigint;
  v_amplified numeric;
  v_rate numeric;
  v_new_price bigint;
  v_count integer := 0;
begin
  select * into v_session from public.market_sessions
  where market_date = p_settlement_date for update;
  if not found then raise exception 'MARKET_SESSION_NOT_FOUND'; end if;
  if v_session.settlement_status = 'SETTLED' then
    return jsonb_build_object('status', 'SETTLED', 'duplicate', true, 'settledPlayers', 0);
  end if;
  if not exists (
    select 1 from public.data_sync_runs
    where target_date = p_settlement_date and job_type = 'sync-final-game-data' and status in ('SUCCESS', 'PARTIAL_SUCCESS')
  ) then
    update public.market_sessions set status = 'ERROR', settlement_status = 'ERROR', updated_at = now()
    where id = v_session.id;
    raise exception 'FINAL_DATA_NOT_READY';
  end if;

  update public.market_sessions set status = 'SETTLING', settlement_status = 'SETTLING', settlement_started_at = now(), updated_at = now()
  where id = v_session.id;
  select (value #>> '{}')::numeric into v_amplification from public.system_settings where key = 'score_amplification_factor';
  select (value #>> '{}')::numeric into v_neutral from public.system_settings where key = 'neutral_zone';
  select (value #>> '{}')::numeric into v_max_up from public.system_settings where key = 'max_increase_rate';
  select (value #>> '{}')::numeric into v_max_down from public.system_settings where key = 'max_decrease_rate';
  select (value #>> '{}')::numeric into v_max_final from public.system_settings where key = 'maximum_final_change_rate';
  select (value #>> '{}')::bigint into v_min_price from public.system_settings where key = 'minimum_player_price';

  for v_player in select * from public.players where active order by id for update loop
    v_delta := v_player.current_adjusted_score - v_player.previous_adjusted_score;
    v_amplified := case when abs(v_delta) <= coalesce(v_neutral, 1) then 0
      else greatest(-100, least(100, v_delta * coalesce(v_amplification, 4))) end;
    v_rate := case when v_amplified >= 0 then (v_amplified / 100) * coalesce(v_max_up, 0.05)
      else -((abs(v_amplified) / 100) * coalesce(v_max_down, 0.05)) end;
    v_rate := greatest(-coalesce(v_max_final, 0.20), least(coalesce(v_max_final, 0.20), v_rate));
    v_new_price := greatest(coalesce(v_min_price, 100), round(v_player.current_price * (1 + v_rate)));

    insert into public.price_settlements(
      player_id, settlement_date, previous_price, previous_adjusted_score,
      current_adjusted_score, score_delta, amplification_factor, amplified_score,
      performance_change_rate, final_change_rate, new_price
    ) values (
      v_player.id, p_settlement_date, v_player.current_price, v_player.previous_adjusted_score,
      v_player.current_adjusted_score, v_delta, coalesce(v_amplification, 4), v_amplified,
      v_rate, v_rate, v_new_price
    );
    insert into public.player_price_history(player_id, price, change_amount, change_rate)
    values(v_player.id, v_new_price, v_new_price - v_player.current_price, v_rate);
    update public.players set previous_close_price = current_price, current_price = v_new_price,
      previous_adjusted_score = current_adjusted_score, updated_at = now()
    where id = v_player.id;
    v_count := v_count + 1;
  end loop;

  update public.market_sessions set status = 'SETTLED', settlement_status = 'SETTLED',
    settlement_completed_at = now(), updated_at = now() where id = v_session.id;
  return jsonb_build_object('status', 'SETTLED', 'duplicate', false, 'settledPlayers', v_count);
exception when unique_violation then
  return jsonb_build_object('status', 'SETTLED', 'duplicate', true, 'settledPlayers', 0);
end $$;

alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.portfolios enable row level security;
alter table public.transactions enable row level security;
alter table public.order_requests enable row level security;
alter table public.market_sessions enable row level security;
alter table public.player_game_stats enable row level security;
alter table public.price_settlements enable row level security;
alter table public.player_price_history enable row level security;
alter table public.system_settings enable row level security;
alter table public.external_player_mappings enable row level security;
alter table public.data_sync_runs enable row level security;
alter table public.user_consents enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "profile self read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profile safe update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "players public read" on public.players for select using (not is_test_data or public.is_admin());
create policy "players admin write" on public.players for all using (public.is_admin()) with check (public.is_admin());
create policy "portfolio self read" on public.portfolios for select using (user_id = auth.uid() or public.is_admin());
create policy "transaction self read" on public.transactions for select using (user_id = auth.uid() or public.is_admin());
create policy "order request self read" on public.order_requests for select using (user_id = auth.uid() or public.is_admin());
create policy "market session read" on public.market_sessions for select using (true);
create policy "game stats read" on public.player_game_stats for select using (true);
create policy "public settlements read" on public.price_settlements for select using (public or public.is_admin());
create policy "price history read" on public.player_price_history for select using (true);
create policy "settings read" on public.system_settings for select using (true);
create policy "consent self read" on public.user_consents for select using (user_id = auth.uid() or public.is_admin());
create policy "consent self insert" on public.user_consents for insert with check (user_id = auth.uid());
create policy "admin mappings" on public.external_player_mappings for all using (public.is_admin()) with check (public.is_admin());
create policy "admin sync runs" on public.data_sync_runs for all using (public.is_admin()) with check (public.is_admin());
create policy "admin audit read" on public.admin_audit_logs for select using (public.is_admin());

revoke update on public.profiles from authenticated;
grant update (nickname, marketing_agreed, updated_at) on public.profiles to authenticated;
revoke all on function public.execute_order(uuid, bigint, text, public.order_side) from public;
revoke all on function public.settle_market(date) from public;
grant execute on function public.execute_buy_order(uuid, bigint, text) to authenticated;
grant execute on function public.execute_sell_order(uuid, bigint, text) to authenticated;
