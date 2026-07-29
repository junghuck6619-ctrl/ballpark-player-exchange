import { NextResponse } from "next/server";
import { createBaseballDataProvider } from "../../../lib/baseball/providers";

const dateKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date).replaceAll("-", "");

/**
 * This API intentionally reads only through BaseballDataProvider. The old MVP
 * reached into the KBO website directly; that must not be a production data
 * source without an explicit data-use agreement.
 */
export async function GET() {
  const now = new Date();
  const dates = [-3, -2, -1, 0, 1, 2, 3].map((offset) =>
    dateKey(new Date(now.getTime() + offset * 86_400_000)),
  );
  try {
    const provider = createBaseballDataProvider();
    const games = (await Promise.all(dates.map((date) => provider.fetchGames(date)))).flat().map((game) => ({
      id: game.externalId,
      date: dateKey(new Date(game.scheduledStart)),
      time: new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(game.scheduledStart)),
      stadium: "",
      away: game.awayTeam,
      home: game.homeTeam,
      awayScore: 0,
      homeScore: 0,
      state: game.status === "COMPLETED" ? "3" : game.status === "LIVE" ? "2" : "1",
      inning: 0,
      cancel: game.status === "CANCELLED" || game.status === "NO_GAME" ? "경기 취소" : "정상경기",
    }));
    return NextResponse.json(
      { updatedAt: new Date().toISOString(), dates, games, provider: provider.name },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } },
    );
  } catch {
    return NextResponse.json(
      { updatedAt: new Date().toISOString(), dates, games: [], error: "schedule_unavailable" },
      { status: 200 },
    );
  }
}
