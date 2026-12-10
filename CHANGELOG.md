# Changelog

Notable changes to the kit. If you built on an earlier version, use this to see what to copy into your app.

## 0.2.0 (2026-12-10)

Prototype first, harden once. The build is fast and local; the architecture is enforced by code.

- `bun run arch` (`scripts/arch.mjs`): checks hexagonal-lite layers and command-query separation by reading the source. It runs after every Claude Code edit, before a turn ends, before every commit, and in `bun run check`
- Core reshaped to pass it, as the pattern to copy: commands are classes with `execute` that return nothing or an id and refuse by throwing; reads are query interfaces in `queries.ts` (`BillingSummary`); D1 classes read or write, never both (`D1SubscriptionLookup`, `D1SubscriptionWriter`); pages reach adapters only through `wire()`
- File storage on Cloudflare R2: a `FILES` bucket, the `FileWriter` port, a public `/files/...` route, and a profile picture on the account page as the worked example. See `docs/guides/storage.md`
- `Clock`, `IdGen` and `Logger` ports with adapters in `src/adapters/system`
- Build phase is trunk-based on `main` with no review rounds and no test-first step
- New `harden` skill: the four councils, one fix-and-refactor pass with BDD specs, `bun run check:launch`, then push and deploy. Run it once, when you are ready to go live
- No GitHub issues, labels or pull requests. Work is tracked in `docs/plan.md` and decisions in `docs/decisions.md`. Claude offers to push to GitHub as a backup when commits are waiting
- Much less machinery: the `kit` CLI, the `architect`, `tester` and `reviewer` agents, the commit-message and pre-push hooks and the issue templates are gone. Four small Claude Code hooks and one pre-commit hook remain, and `bun install` turns the pre-commit hook on
- If you built on 0.1.0: copy `scripts/arch.mjs`, `.claude/` and the `prepare`, `arch`, `check` and `check:launch` scripts in `package.json`, then run `bun run arch` and fix what it lists

## 0.1.0 (2026-12-09)

First public release.

- Email one-time-code sign-in through Better Auth and Resend, with codes printed to the terminal in local dev
- Optional GitHub and Google sign-in, switched on by their keys
- Stripe Checkout, customer portal and a signed subscription webhook, with plans in `src/billing/plans.ts`
- Account page: name, plan and billing, sign out, delete account (cancels the subscription first)
- Cloudflare Workers and D1 with Drizzle, local database set up by `bun run dev`
- Vitest specs, TypeScript strict, ESLint architecture rules and a CI workflow
- `.claude/` skills, agents, hooks and review councils for Claude Code
- Guides in `docs/guides/`
