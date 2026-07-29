import rosterData from "../app/data/kbo-roster.json" with { type: "json" };

const quote = (value) => `'${String(value ?? "").replaceAll("'", "''")}'`;
const groupFor = (player) => {
  if (player.comparisonGroup) return player.comparisonGroup;
  if (player.pos === "포수") return "CATCHER";
  if (player.pos === "외야수") return "OUTFIELDER";
  if (player.pos === "투수") return player.pitcherRole === "마무리" ? "CLOSER" : player.pitcherRole === "불펜" ? "RELIEVER" : "STARTER";
  return "INFIELDER";
};

const rows = rosterData.clubs.flatMap((club, teamIndex) => club.players.map((player, playerIndex) => {
  const star = Math.max(1, 10 - (playerIndex % 10));
  const threeYearScore = 24 + star * 6 - (teamIndex % 4) * 2;
  const teamScore = 35 - teamIndex * 7;
  const openingScore = threeYearScore * 0.8 + teamScore * 0.2;
  const openingPrice = Math.max(1000, Math.min(50000, Math.round(10000 * (1 + openingScore / 100))));
  return {
    externalId: player.playerId ?? `${club.team}-${player.name}-${playerIndex}`,
    name: player.name,
    team: club.team,
    position: player.pos,
    comparisonGroup: groupFor(player),
    imageUrl: player.imageUrl ?? null,
    price: openingPrice,
    score: Number(player.seasonRelativeScore ?? 0),
  };
}));

const values = rows.map((row) => `(${[
  quote(row.externalId), quote(row.name), quote(row.team), quote(row.position), quote(row.comparisonGroup),
  row.imageUrl ? quote(row.imageUrl) : "null", row.price, row.score,
].join(", ")})`).join(",\n");

console.log(`-- Generated from the existing MVP roster for the FRIENDS-ONLY STAGING market.
-- This does not use an unlicensed live data feed and must not be copied to production.
with input(external_id, name, team, position, comparison_group, image_url, price, adjusted_score) as (
  values
${values}
), inserted as (
  insert into public.players(
    name, team, position, comparison_group, image_url, opening_price, current_price,
    previous_close_price, previous_adjusted_score, current_adjusted_score,
    active, data_source, environment, is_test_data
  )
  select i.name, i.team, i.position, i.comparison_group, i.image_url, i.price, i.price,
    i.price, i.adjusted_score, i.adjusted_score, true, 'mvp-staging-seed', 'staging', false
  from input i
  where not exists (
    select 1 from public.external_player_mappings m
    where m.provider = 'mvp-staging-seed' and m.external_player_id = i.external_id
  )
  returning id, name, team, position
)
insert into public.external_player_mappings(provider, external_player_id, internal_player_id, active)
select 'mvp-staging-seed', i.external_id, p.id, true
from input i
join public.players p on p.name = i.name and p.team = i.team and p.position = i.position
  and p.environment = 'staging' and p.data_source = 'mvp-staging-seed'
on conflict (provider, external_player_id) do update
set internal_player_id = excluded.internal_player_id, active = true, updated_at = now();`);
