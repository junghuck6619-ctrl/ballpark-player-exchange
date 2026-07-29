export type GameData = {
  externalId: string;
  scheduledStart: string;
  homeTeam: string;
  awayTeam: string;
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "CANCELLED" | "NO_GAME";
};

export type PlayerGameStatData = {
  externalPlayerId: string;
  externalGameId: string;
  gameDate: string;
  statistics: Record<string, number | string | boolean | null>;
  official: boolean;
};

export type PlayerSeasonStatData = {
  externalPlayerId: string;
  season: number;
  statistics: Record<string, number | string | boolean | null>;
};

export type TeamSeasonStatData = {
  externalTeamId: string;
  season: number;
  statistics: Record<string, number | string | boolean | null>;
};

export interface BaseballDataProvider {
  readonly name: string;
  fetchGames(date: string): Promise<GameData[]>;
  fetchLiveGames(date: string): Promise<GameData[]>;
  fetchPlayerGameStats(date: string): Promise<PlayerGameStatData[]>;
  fetchSeasonPlayerStats(season: number): Promise<PlayerSeasonStatData[]>;
  fetchTeamSeasonStats(season: number): Promise<TeamSeasonStatData[]>;
}
