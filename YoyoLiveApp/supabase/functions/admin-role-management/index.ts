import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const jwt = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!jwt) return json({ error: "Authentication required" }, 401);
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!url || !anonKey || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);

    const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user: owner }, error: authError } = await authClient.auth.getUser(jwt);
    if (authError || !owner) return json({ error: "Invalid or expired session" }, 401);
    if (owner.app_metadata?.is_owner !== true) return json({ error: "Only the YOYO LIVE owner can manage administrator access" }, 403);

    const body = await req.json();
    const action = body?.action;
    const targetUserId = typeof body?.targetUserId === "string" ? body.targetUserId : "";
    if (!["grant", "revoke"].includes(action)) return json({ error: "Invalid action" }, 400);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) return json({ error: "Invalid member ID" }, 400);
    if (targetUserId === owner.id) return json({ error: "Owner permissions cannot be changed" }, 403);

    const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: targetData, error: targetError } = await service.auth.admin.getUserById(targetUserId);
    if (targetError || !targetData?.user) return json({ error: "Member not found" }, 404);
    const target = targetData.user;
    if (target.app_metadata?.is_owner === true) return json({ error: "The owner account is protected" }, 403);

    if (action === "grant") {
      const { error: membershipError } = await service.from("yoyo_admin_members").upsert({ user_id: targetUserId, granted_by: owner.id }, { onConflict: "user_id" });
      if (membershipError) return json({ error: "Could not save administrator membership" }, 500);
      const { error: updateError } = await service.auth.admin.updateUserById(targetUserId, {
        app_metadata: { ...(target.app_metadata ?? {}), role: "admin", is_owner: false },
      });
      if (updateError) {
        await service.from("yoyo_admin_members").delete().eq("user_id", targetUserId);
        return json({ error: "Could not grant administrator access" }, 502);
      }
    } else {
      if (target.app_metadata?.role !== "admin") return json({ error: "This member is not an administrator" }, 409);
      const { error: updateError } = await service.auth.admin.updateUserById(targetUserId, {
        app_metadata: { ...(target.app_metadata ?? {}), role: null, is_owner: false },
      });
      if (updateError) return json({ error: "Could not revoke administrator access" }, 502);
      const { error: membershipError } = await service.from("yoyo_admin_members").delete().eq("user_id", targetUserId);
      if (membershipError) return json({ error: "Role was revoked but the administrator list could not be updated" }, 500);
    }

    const { error: auditError } = await service.from("yoyo_admin_role_audit").insert({
      actor_id: owner.id, target_user_id: targetUserId, action: action === "grant" ? "grant_admin" : "revoke_admin",
    });
    if (auditError) console.error("Admin role audit failed:", auditError.message);
    return json({ success: true, action, auditWarning: !!auditError });
  } catch (error) {
    console.error("admin-role-management error:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "Unable to process administrator role change" }, 500);
  }
});
