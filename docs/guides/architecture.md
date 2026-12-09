# How the code is built

The kit keeps your product's rules apart from the database, the framework and the services it talks to. You can test the rules in milliseconds with no database, and swap a service without touching them.

```mermaid
flowchart LR
  P["src/app<br/>pages, actions, routes"] --> W["src/wiring.ts<br/>wire()"]
  W --> C["src/core<br/>commands and queries"]
  W --> A["src/adapters<br/>D1, Resend, Stripe, Better Auth"]
  A -. implements .-> Ports["ports in src/core"]
  C --> Ports
```

## The folders

| Folder | What lives there | May import |
| --- | --- | --- |
| `src/core/<feature>/` | Your rules: `model.ts`, `ports.ts`, `commands.ts`, `queries.ts` and `*.spec.ts` | Only other files in `src/core` |
| `src/adapters/<tech>/` | Code that talks to the outside world and implements core's ports | Core, plus the library it wraps |
| `src/wiring.ts` | The one place adapters are created and handed to core | Everything |
| `src/app/` | Pages, server actions and API routes. They call `wire()`, then a command or query | Core types and `wire()` |
| `src/db/schema.ts` | The Drizzle tables | Drizzle |

ESLint enforces the core rule. If a file in `src/core` imports Drizzle, React, Cloudflare, the framework, Node built-ins or anything outside core, `bun run lint` fails and tells you why.

## The rules

- **Depend on ports, not adapters.** A port is a small interface in core, named for what the caller needs. `Users` has `rename` and `delete` because the account page needs those two things.
- **Commands and queries are separate.** A command changes state and returns nothing, an id or a small result. A query returns data and changes nothing.
- **No repository pattern.** There is no generic `UserRepository` with twenty methods. Each port has the few methods its callers use.
- **One composition root.** `wire()` in `src/wiring.ts` is the only place that picks adapters. Pages never create an adapter themselves.

## An example: deleting an account

`src/core/account/commands.ts`:

```ts
export class DeleteAccount {
  constructor(private readonly d: { users: Users; subscriptions: Subscriptions; gateway: PaymentGateway | null }) {}

  async execute(input: { userId: string }): Promise<void> {
    const record = await this.d.subscriptions.forUser(input.userId);
    const subscriptionId = record?.status !== "canceled" ? record?.stripeSubscriptionId : null;
    if (subscriptionId && this.d.gateway) await this.d.gateway.cancelNow(subscriptionId);
    await this.d.users.delete(input.userId);
  }
}
```

The command knows nothing about D1 or Stripe's API. `wire()` gives it `D1Users`, `D1Subscriptions` and `StripeGateway`. The spec in `src/core/account/account.spec.ts` gives it fakes from `src/core/testing/fakes.ts` and checks that a live subscription is cancelled before the user is deleted.

## Adding a feature

1. Write the rules in `src/core/<feature>/`: a model, the ports it needs, and the commands and queries.
2. Write specs next to them in given/when/then style, one assertion per test, using fakes.
3. If it needs a table, add it to `src/db/schema.ts` and run `bun run db:generate`.
4. Write the adapter in `src/adapters/d1/` (or wherever it belongs) that implements the port.
5. Connect it in `wire()`.
6. Build the page or action in `src/app/` that calls it.
7. Run `bun run check`.

Claude Code knows these steps. The `architecture`, `bdd-testing` and `drizzle-d1` skills in `.claude/skills/` spell them out in detail. See [Building with Claude Code](claude-code.md).

## Tests

```bash
bun run test        # once
bun run test:watch  # while you work
```

Use `bun run test`, which runs Vitest. `bun test` runs Bun's own test runner instead.
