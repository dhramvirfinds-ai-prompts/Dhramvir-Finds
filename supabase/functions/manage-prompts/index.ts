import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    const anonKey = publishableKeys.default;
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey = secretKeys.default;
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Supabase configuration is incomplete." }, 500);

    const adminDb = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    if (action === "list") {
      const { data, error } = await adminDb.from("prompts")
        .select("id,title,category,description,price,thumbnail_url,demo_video_url")
        .eq("active", true);
      if (error) {
        console.error("Prompt list error:", error);
        return json({ error: "Prompts abhi load nahi ho paaye." }, 500);
      }
      return json({ prompts: data || [] });
    }

    if (action !== "create") return json({ error: "Invalid action." }, 400);

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Admin login zaroori hai." }, 401);
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) return json({ error: "Login session valid nahi hai. Dobara login karein." }, 401);
    if ((user.email || "").toLowerCase() !== "dhramvirfinds@gmail.com") {
      return json({ error: "Is Gmail ko Admin permission nahi hai." }, 403);
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const thumbnailUrl = typeof body.thumbnail_url === "string" ? body.thumbnail_url.trim() : "";
    const demoVideoUrl = typeof body.demo_video_url === "string" ? body.demo_video_url.trim() : "";
    if (thumbnailUrl && (!/^https:\/\//i.test(thumbnailUrl) || thumbnailUrl.length > 2000)) return json({ error: "Thumbnail URL https:// se shuru hona chahiye." }, 400);
    if (demoVideoUrl && (!/^https:\/\//i.test(demoVideoUrl) || demoVideoUrl.length > 2000)) return json({ error: "Demo video URL https:// se shuru hona chahiye." }, 400);
    const promptText = typeof body.prompt_text === "string" ? body.prompt_text.trim() : "";
    const price = Number(body.price ?? 9);
    if (!title || title.length > 160) return json({ error: "Prompt ka naam 1-160 characters ka hona chahiye." }, 400);
    if (!category || category.length > 80) return json({ error: "Category likhiye (80 characters tak)." }, 400);
    if (!promptText || promptText.length > 30000) return json({ error: "Pura prompt likhiye (30,000 characters tak)." }, 400);
    if (!Number.isInteger(price) || price < 1 || price > 100000) return json({ error: "Price 1 se 100000 rupaye ke beech hona chahiye." }, 400);

    const { data: prompt, error: insertError } = await adminDb.from("prompts")
      .insert({ title, ai: category, category, description: description || null, thumbnail_url: thumbnailUrl || null, demo_video_url: demoVideoUrl || null, price, active: true })
      .select("id,title,category,description,price")
      .single();
    if (insertError || !prompt) {
      console.error("Prompt insert error:", insertError);
      return json({ error: insertError?.code === "23505" ? "Is naam ka prompt pehle se hai." : "Prompt save nahi hua. Database columns/policy check karein." }, 500);
    }

    const { error: contentError } = await adminDb.from("prompt_content")
      .insert({ prompt_id: prompt.id, prompt_text: promptText });
    if (contentError) {
      console.error("Prompt content insert error:", contentError);
      await adminDb.from("prompts").delete().eq("id", prompt.id);
      return json({ error: "Prompt text save nahi hua; prompt entry rollback kar di gayi." }, 500);
    }
    return json({ success: true, prompt });
  } catch (error) {
    console.error("manage-prompts error:", error);
    return json({ error: "Server par error aaya. Dobara try karein." }, 500);
  }
});
