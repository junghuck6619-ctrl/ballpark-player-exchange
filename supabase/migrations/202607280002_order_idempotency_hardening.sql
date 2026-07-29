-- A duplicate browser retry must return the first order result rather than fail the
-- transaction on the order_requests unique constraint.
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
  v_order_request_id uuid;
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

  insert into public.order_requests(user_id, idempotency_key, status)
  values(auth.uid(), p_idempotency_key, 'PROCESSING')
  on conflict (user_id, idempotency_key) do nothing
  returning id into v_order_request_id;

  if v_order_request_id is null then
    select * into v_existing from public.order_requests
    where user_id = auth.uid() and idempotency_key = p_idempotency_key;
    return jsonb_build_object(
      'orderRequestId', v_existing.id,
      'transactionId', v_existing.transaction_id,
      'status', v_existing.status,
      'duplicate', true
    );
  end if;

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
  where id = v_order_request_id;
  return jsonb_build_object('transactionId', v_transaction_id, 'status', 'COMPLETED', 'duplicate', false, 'executionPrice', v_player.current_price, 'quantity', p_quantity, 'fee', v_fee, 'netAmount', v_net);
exception when others then
  -- Any exception rolls back the placeholder row with the surrounding transaction;
  -- retries are therefore safe and can use a new idempotency key after correction.
  raise;
end $$;
