import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { assertCronSecret } from "../_shared/auth.ts";

Deno.serve(async (request) => {
  try {
    assertCronSecret(request);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const targetDate = new URL(request.url).searchParams.get("date") ??
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
    const { data: run, error } = await supabase
      .from("data_sync_runs")
      .insert({ provider: Deno.env.get("BASEBALL_DATA_PROVIDER") ?? "mock", job_type: "sync-final-game-data", target_date: targetDate, status: "RUNNING" })
      .select("id")
      .single();
    if (error) throw error;

    // A missing provider must never be treated as a successful import. If it were,
    // the settlement engine could publish prices from stale or incomplete records.
    const provider = Deno.env.get("BASEBALL_DATA_PROVIDER") ?? "mock";
    const allowMockSettlement = Deno.env.get("ALLOW_MOCK_SETTLEMENT") === "true";
    if (provider === "mock" && !allowMockSettlement) {
      await supabase.from("data_sync_runs").update({
        status: "FAILED",
        completed_at: new Date().toISOString(),
        error_message: "A licensed, CSV, or administrator data provider is required before production settlement.",
        response_metadata: { providerReady: false, targetDate },
      }).eq("id", run.id);
      return Response.json({ ok: false, targetDate, error: "DATA_PROVIDER_NOT_READY" }, { status: 409 });
    }

    // CSV, administrator-input, and licensed providers are connected here in the next
    // implementation step. This guard intentionally stops settlement until the provider
    // returns and upserts verified final records.
    await supabase.from("data_sync_runs").update({
      status: "FAILED",
      completed_at: new Date().toISOString(),
      error_message: `Final-game import is not implemented for provider: ${provider}`,
      response_metadata: { providerReady: false, targetDate },
    }).eq("id", run.id);
    return Response.json({ ok: false, targetDate, error: "PROVIDER_IMPORT_NOT_IMPLEMENTED" }, { status: 501 });
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
});
