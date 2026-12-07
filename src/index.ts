interface ShaderPackSummary {
  id: string;
  name: string;
  version: string;
  author: string;
  license: string;
  upstreamUrl: string;
  hdrOutput: boolean;
  defines: Record<string, number | string | boolean>;
  descriptionJa: string;
  descriptionEn: string;
  tags: string[];
  previewImage: string | null;
  downloadUrl: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  pipeline: Record<string, unknown>;
  notice: string;
}

const PACK_ID_RE = /^[a-z0-9-]+$/;
const PACK_ZIP_RE = /^([a-z0-9-]+)\.zip$/;

async function loadCatalog(request: Request, env: Env): Promise<ShaderPackSummary[]> {
  const catalogUrl = new URL("/data/shaderpacks.json", request.url);
  const res = await env.ASSETS.fetch(new Request(catalogUrl, { method: "GET" }));
  if (!res.ok) {
    throw new Error(`Failed to load shaderpacks catalog: HTTP ${res.status}`);
  }
  return (await res.json()) as ShaderPackSummary[];
}

function jsonResponse(body: unknown, status = 200, cacheSeconds = 300): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${cacheSeconds}`,
      "x-content-type-options": "nosniff",
    },
  });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ error: "Method not allowed" }, 405, 0);
    }

    if (pathname === "/api/health") {
      return jsonResponse({
        status: "ok",
        project: "Europium (ゆーろぴうむ！)",
        modId: "europium",
        version: "0.1.0-phase0",
        runtime: "cloudflare-workers",
      });
    }

    if (pathname === "/api/shaderpacks") {
      try {
        const all = await loadCatalog(request, env);
        const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
        const licenseFilter = (url.searchParams.get("license") ?? "").trim().toLowerCase();
        const hdrParam = (url.searchParams.get("hdr") ?? "").trim().toLowerCase();
        const tagFilter = (url.searchParams.get("tag") ?? "").trim().toLowerCase();

        const packs = all.filter((p) => {
          if (hdrParam === "true" && !p.hdrOutput) return false;
          if (hdrParam === "false" && p.hdrOutput) return false;
          if (licenseFilter && !p.license.toLowerCase().includes(licenseFilter)) return false;
          if (tagFilter && !p.tags.some((t) => t.toLowerCase() === tagFilter)) return false;
          if (q) {
            const haystack = `${p.id} ${p.name} ${p.author} ${p.license} ${p.descriptionJa} ${p.descriptionEn} ${p.tags.join(" ")}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

        console.log(
          JSON.stringify({
            event: "api_shaderpacks_list",
            total: all.length,
            returned: packs.length,
            q: q || undefined,
            hdr: hdrParam || undefined,
            license: licenseFilter || undefined,
          }),
        );
        return jsonResponse({ count: packs.length, packs }, 200, 300);
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "api_shaderpacks_error",
            message: err instanceof Error ? err.message : String(err),
          }),
        );
        return jsonResponse({ error: "Catalog unavailable" }, 500, 0);
      }
    }

    if (pathname.startsWith("/api/shaderpacks/")) {
      const id = pathname.slice("/api/shaderpacks/".length).replace(/\/$/, "");
      if (!PACK_ID_RE.test(id)) {
        return jsonResponse({ error: "Invalid shaderpack id" }, 400, 0);
      }
      try {
        const all = await loadCatalog(request, env);
        const pack = all.find((p) => p.id === id);
        if (!pack) {
          return jsonResponse({ error: "Shaderpack not found", id }, 404, 60);
        }
        return jsonResponse(pack, 200, 300);
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "api_shaderpack_detail_error",
            id,
            message: err instanceof Error ? err.message : String(err),
          }),
        );
        return jsonResponse({ error: "Catalog unavailable" }, 500, 0);
      }
    }

    if (pathname.startsWith("/downloads/shaderpacks/")) {
      const file = pathname.slice("/downloads/shaderpacks/".length);
      const match = PACK_ZIP_RE.exec(file);
      if (!match) {
        return new Response("Not Found", { status: 404 });
      }
      const packId = match[1];
      const assetRes = await env.ASSETS.fetch(request);
      if (!assetRes.ok) {
        return assetRes;
      }

      let downloadName = `europium-${packId}.zip`;
      try {
        const all = await loadCatalog(request, env);
        const found = all.find((p) => p.id === packId);
        if (found?.fileName) {
          downloadName = found.fileName;
        }
      } catch {
        // Fall back to canonical packId filename
      }

      console.log(
        JSON.stringify({
          event: "shaderpack_download",
          packId,
          file: downloadName,
          cfRay: request.headers.get("cf-ray") ?? undefined,
          country: request.headers.get("cf-ipcountry") ?? undefined,
        }),
      );

      const headers = new Headers(assetRes.headers);
      headers.set("content-type", "application/zip");
      headers.set("content-disposition", `attachment; filename="${downloadName}"`);
      headers.set("cache-control", "public, max-age=3600");
      headers.set("x-content-type-options", "nosniff");
      return new Response(assetRes.body, {
        status: assetRes.status,
        headers,
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
