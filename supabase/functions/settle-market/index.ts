import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { assertCronSecret } from "../_shared/auth.ts";

Deno.serve(async (request) => {
  try {
    assertCronSecret(request);
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const settlementDate = new URL(request.url).searchParams.get("date") ??
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
    const { data, error } = await supabase.rpc("settle_market", {
      p_settlement_date: settlementDate,
    });
    if (error) throw error;
    return Response.json(data);
  } catch (error) {
    if (error instanceof Response) return error;
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
});
