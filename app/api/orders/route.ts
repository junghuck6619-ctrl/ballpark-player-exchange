import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

type OrderBody = {
  playerId?: string;
  quantity?: number;
  idempotencyKey?: string;
  side?: "BUY" | "SELL";
};

export async function POST(request: NextRequest) {
  let body: OrderBody;
  try {
    body = (await request.json()) as OrderBody;
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }

  if (
    !body.playerId ||
    !Number.isSafeInteger(body.quantity) ||
    (body.quantity ?? 0) <= 0 ||
    !body.idempotencyKey ||
    !["BUY", "SELL"].includes(body.side ?? "")
  ) {
    return NextResponse.json({ error: "INVALID_ORDER" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  const rpc = body.side === "BUY" ? "execute_buy_order" : "execute_sell_order";
  const { data, error } = await supabase.rpc(rpc, {
    player_id: body.playerId,
    quantity: body.quantity,
    idempotency_key: body.idempotencyKey,
  });
  if (error) {
    const code = error.message.match(/[A-Z_]{4,}/)?.[0] ?? "ORDER_FAILED";
    const status = code === "MARKET_CLOSED" ? 409 : code === "AUTH_REQUIRED" ? 401 : 400;
    return NextResponse.json({ error: code }, { status });
  }
  return NextResponse.json(data);
}
