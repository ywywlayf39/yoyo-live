import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!jwt) return json({ error: "Authentication required" }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!url || !anon || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);
    const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user: admin }, error: authError } = await auth.auth.getUser(jwt);
    if (authError || !admin) return json({ error: "Invalid or expired session" }, 401);
    if (admin.app_metadata?.role !== "admin") return json({ error: "Admin access required" }, 403);
    const body = await req.json();
    const reelId = typeof body?.reelId === "string" ? body.reelId : "";
    const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reelId))
      return json({ error: "Invalid reel ID" }, 400);
    if (reason.length < 5 || reason.length > 500)
      return json({ error: "اكتب سببًا من 5 إلى 500 حرف" }, 400);
    const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: reel, error: reelError } = await service.from("reels")
      .select("id,user_id,video_path").eq("id", reelId).maybeSingle();
    if (reelError) return json({ error: "Unable to load reel" }, 500);
    if (!reel) return json({ error: "الريل غير موجود" }, 404);
    const { error: deleteError } = await service.from("reels").delete().eq("id", reelId);
    if (deleteError) return json({ error: "تعذر حذف الريل من قاعدة البيانات" }, 500);
    const { error: storageError } = await service.storage.from("reels").remove([reel.video_path]);
    const { error: auditError } = await service.from("reel_moderation_actions").insert({
      reel_id: reel.id, owner_id: reel.user_id, admin_id: admin.id, action: "delete", reason,
    });
    if (auditError) console.error("Reel moderation audit failed:", auditError.message);
    return json({ success: true, storageWarning: !!storageError, auditWarning: !!auditError });
  } catch (error) {
    console.error("admin-delete-reel error:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "تعذر حذف الريل" }, 500);
  }
});