-- Supabase Vault에 project_url과 cron_secret을 저장한 뒤 실행하는 운영 예시입니다.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 11:55 KST = 02:55 UTC
select cron.schedule('ballpark-pre-open', '55 2 * * *', $$
  insert into public.market_sessions(market_date, status, opens_at, closes_at, settlement_status)
  values (
    (now() at time zone 'Asia/Seoul')::date,
    'PRE_OPEN',
    ((now() at time zone 'Asia/Seoul')::date + time '12:00') at time zone 'Asia/Seoul',
    ((now() at time zone 'Asia/Seoul')::date + time '22:00') at time zone 'Asia/Seoul',
    'PRE_OPEN'
  ) on conflict (market_date) do nothing;
$$);

select cron.schedule('ballpark-open', '0 3 * * *', $$
  update public.market_sessions set status='OPEN', updated_at=now()
  where market_date=(now() at time zone 'Asia/Seoul')::date and status='PRE_OPEN';
$$);

select cron.schedule('ballpark-close', '0 13 * * *', $$
  update public.market_sessions set status='CLOSED', updated_at=now()
  where market_date=(now() at time zone 'Asia/Seoul')::date and status='OPEN';
$$);

-- Edge Function 호출 작업은 Supabase Dashboard에서 Vault secret을 참조해 등록합니다.
-- 22:01 KST: sync-final-game-data
-- 22:07 KST: settle-market
