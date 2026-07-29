import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

function marketDateInSeoul() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,status")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || profile.role !== "ADMIN" || profile.status !== "ACTIVE") {
    return NextResponse.json({ error: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const marketDate = marketDateInSeoul();
  const [{ data: session }, { data: syncRuns }, { count: playerCount }, { count: transactionCount }, { data: auditLogs }] = await Promise.all([
    supabase.from("market_sessions").select("status,settlement_status,opens_at,closes_at,settlement_completed_at").eq("market_date", marketDate).maybeSingle(),
    supabase.from("data_sync_runs").select("job_type,status,completed_at,error_message,records_received").eq("target_date", marketDate).order("started_at", { ascending: false }).limit(8),
    supabase.from("players").select("id", { count: "exact", head: true }).eq("active", true).eq("is_test_data", false),
    supabase.from("transactions").select("id", { count: "exact", head: true }).gte("created_at", `${marketDate}T00:00:00+09:00`).lt("created_at", `${marketDate}T23:59:59.999+09:00`),
    supabase.from("admin_audit_logs").select("action,target_type,target_id,created_at").order("created_at", { ascending: false }).limit(8),
  ]);

  return NextResponse.json({
    marketDate,
    session: session ?? null,
    syncRuns: syncRuns ?? [],
    activePlayerCount: playerCount ?? 0,
    transactionCount: transactionCount ?? 0,
    auditLogs: auditLogs ?? [],
  });
}

export async function POST(request: NextRequest) {
  let body: { action?: "SETTLE" | "OPEN" | "CLOSE"; marketDate?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 });
  }
  if (!body.action) return NextResponse.json({ error: "INVALID_ACTION" }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 });
  const marketDate = body.marketDate ?? marketDateInSeoul();

  if (body.action === "SETTLE") {
    const { data, error } = await supabase.rpc("admin_settle_market", { p_settlement_date: marketDate });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  }

  const status = body.action === "OPEN" ? "OPEN" : "CLOSED";
  const { data, error } = await supabase.rpc("admin_set_market_status", {
    p_market_date: marketDate,
    p_status: status,
    p_opens_at: null,
    p_closes_at: null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}
