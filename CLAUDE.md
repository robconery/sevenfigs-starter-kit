# SaaS Starter Kit

A starting point for a SaaS app: sign-in, billing and a clean place to add features. It runs on Cloudflare Workers. Product docs live in `docs/` (spec, plan, decisions); the `pm` skill creates them when they are missing.

## Start here
No `docs/spec.md` yet? Load the `idea-pipeline` skill and run it before anything else. It interviews the user about their idea, researches and tests it, builds three prototypes in `docs/ideas/`, and writes `docs/spec.md` and `docs/plan.md` from the direction they pick. Guide: `docs/guides/idea-pipeline.md`.

## Stack
- vinext (Next.js App Router API on Vite), React 19 server components and server actions, on Cloudflare Workers. Config in `cloudflare.config.ts` (`cf` CLI).
- D1 (SQLite) with Drizzle. Tailwind 4. Vitest. ESLint. TypeScript strict. bun is the package manager.
- Auth: Better Auth with email one-time codes sent by Resend (printed to the console in dev when there is no key), optional GitHub and Google OAuth.
- Billing: Stripe Checkout, customer portal and a signed webhook. Plans in `src/billing/plans.ts`.
- Secrets live in `.dev.vars` (copy `.dev.vars.example`). Never commit them.

## Commands
- `bun run dev` · `bun run build` · `bun run test` (Vitest; never `bun test`) · `bun run typecheck` · `bun run lint`
- `bun run db:generate` writes a migration to `migrations/` from `src/db/schema.ts`. `bun run db:local` applies migrations to the local database.
- `bun run deploy` deploys to Cloudflare. Only the human, or the lead when a sprint says so.

## Layout
- `src/core/<feature>/`: pure TypeScript. `model.ts`, `ports.ts`, `commands.ts`, `queries.ts`, `*.spec.ts`.
- `src/adapters/<tech>/`: `d1`, `email` (Resend), `stripe`, `auth` (Better Auth). They implement core's ports.
- `src/wiring.ts`: the composition root. `wire()` is the only place adapters are created.
- `src/app/`: routes, pages, server actions. They call `wire()`, then a command or query.
- `src/db/schema.ts`: the Drizzle schema.
- `docs/guides/`: the setup guides people read. Update the matching guide and the README when setup, a command or a secret changes.

## Rules
- Depend on interfaces (ports), never on concrete adapters. Core imports nothing from Drizzle, Cloudflare, React, Stripe or Better Auth.
- CQS: a command changes state and returns nothing or an id; a query returns data and changes nothing.
- No repository pattern. Small ports named for what the caller needs.
- BDD tests: given/when/then, one assertion per test, fakes over mocks.
- Log every decision in `docs/decisions.md`.
- Work straight on `main` if you like. Branches are optional.

## Skills (`.claude/skills/`, load before working in that area)
- `idea-pipeline`: first, in a new project, before the spec exists.
- `pm`: at the start and end of every task (after the idea pipeline, in a new project), and whenever something is decided.
- `product-design`: on every spec discussion and at the start of every feature.
- `architecture`: adding a feature, command, query, port, adapter or wiring.
- `bdd-testing`: before writing or changing any test.
- `design-taste-frontend` and `interface-design`: before any UI work, including pipeline prototypes.
- `vinext-react`: routes, pages, server actions, client components, auth and billing UI.
- `drizzle-d1`: schema, migrations, D1 adapters.
- `cloudflare`: bindings, secrets, `cloudflare.config.ts`, deploys.
- `orchestrator`: only when the human says go. Runs the sprint roadmap in `docs/plan.md` (process in `.claude/skills/orchestrator/orchestration.md`).

## Agents and councils (`.claude/agents/`)
- Sprint agents: `architect`, `tester`, `builder`, `reviewer`. The lead starts each as a headless session with `.claude/bin/kit spawn`; see `kit` with no arguments for every command.
- Councils: `security-council`, `performance-council`, `quality-council`, `chaos-council`. Ask for one by name for a review backed by repros. Their hunt lists are in `.claude/councils/` and the three voices in `.claude/members/`.
- Hooks in `.claude/hooks/` enforce the rules. A hook blocked you? Fix the cause; never work around it.
- First time in a clone: `node .claude/bin/kit install` turns on the git hooks.
- UI work: the edit hook requires the design skills listed in `UI_SKILLS` in `.claude/hooks/lib.mjs`, if they are installed. Edit that list to match yours.
