(function () {
  "use strict";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function loadPromptCatalog() {
    const grid = document.getElementById("df-prompt-grid");
    if (!grid || !window.supabase || typeof supabaseClient === "undefined") return;
    try {
      const { data, error } = await supabaseClient.functions.invoke("manage-prompts", { body: { action: "list" } });
      if (error || !Array.isArray(data?.prompts)) throw new Error(data?.error || error?.message || "Prompt list unavailable");
      if (!data.prompts.length) {
        grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:24px">Abhi koi prompt available nahi hai.</p>';
        return;
      }
      grid.innerHTML = data.prompts.map(p => `
        <article class="card">
          <div class="thumb">✨</div>
          <h3>${esc(p.title)}</h3>
          <p>Works with: ${esc(p.category || "AI Tool")}</p>
          ${p.description ? `<p>${esc(p.description)}</p>` : ""}
          <div class="bottom"><b>₹${esc(p.price ?? 9)}</b>
            <button type="button" onclick="unlock(${JSON.stringify(String(p.title))})">Unlock</button>
          </div>
        </article>`).join("");
    } catch (error) {
      console.error("Prompt catalog load error:", error);
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:24px">Prompts load nahi ho paaye. Thodi der baad page refresh karein.</p>';
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadPromptCatalog);
  else loadPromptCatalog();
})();
