import type {
  BaseballDataProvider,
  GameData,
  PlayerGameStatData,
  PlayerSeasonStatData,
  TeamSeasonStatData,
} from "./types";

const empty = async <T>(): Promise<T[]> => [];

export class MockBaseballDataProvider implements BaseballDataProvider {
  readonly name = "mock";
  fetchGames = (_date: string) => empty<GameData>();
  fetchLiveGames = (_date: string) => empty<GameData>();
  fetchPlayerGameStats = (_date: string) => empty<PlayerGameStatData>();
  fetchSeasonPlayerStats = (_season: number) => empty<PlayerSeasonStatData>();
  fetchTeamSeasonStats = (_season: number) => empty<TeamSeasonStatData>();
}

export class CsvBaseballDataProvider extends MockBaseballDataProvider {
  readonly name = "csv";
}

export class AdminInputDataProvider extends MockBaseballDataProvider {
  readonly name = "admin";
}

export class LicensedKboDataProvider extends MockBaseballDataProvider {
  readonly name = "licensed";
  constructor() {
    super();
    if (!process.env.BASEBALL_DATA_API_URL || !process.env.BASEBALL_DATA_API_KEY) {
      throw new Error("허가된 야구 데이터 API 설정이 필요합니다.");
    }
  }
}

export function createBaseballDataProvider(): BaseballDataProvider {
  switch (process.env.BASEBALL_DATA_PROVIDER ?? "mock") {
    case "csv":
      return new CsvBaseballDataProvider();
    case "admin":
      return new AdminInputDataProvider();
    case "licensed":
      return new LicensedKboDataProvider();
    default:
      return new MockBaseballDataProvider();
  }
}
