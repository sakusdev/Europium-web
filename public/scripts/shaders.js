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
      <p style="margin-top:0;color:var(--text-muted)">
        <strong>作者 / Upstream:</strong> ${escapeHtml(pack.author)}<br />
        <strong>ライセンス:</strong> <code>${escapeHtml(pack.license)}</code> ·
        <a href="${escapeHtml(pack.upstreamUrl)}" target="_blank" rel="noopener noreferrer">上流リポジトリを開く ↗</a>
      </p>
      <p style="font-size:13px;color:var(--text-muted)">
        <strong>SHA-256:</strong> <code>${escapeHtml(pack.sha256)}</code> (${formatBytes(pack.sizeBytes)})
      </p>
      <h4 style="margin:16px 0 6px">pipeline.json</h4>
      <pre><code>${escapeHtml(pipelineJson)}</code></pre>
      <h4 style="margin:16px 0 6px">NOTICE.md (ライセンス・帰属表記)</h4>
      <pre><code>${escapeHtml(pack.notice || "No NOTICE.md")}</code></pre>
      <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn btn-primary btn-sm" href="${escapeHtml(pack.downloadUrl)}" download>ZIP をダウンロード (${formatBytes(pack.sizeBytes)})</a>
        <a class="btn btn-sm" href="/api/shaderpacks/${encodeURIComponent(pack.id)}" target="_blank" rel="noopener noreferrer">JSON API</a>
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
      countEl.textContent = `${filtered.length} / ${allPacks.length} パック表示中`;
    }
    if (filtered.length === 0) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1"><p>条件に一致するシェーダーパックが見つかりませんでした。</p></div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const previewHtml = p.previewImage
          ? `<img class="pack-preview" src="${escapeHtml(p.previewImage)}" alt="${escapeHtml(p.name)} スクリーンショット" loading="lazy" />`
          : "";
        const definesStr = Object.entries(p.defines || {})
          .map(([k, v]) => `${k}=${v}`)
          .join(", ");
        const tagsHtml = (p.tags || [])
          .map((t) => `<span class="badge">${escapeHtml(t)}</span>`)
          .join("");

        return `
          <article class="pack-card">
            <div>
              ${previewHtml}
              <div class="pack-header">
                <div>
                  <h3 class="pack-title">${escapeHtml(p.name)}</h3>
                  <div class="pack-meta">id: ${escapeHtml(p.id)} · v${escapeHtml(p.version)} · ${formatBytes(p.sizeBytes)}</div>
                </div>
                <span class="badge ${p.hdrOutput ? "badge-hdr" : "badge-sdr"}">${p.hdrOutput ? "HDR" : "SDR"}</span>
              </div>
              <p class="pack-desc">${escapeHtml(p.descriptionJa)}</p>
              <div class="tag-row">
                <span class="badge badge-lic">${escapeHtml(p.license)}</span>
                ${tagsHtml}
              </div>
              <div class="pack-checksum">
                Author: ${escapeHtml(p.author)}${definesStr ? ` · Defines: ${escapeHtml(definesStr)}` : ""}<br />
                SHA-256: ${escapeHtml(p.sha256.slice(0, 24))}…
              </div>
            </div>
            <div class="pack-actions">
              <a class="btn btn-primary btn-sm" href="${escapeHtml(p.downloadUrl)}" download>⬇ .zip ダウンロード</a>
              <button type="button" class="btn btn-sm" data-inspect-id="${escapeHtml(p.id)}">詳細 / NOTICE</button>
              <button type="button" class="btn btn-sm" data-copy-sha="${escapeHtml(p.sha256)}">SHA-256 コピー</button>
              <a class="btn btn-sm" href="${escapeHtml(p.upstreamUrl)}" target="_blank" rel="noopener noreferrer">Upstream ↗</a>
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
        try {
          await navigator.clipboard.writeText(sha);
          const orig = btn.textContent;
          btn.textContent = "コピー済み ✓";
          setTimeout(() => {
            btn.textContent = orig;
          }, 1400);
        } catch {
          btn.textContent = sha.slice(0, 12);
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
      grid.innerHTML = `<div class="card" style="grid-column:1/-1"><p>シェーダーカタログの読み込みに失敗しました (${escapeHtml(err.message)})。</p></div>`;
    });
})();
