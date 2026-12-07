(() => {
  const grid = document.getElementById("shaderpack-grid");
  const countEl = document.getElementById("pack-count");
  const searchInput = document.getElementById("pack-search");
  const chipButtons = document.querySelectorAll("[data-filter-kind]");
  const modal = document.getElementById("pack-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalClose = document.getElementById("modal-close");

  if (!grid) return;

  let allPacks = [];
  let activeHdr = "all";
  let activeLicense = "all";

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function openPackModal(pack) {
    if (!modal || !modalTitle || !modalBody) return;
    modalTitle.textContent = `${pack.name} (${pack.version})`;
    const pipelineJson = JSON.stringify(pack.pipeline, null, 2);
    modalBody.innerHTML = `
      <dl class="spec-dl">
        <div class="spec-row"><dt>Author</dt><dd>${escapeHtml(pack.author)}</dd></div>
        <div class="spec-row"><dt>License</dt><dd><code>${escapeHtml(pack.license)}</code> · <a href="${escapeHtml(pack.upstreamUrl)}" target="_blank" rel="noopener noreferrer">Upstream ↗</a></dd></div>
        <div class="spec-row"><dt>SHA-256</dt><dd><code>${escapeHtml(pack.sha256)}</code> (${formatBytes(pack.sizeBytes)})</dd></div>
      </dl>
      <div>
        <div class="modal-section-title">pipeline.json</div>
        <pre><code>${escapeHtml(pipelineJson)}</code></pre>
      </div>
      <div>
        <div class="modal-section-title">NOTICE.md</div>
        <pre><code>${escapeHtml(pack.notice || "No NOTICE.md")}</code></pre>
      </div>
      <div class="modal-actions">
        <a class="btn-primary btn-sm" href="${escapeHtml(pack.downloadUrl)}" download>Download .zip (${formatBytes(pack.sizeBytes)}) →</a>
        <a class="text-link" href="/api/shaderpacks/${encodeURIComponent(pack.id)}" target="_blank" rel="noopener noreferrer">JSON API ↗</a>
      </div>
    `;
    modal.showModal();
  }

  function matchesFilter(pack) {
    const q = (searchInput ? searchInput.value : "").trim().toLowerCase();
    if (activeHdr === "hdr" && !pack.hdrOutput) return false;
    if (activeHdr === "sdr" && pack.hdrOutput) return false;
    if (activeLicense !== "all") {
      const lic = pack.license.toLowerCase();
      if (activeLicense === "mit" && lic !== "mit") return false;
      if (activeLicense === "lgpl" && !lic.includes("lgpl")) return false;
      if (activeLicense === "gpl" && (!lic.includes("gpl") || lic.includes("lgpl"))) return false;
      if (activeLicense === "other" && (lic === "mit" || lic.includes("gpl"))) return false;
    }
    if (q) {
      const hay = `${pack.id} ${pack.name} ${pack.author} ${pack.license} ${pack.descriptionJa} ${pack.descriptionEn} ${(pack.tags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }

  function render() {
    const filtered = allPacks.filter(matchesFilter);
    if (countEl) {
      countEl.textContent = `${filtered.length} / ${allPacks.length} PACKS`;
    }
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="pack-row"><p>条件に一致するシェーダーパックが見つかりませんでした。</p></div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const previewHtml = p.previewImage
          ? `<img class="pack-thumb" src="${escapeHtml(p.previewImage)}" alt="${escapeHtml(p.name)} スクリーンショット" loading="lazy" />`
          : "";
        const definesStr = Object.entries(p.defines || {})
          .map(([k, v]) => `${k}=${v}`)
          .join(", ");

        return `
          <article class="pack-row">
            <div class="pack-row-head">
              <h3 class="pack-title">${escapeHtml(p.name)}</h3>
              <a class="pack-dl" href="${escapeHtml(p.downloadUrl)}" download>Download .zip →</a>
            </div>
            <div class="pack-meta">${escapeHtml(p.id)} · v${escapeHtml(p.version)} · ${escapeHtml(p.license)} · ${p.hdrOutput ? "HDR" : "SDR"} · ${formatBytes(p.sizeBytes)} · ${escapeHtml(p.author)}${definesStr ? ` · ${escapeHtml(definesStr)}` : ""}</div>
            <p class="pack-desc">${escapeHtml(p.descriptionJa)}</p>
            ${previewHtml}
            <div class="pack-links">
              <button type="button" class="text-link" data-inspect-id="${escapeHtml(p.id)}">pipeline.json / NOTICE</button>
              <span>·</span>
              <button type="button" class="text-link" data-copy-sha="${escapeHtml(p.sha256)}">SHA-256: ${escapeHtml(p.sha256.slice(0, 12))}…</button>
              <span>·</span>
              <a class="text-link" href="${escapeHtml(p.upstreamUrl)}" target="_blank" rel="noopener noreferrer">Upstream ↗</a>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll("[data-inspect-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-inspect-id");
        const found = allPacks.find((p) => p.id === id);
        if (found) openPackModal(found);
      });
    });

    grid.querySelectorAll("[data-copy-sha]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const sha = btn.getAttribute("data-copy-sha") || "";
        const orig = btn.textContent;
        try {
          await navigator.clipboard.writeText(sha);
          btn.textContent = "Copied SHA-256";
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        } catch {
          btn.textContent = sha.slice(0, 16);
        }
      });
    });
  }

  chipButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.getAttribute("data-filter-kind");
      const val = btn.getAttribute("data-filter-value") || "all";
      if (kind === "hdr") activeHdr = val;
      if (kind === "license") activeLicense = val;
      document
        .querySelectorAll(`[data-filter-kind="${kind}"]`)
        .forEach((b) => b.classList.toggle("active", b === btn));
      render();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", render);
  }

  if (modalClose && modal) {
    modalClose.addEventListener("click", () => modal.close());
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.close();
    });
  }

  fetch("/api/shaderpacks")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => {
      allPacks = Array.isArray(data.packs) ? data.packs : [];
      render();
    })
    .catch((err) => {
      grid.innerHTML = `<div class="pack-row"><p>シェーダーカタログの読み込みに失敗しました (${escapeHtml(err.message)})。</p></div>`;
    });
})();
