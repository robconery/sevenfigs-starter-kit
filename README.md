# Starter Kit

A small SaaS app you can run today and turn into your own product. It has:

- Sign-in with a 6-digit email code, plus GitHub and Google buttons once you add their keys
- A dashboard page for your app, behind sign-in
- An account page: name, plan and billing, sign out, delete account
- Stripe subscriptions: checkout, the customer portal, and a webhook that keeps each user's plan up to date
- A SQLite database (Cloudflare D1) with Drizzle
- Tests, type checks and lint, plus a `.claude/` folder of skills and agents so Claude Code builds features the same way every time

It runs on your laptop with no accounts and no keys. Add each service when you need it.

## What you need

- [Bun](https://bun.sh) 1.4 or newer: `curl -fsSL https://bun.sh/install | bash`
- Git
- A Cloudflare account, but only when you deploy

## Quick start

```bash
bun install
cp .dev.vars.example .dev.vars
bun run dev
```

Open http://localhost:5173 and click **Get started**.

1. Type any email address and click **Email me a code**.
2. With no email key set, the code prints in the terminal where `bun run dev` runs. Look for `Your sign-in code is 123456`.
3. Type the code. You land on the dashboard. Click **Account** to see the account page.

`bun run dev` sets up the local database the first time. To start over with an empty database, run `bun run db:reset`.

Before you go further, open `.dev.vars` and set `APP_NAME` to your product's name, and `BETTER_AUTH_SECRET` to a long random string (`openssl rand -base64 32` makes one).

## Everyday commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Runs the app at http://localhost:5173 |
| `bun run test` | Runs the tests |
| `bun run typecheck` | Checks the TypeScript |
| `bun run lint` | Checks code style and the architecture rules |
| `bun run check` | All three of the above |
| `bun run db:generate` | Writes a migration after you change `src/db/schema.ts` |
| `bun run db:local` | Applies new migrations to your local database |
| `bun run deploy` | Builds and deploys to Cloudflare |

## Email with Resend

Sign-in codes go out by email through [Resend](https://resend.com). The free plan is enough to start.

1. Make a Resend account and [add your domain](https://resend.com/domains). Resend shows you DNS records to add; once they check out, the domain is verified.
2. [Create an API key](https://resend.com/api-keys) with sending access.
3. In `.dev.vars`, set:
   ```
   RESEND_API_KEY=re_...
   MAIL_FROM=Your App <hello@yourdomain.com>
   ```
4. Restart `bun run dev` and sign in again. The code now arrives by email.

The sign-in screen only says "Code sent" when Resend accepts the email. If Resend refuses it (a bad key, an unverified domain), the screen shows an error and the reason goes to the terminal.

## Sign in with GitHub and Google

Each button appears only when both of its keys are set.

**GitHub**

1. Go to [GitHub Developer settings](https://github.com/settings/developers), then **OAuth Apps** and **New OAuth App**.
2. Homepage URL: `http://localhost:5173`. Authorization callback URL: `http://localhost:5173/api/auth/callback/github`.
3. Copy the client ID, generate a client secret, and put both in `.dev.vars` as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

**Google**

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), set up the OAuth consent screen, then **Create credentials** and **OAuth client ID** of type **Web application**.
2. Authorized redirect URI: `http://localhost:5173/api/auth/callback/google`.
3. Put the client ID and secret in `.dev.vars` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

When you deploy, make a second OAuth app (or add a second callback URL) with your real domain in place of `http://localhost:5173`.

## Billing with Stripe

Plans live in `src/billing/plans.ts`. The kit ships with Free and Pro. Work in Stripe's test mode until you are ready to take real money.

1. In the [Stripe dashboard](https://dashboard.stripe.com/test/products), make a product called Pro with a monthly recurring price. Copy the price ID (`price_...`).
2. Copy your [secret key](https://dashboard.stripe.com/test/apikeys) (`sk_test_...`).
3. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run:
   ```bash
   stripe listen --forward-to localhost:5173/api/stripe/webhook
   ```
   It prints a webhook signing secret (`whsec_...`). Leave it running.
4. In `.dev.vars`, set:
   ```
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   STRIPE_PRICE_PRO=price_...
   ```
5. In Stripe, turn on the [customer portal](https://dashboard.stripe.com/test/settings/billing/portal) so people can change their card or cancel.
6. Restart `bun run dev`, open the account page and click **Upgrade to Pro**. Pay with the test card `4242 4242 4242 4242`, any future date, any CVC.

After checkout, Stripe calls the webhook and the account page shows Pro. Deleting an account cancels its subscription first.

To add another paid plan, make its price in Stripe, add a secret for it to `cloudflare.config.ts` and `.dev.vars`, and add the plan to `src/billing/plans.ts`.

## Deploy to Cloudflare

The app runs on Cloudflare Workers with a D1 database. The free plan covers a small app.

1. In `cloudflare.config.ts`, change `name` (and the D1 `name`) from `starter-kit` to your app's name. If you have a domain on Cloudflare, uncomment `domains` and put it there.
2. Log in: `bunx cf login`.
3. Deploy: `bun run deploy`. The first deploy creates the Worker and the database.
4. Apply the migrations to the live database:
   ```bash
   bunx cf d1 migrations apply <your-app-name> --remote
   ```
5. Add your secrets, one at a time. Each command asks for the value:
   ```bash
   bunx cf secrets put BETTER_AUTH_SECRET
   bunx cf secrets put BETTER_AUTH_URL      # https://your-domain.com
   bunx cf secrets put APP_NAME
   bunx cf secrets put RESEND_API_KEY
   bunx cf secrets put MAIL_FROM
   ```
   Add the GitHub, Google and Stripe secrets the same way when you use them.
6. In Stripe, go to **Developers**, then **Webhooks**, and add an endpoint at `https://your-domain.com/api/stripe/webhook` with the events `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.

In production, email sign-in needs `RESEND_API_KEY`. Codes are never printed to the logs there.

## How the code is laid out

```
src/
  core/        Your product's rules. Plain TypeScript, no database or framework.
  adapters/    The outside world: D1, Resend, Stripe, Better Auth.
  app/         Pages, server actions and API routes.
  billing/     plans.ts, the one place plans are defined.
  db/          schema.ts, the database tables.
  wiring.ts    Connects core to adapters. Pages call wire().
migrations/    SQL made by `bun run db:generate`.
.claude/       Skills, agents and hooks for Claude Code.
```

`CLAUDE.md` explains the rules to Claude Code. Open the project in Claude Code and describe the feature you want. It reads the skills in `.claude/skills` and follows them.

## Secrets

`.dev.vars` holds your keys and is in `.gitignore`. Only `.dev.vars.example`, which has no real values, goes into Git. Production secrets live in Cloudflare and you set them with `bunx cf secrets put`.
