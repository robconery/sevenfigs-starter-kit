<div align="center">

# SevenFigs Starter Kit

**A small SaaS app you can run in two minutes and ship as your own product by the weekend.**

Email sign-in, Stripe subscriptions and an account page already work. You write the part people pay for.

[![CI](https://github.com/robconery/sevenfigs-starter-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/robconery/sevenfigs-starter-kit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Runs on Cloudflare Workers](https://img.shields.io/badge/runs%20on-Cloudflare%20Workers-f38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![Built with Bun](https://img.shields.io/badge/built%20with-bun-000?logo=bun&logoColor=white)](https://bun.sh)

[**Use this template**](https://github.com/robconery/sevenfigs-starter-kit/generate) · [Start with your idea](#start-with-your-idea) · [Quick start](#quick-start) · [Guides](#guides) · [How it's built](docs/guides/architecture.md)

<img src="docs/images/landing.png" alt="The starter kit's front page: a headline to replace, a Get started button and a pricing section with Free and Pro plans" width="900">

</div>

## What you get

| | |
| --- | --- |
| **Sign-in** | A 6-digit code by email (Resend). GitHub and Google buttons switch on when you add their keys. |
| **Billing** | Stripe Checkout, the customer portal, and a signed webhook that keeps each user's plan current. Plans live in one file. |
| **Account page** | Change your name, see your plan, upgrade, manage billing, sign out, and delete your account (which cancels the subscription first). |
| **Database** | SQLite on Cloudflare D1, with Drizzle for the schema, queries and migrations. |
| **Hosting** | One Cloudflare Worker. The free plan covers a small app. |
| **Quality** | TypeScript strict, Vitest specs in given/when/then style, ESLint with architecture rules, and a CI workflow that runs all three. |
| **Idea pipeline** | A Claude Code skill that interviews you, researches your idea, pivots it if it won't make money, builds three prototypes and writes your spec and first sprint. |
| **Claude Code** | A `.claude/` folder of skills (including two design skills), agents, hooks and review councils, so Claude builds each feature the same way. |

It runs on your laptop with no accounts and no keys. Each service switches on when you add its keys, so you set up only what you need.

<table>
  <tr>
    <td width="33%"><img src="docs/images/sign-in-code.png" alt="Sign-in screen asking for the 6-digit code that was emailed"></td>
    <td width="33%"><img src="docs/images/dashboard.png" alt="The signed-in dashboard, an empty page that says your app goes here"></td>
    <td width="33%"><img src="docs/images/account.png" alt="The account page with profile, plan and billing, sign out and delete account"></td>
  </tr>
  <tr>
    <td align="center">Sign in with an emailed code</td>
    <td align="center">Your app goes here</td>
    <td align="center">Account and billing</td>
  </tr>
</table>

## Start with your idea

Run the idea pipeline before you write any code. Open [Claude Code](https://claude.com/claude-code) in the project and say **"Run the idea pipeline"**. Claude asks about you and your idea, researches it, kills it or pivots it if it won't make money, and builds three clickable prototypes. You pick one, and it writes the spec and the first sprint's plan for this kit.

Everything lands in `docs/ideas/`. [What it does and what you get](docs/guides/idea-pipeline.md).

## Quick start

You need [Bun](https://bun.sh) 1.4 or newer and Git. You don't need a Cloudflare account until you deploy.

```bash
git clone https://github.com/robconery/sevenfigs-starter-kit.git my-app
cd my-app
bun install
cp .dev.vars.example .dev.vars
bun run dev
```

You can also click **[Use this template](https://github.com/robconery/sevenfigs-starter-kit/generate)** to get a repo of your own with a clean history, then clone that.

Open http://localhost:5173 and click **Get started**.

1. Type any email address and click **Email me a code**.
2. With no email key set, the code prints in the terminal where `bun run dev` runs. Look for `Your sign-in code is 123456`.
3. Type the code. You land on the dashboard. Click **Account** to see the account page.

Before you go further, open `.dev.vars` and set `APP_NAME` to your product's name and `BETTER_AUTH_SECRET` to a long random string. `openssl rand -base64 32` makes one.

The full walkthrough, including how to make the project yours, is in [Getting started](docs/guides/getting-started.md).

## Guides

| Guide | What it covers |
| --- | --- |
| [Start with your idea](docs/guides/idea-pipeline.md) | Turn an idea into research, three prototypes, a spec and a plan |
| [Getting started](docs/guides/getting-started.md) | Run it, rename it, and change the front page |
| [Email with Resend](docs/guides/email.md) | Send sign-in codes for real |
| [GitHub and Google sign-in](docs/guides/oauth.md) | Add the social sign-in buttons |
| [Billing with Stripe](docs/guides/billing.md) | Plans, checkout, the portal, the webhook, and adding a plan |
| [Deploy to Cloudflare](docs/guides/deploy.md) | First deploy, secrets, migrations and a custom domain |
| [How the code is built](docs/guides/architecture.md) | Core, adapters, wiring, and where a new feature goes |
| [Building with Claude Code](docs/guides/claude-code.md) | The skills, agents, hooks and councils in `.claude/` |
| [Troubleshooting](docs/guides/troubleshooting.md) | Fixes for the problems people hit most |

## Everyday commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Runs the app at http://localhost:5173 and sets up the local database |
| `bun run test` | Runs the tests |
| `bun run typecheck` | Checks the TypeScript |
| `bun run lint` | Checks code style and the architecture rules |
| `bun run check` | All three of the above, the same as CI |
| `bun run db:generate` | Writes a migration after you change `src/db/schema.ts` |
| `bun run db:local` | Applies new migrations to your local database |
| `bun run db:reset` | Wipes the local database and starts over |
| `bun run deploy` | Builds and deploys to Cloudflare |

## The stack

| Piece | Choice |
| --- | --- |
| Framework | [vinext](https://www.npmjs.com/package/vinext) (the Next.js App Router API on Vite) with React 19 server components and server actions |
| Hosting | [Cloudflare Workers](https://workers.cloudflare.com) |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite) with [Drizzle ORM](https://orm.drizzle.team) |
| Auth | [Better Auth](https://www.better-auth.com) with email one-time codes, plus optional GitHub and Google |
| Email | [Resend](https://resend.com) |
| Payments | [Stripe](https://stripe.com) Checkout, customer portal and webhooks |
| Styling | [Tailwind CSS 4](https://tailwindcss.com) |
| Tooling | [Bun](https://bun.sh), TypeScript, [Vitest](https://vitest.dev) and ESLint |

## Project layout

```
src/
  core/        Your product's rules. Plain TypeScript, no database or framework.
  adapters/    The outside world: D1, Resend, Stripe, Better Auth.
  app/         Pages, server actions and API routes.
  billing/     plans.ts, the one place plans are defined.
  db/          schema.ts, the database tables.
  wiring.ts    Connects core to adapters. Pages call wire().
migrations/    SQL made by `bun run db:generate`.
docs/guides/   The guides linked above.
.claude/       Skills, agents and hooks for Claude Code.
CLAUDE.md      The project rules Claude Code reads first.
```

## Secrets

`.dev.vars` holds your keys and is in `.gitignore`. Only `.dev.vars.example`, which has no real values, goes into Git. In production, secrets live in Cloudflare and you set them with `bunx wrangler secret put`. Once you run `node .claude/bin/kit install`, the pre-commit hook blocks commits that contain anything shaped like a live key.

## Contributing

Bug reports and small fixes are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first. To report a security problem, follow [SECURITY.md](SECURITY.md) and please don't open a public issue.

## License

[MIT](LICENSE). Use it for anything, including products you sell.

<div align="center">
<sub>Made for the members of <a href="https://sevenfigs.app">SevenFigs</a>, a club for programmers who ship small products.</sub>
</div>
