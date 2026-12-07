# Europium-web

Project site and Modern GL 4.6 ported shaderpack distribution hub for **[Europium (ゆーろぴうむ！)](https://github.com/sakusdev/Europium)**, powered by **Cloudflare Workers + Static Assets**.

## Features

- Multi-page static & edge-routed site (`/`, `/shaders/`, `/architecture/`, `/benchmarks/`)
- Live shaderpack catalog API: `GET /api/shaderpacks` and `GET /api/shaderpacks/:id`
- Direct `.zip` distribution for 10 open-source ported GLSL 460 shaderpacks with `Content-Disposition` headers and SHA-256 verification under `/downloads/shaderpacks/*.zip`
- Structured JSON observability logging (`observability.enabled` + traces)

## Local Development & Checks

```bash
npm install
npm run check   # wrangler types && tsc --noEmit && wrangler deploy --dry-run
npm run dev     # starts local Worker at http://localhost:8787
```

## Deploy to Cloudflare Workers

Either deploy directly with Wrangler:

```bash
npx wrangler login
npx wrangler deploy
```

Or connect `https://github.com/sakusdev/Europium-web` in **Cloudflare Dashboard → Workers & Pages → Workers Builds** with build command `npm run check` and deploy command `npx wrangler deploy`.
