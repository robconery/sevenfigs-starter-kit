# Building with Claude Code

The `.claude/` folder teaches [Claude Code](https://claude.com/claude-code) how this project is built, so it adds features the same way every time: ports in core, adapters outside, specs first, decisions logged. Open the project in Claude Code and describe the feature you want.

## What Claude reads

- **`CLAUDE.md`** at the root holds the stack, the commands, the layout and the rules. Claude reads it at the start of every session.
- **Skills** in `.claude/skills/`. Each one is a short guide Claude loads before it works in that area.

| Skill | Claude loads it when |
| --- | --- |
| `pm` | A task starts or ends, or something is decided. It keeps `docs/spec.md`, `docs/plan.md` and `docs/decisions.md` current |
| `product-design` | You discuss the spec or start a feature. It looks for small touches people will like |
| `architecture` | Adding a feature, command, query, port, adapter or wiring |
| `bdd-testing` | Writing or changing a test |
| `vinext-react` | Building routes, pages, server actions or client components |
| `drizzle-d1` | Changing the schema, writing migrations or D1 adapters |
| `cloudflare` | Touching bindings, secrets, `cloudflare.config.ts` or deploys |
| `orchestrator` | Only when you say go. It runs the sprint plan in `docs/plan.md` with the agents below |

## Hooks

The hooks in `.claude/hooks/` run around Claude's tool calls and enforce the rules. They keep secrets out of commits, and check that the right skill is loaded for the work. When a hook blocks Claude, the message says why. Fix the cause rather than working around it.

For UI work, the edit hook asks for the design skills listed in `UI_SKILLS` in `.claude/hooks/lib.mjs`, if you have them installed. Edit that list to match the skills you use.

Turn on the matching Git hooks once per clone:

```bash
node .claude/bin/kit install
```

## Agents and councils

For bigger pieces of work, the kit has a sprint team in `.claude/agents/`:

| Agent | Job |
| --- | --- |
| `architect` | Writes the ports, types, schema and stubs for a sprint. Never writes behaviour |
| `tester` | Writes failing given/when/then specs from the acceptance criteria |
| `builder` | Makes one slice's failing specs pass, inside the files it owns |
| `reviewer` | Reviews a sprint's diff through one lens: security, performance, quality or design |

`.claude/bin/kit` starts each agent as a headless Claude Code session in its own worktree and tracks the work as GitHub issues. Run `node .claude/bin/kit` with no arguments to see every command. It needs Node 22+, Git, the GitHub CLI (`gh`), Bun and Claude Code.

There are also four review councils. Ask for one by name ("run the security council on this branch") and you get a review where every finding comes with a repro:

- `security-council`: access control, injection, secrets, webhooks, rate limits
- `performance-council`: N+1 queries, caching, unbounded queries, indexes
- `quality-council`: misleading names, tests that can't fail, error handling
- `chaos-council`: time zones, numbers, Unicode, boundaries, outside services failing

Their checklists are in `.claude/councils/` and the three reviewer voices in `.claude/members/`.

## A good first prompt

> Run the idea pipeline.

It interviews you, tests the idea and writes `docs/spec.md` and `docs/plan.md` for you. See [Start with your idea](idea-pipeline.md). Already know exactly what you're building? Skip it:

> Read CLAUDE.md. I'm building a tool that lets freelancers send invoices. Write docs/spec.md with me, then plan the first sprint: create an invoice, list my invoices, mark one paid.

## Make it yours

Everything in `.claude/` is plain Markdown and small scripts. Change the rules to match how you work, and Claude follows the new ones next session.
