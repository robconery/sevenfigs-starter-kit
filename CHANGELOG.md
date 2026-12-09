# Changelog

Notable changes to the kit. If you built on an earlier version, use this to see what to copy into your app.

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
