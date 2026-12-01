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
          ${p.thumbnail_url ? `<img src="${esc(p.thumbnail_url)}" alt="${esc(p.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px">` : `<div class="thumb">✨</div>`}
          
          <h3><a href="./prompt.html?id=${encodeURIComponent(p.id)}">${esc(p.title)}</a></h3>
          <p><a href="./prompt.html?id=${encodeURIComponent(p.id)}">View prompt details</a></p>
          <p>Works with: ${esc(p.category || "AI Tool")}</p>
          ${p.description ? `<p>${esc(p.description)}</p>` : ""}
          ${p.demo_video_url ? `<p><a href="${esc(p.demo_video_url)}" target="_blank" rel="noopener noreferrer">▶ Demo Video dekhein</a></p>` : ""}
          <div class="bottom"><b>₹${esc(p.price ?? 9)}</b>
            <button type="button" data-prompt-title="${esc(p.title)}">Unlock</button>
          </div>
        </article>`).join("");
      const requestedTitle = new URLSearchParams(window.location.search).get("unlockPrompt");
      if (requestedTitle) {
        const target = data.prompts.find(p => p.title === requestedTitle);
        if (target && typeof window.unlock === "function") {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete("unlockPrompt");
          window.history.replaceState({}, "", cleanUrl.pathname + cleanUrl.hash);
          window.unlock(target.title);
        }
      }
    } catch (error) {
      console.error("Prompt catalog load error:", error);
      grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:24px">Prompts load nahi ho paaye. Thodi der baad page refresh karein.</p>';
    }
  }
  function attachUnlockHandler() {
    const grid = document.getElementById("df-prompt-grid");
    if (!grid || grid.dataset.unlockHandlerAttached === "true") return;
    grid.dataset.unlockHandlerAttached = "true";
    grid.addEventListener("click", function (event) {
      const button = event.target.closest("button[data-prompt-title]");
      if (!button) return;
      if (typeof window.unlock !== "function") {
        alert("Please page refresh karke dobara try karein.");
        return;
      }
      window.unlock(button.getAttribute("data-prompt-title"));
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { attachUnlockHandler(); loadPromptCatalog(); });
  else { attachUnlockHandler(); loadPromptCatalog(); }
})();
