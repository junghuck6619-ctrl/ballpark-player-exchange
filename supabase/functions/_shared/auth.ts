export function assertCronSecret(request: Request) {
  const expected = Deno.env.get("CRON_SECRET");
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || supplied !== expected) {
    throw new Response("Unauthorized", { status: 401 });
  }
}
