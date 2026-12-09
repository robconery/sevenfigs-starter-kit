---
name: architecture
description: The app's hexagonal-lite + CQS architecture. Load before adding a feature, a command, a query, a port, an adapter, or wiring anything together. Covers folder layout, interfaces, the no-repository rule, and the composition root.
---

# Architecture: hexagonal-lite + CQS

Goal: built for change. Swap any adapter (D1, email provider, payments, auth) without touching core.

## Layout

```
src/
  core/<feature>/        # pure TypeScript. No imports from drizzle, cloudflare:*, react, vinext, stripe, better-auth
    model.ts             # entities, value objects, domain rules (classes or pure functions)
    ports.ts             # interfaces this feature needs (Clock, IdGen, Mailer, ...)
    commands.ts          # command classes (change state)
    queries.ts           # query interfaces + read-model types (return data)
    *.spec.ts            # BDD specs next to the code, fakes only
  core/shared/ports.ts   # cross-cutting ports: Clock, IdGen, Logger
  adapters/              # driven side: implements ports
    d1/                  # Drizzle implementations of command ports and queries
    email/               # Resend mailer (logs to the console in dev when there is no key)
    stripe/              # checkout, customer portal, signed webhook
    auth/                # Better Auth setup (email one-time codes, optional GitHub/Google OAuth)
  billing/plans.ts       # plan definitions (names, prices, limits)
  db/schema.ts           # Drizzle schema (shared contract)
  app/                   # driving side: vinext routes, pages, server actions, components
  wiring.ts              # composition root: the ONLY place that creates adapters (exports wire())
```

Dependency arrows point inward only: `app → core ← adapters`. `wiring.ts` sees everything. When a feature's `commands.ts` or `queries.ts` grows past a screen, split it into a folder (`commands/<verb>.ts`).

## Commands

- Change state. Return `void` or a new id. Never return a read model.
- One class, one public method: `execute(input)`.
- Dependencies via the constructor, typed as **interfaces**.

```ts
// core/projects/commands.ts
export interface CreateProjectInput { accountId: string; name: string }

export class CreateProject {
  constructor(private readonly projects: ProjectWriter, private readonly ids: IdGen, private readonly clock: Clock) {}
  async execute(input: CreateProjectInput): Promise<string> {
    const project = Project.create(this.ids.next(), input.accountId, input.name, this.clock.now()); // rules live in model.ts
    await this.projects.add(project);
    return project.id;
  }
}
```

Domain rules live in `model.ts` and are called by commands. Keep them pure so they test without I/O.

## Queries

- Return data. No side effects. Ever.
- Defined as an interface in core; implemented directly against Drizzle in `adapters/d1`. Queries may read any tables they need, shaped for the screen.

```ts
// core/projects/queries.ts
export interface ProjectList { forAccount(accountId: string): Promise<ProjectRow[]> }
// adapters/d1/project-list.ts
export class D1ProjectList implements ProjectList { constructor(private db: Db) {} /* ... */ }
```

## No repositories

- ❌ `ProjectRepository.get/save/update/delete`, generic `Repository<T>`, base CRUD classes.
- ✅ Narrow, intention-named ports per need: `ProjectWriter.add`, `SubscriptionStore.activate`, `Mailer.sendCode`.
- A port has 1 to 3 methods and is named for what the caller wants, not for a table.
- If a port grows past about 3 methods, split it.

## Interfaces

- Every cross-boundary dependency is an `interface` in `core/<feature>/ports.ts`.
- Cross-cutting ports (`Clock`, `IdGen`, `Logger`) live in `core/shared/ports.ts`.
- Classes only depend on interfaces. No `instanceof` checks on adapters.
- Prefer composition. No inheritance hierarchies beyond `implements`.
- Third-party SDKs (Stripe, Resend, Better Auth) stay inside their adapter. Core sees a port, never the SDK's types.

## Composition root

`src/wiring.ts` builds everything per request from the Cloudflare `env`:

```ts
import { env } from "cloudflare:workers";
export function wire() {
  const db = drizzle(env.DB, { schema });
  const clock = new SystemClock();
  const ids = new RandomIdGen();
  return {
    createProject: new CreateProject(new D1ProjectWriter(db), ids, clock),
    projectList: new D1ProjectList(db),
  };
}
```

Server actions and route handlers call `wire()`, then a command or query. Nothing else creates adapters.

## Checklist for a new feature
1. Model + rules in `core/<feature>/model.ts` (tests first, see `bdd-testing`).
2. Ports in `ports.ts`.
3. Command classes in `commands.ts`, query interfaces in `queries.ts`.
4. Adapters in `adapters/d1` (see `drizzle-d1`) or the adapter folder for the technology.
5. Wire them in `wiring.ts`.
6. Route, action and UI in `app/` (see `vinext-react`).
