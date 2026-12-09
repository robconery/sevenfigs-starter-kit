---
name: cloudflare
description: Cloudflare Workers practices for the app - bindings, D1, R2, Durable Objects, secrets, the cf and wrangler CLIs, local dev and deploy. Load before touching cloudflare.config.ts, bindings, storage, secrets, or deployment.
---

# Cloudflare

## CLIs
- **`cf`** (the Cloudflare CLI vinext uses). Config: `cloudflare.config.ts`.
  - Auth: `cf auth login` · check with `cf auth whoami`. Logging in is for the human, never an agent.
  - Find a command: `cf cli search "<task>"` (don't chain `--help`). Docs: `cf docs search "<question>"`.
  - Keep search queries anonymous: no names, domains, ids or tokens.
- **`wrangler`**: fallback for anything `cf` lacks (`wrangler d1 ...`, `wrangler r2 ...`, `wrangler tail`).
- Prefer the project-local versions (`bunx cf`, `bunx wrangler`).

## Bindings
Declared in `cloudflare.config.ts`:
```ts
import { bindings, defineConfig, defineWorker } from "cf/config";
export default defineConfig({
  worker: defineWorker({
    name: "<your-app>",
    domains: ["<your-domain>"],
    env: {
      DB: bindings.d1({ name: "<your-app>" }),
      STRIPE_SECRET_KEY: bindings.secret(),
      // ...one bindings.secret() per secret the app reads
    },
  }),
});
```
- Access server-side only: `import { env } from "cloudflare:workers"`.
- Types are generated into `.cloudflare/types` during dev and build. For a standalone typecheck run `cf workers types` first. Include that folder in `tsconfig.json`.
- Only `src/wiring.ts` and `src/adapters/**` read `env`. Core never does.

## D1 (SQLite)
- Use it through Drizzle only (see `drizzle-d1`).
- Batch writes with `db.batch([...])`. D1 has no interactive transactions.
- Keep queries index-backed; D1 is single-writer per database.

## R2 (when you need files)
- Add a binding (`FILES: bindings.r2({ name: "<your-app>-files" })`) and wrap it behind a port. Adapter in `src/adapters/r2/`.
- Keys: `<feature>/<id>.<ext>`. Set `httpMetadata.contentType` on `put`.
- Serve through the Worker or a signed URL; never leak bucket credentials.

## Realtime (when you need it)
- One Durable Object per room or document, with the WebSocket Hibernation API.
- The Durable Object is an adapter: it implements a port (`Events.publish`). Core doesn't know it exists.

## Secrets
- Local: `.dev.vars` (copy `.dev.vars.example`, fill it in). Gitignored; never committed.
- Remote: `wrangler secret put NAME` (or the `cf` equivalent). The human runs these; agents never do.
- Every secret is declared with `bindings.secret()` in `cloudflare.config.ts` and listed (without a value) in `.dev.vars.example`.
- Never commit keys. Never log `env`.

## Deploy
- `bun run deploy`. Apply remote migrations first when the schema changed.
- First deploy: create the D1 database, set every secret, point a Stripe webhook endpoint at the app's webhook route on `https://<your-domain>`, then deploy.
- ⛔ Agents never deploy or touch remote resources (the Bash hook blocks it).

## Cost
- Start on the Workers Free plan where it fits. Durable Objects on the free plan must be SQLite-backed.
- Check pricing before adding any new Cloudflare product, and log it as a decision.
