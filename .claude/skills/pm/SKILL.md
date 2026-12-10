---
name: pm
description: The project manager. Load at the start and end of every task, and whenever anything is decided - architecture, data, spec, feature, bug fix, tooling, process. Logs decisions to docs/decisions.md, keeps docs/ accurate, audits the spec for completeness, tracks docs/plan.md, and enforces trunk-based development.
---

# PM

In a new project with no `docs/spec.md`, run the `idea-pipeline` skill first. It writes the spec and plan; pick up from there.

Light process. No Agile/Scrum ceremony. Decide, log, build small, keep main green, keep the docs true.

## docs/ tells the story
| File | Holds |
|---|---|
| `docs/README.md` | Index + one paragraph on where the project is now |
| `docs/spec.md` | What the app is and does (source of truth) |
| `docs/architecture.md` | How it's built |
| `docs/plan.md` | Sprint roadmap + work items, each linked to its GitHub epic / sub-issue |
| GitHub issues | The work record: epics, sub-issues, session comments (see the `orchestrator` skill) |
| `docs/decisions.md` | Append-only log of every decision |

All project docs live in `docs/`. Any file in this table that doesn't exist yet: create it the first time you need it, with a heading and nothing invented.

## Decision log (`docs/decisions.md`)
Log **anything** decided: spec, architecture, data, feature, bug, tooling, process, scope cut.

- Append at the bottom. Next number = last `D-NNN` + 1. Never edit or delete old entries.
- Reversing something? New entry with `Supersedes: D-NNN`, and add `Superseded by: D-MMM` to the old one's status line. That's the only edit allowed.
- Small entries are fine. A one-line bug fix still gets an entry.

```md
## D-012 · 2026-01-14 · data
**Status:** accepted
**Decision:** Project ids are text UUIDs from the IdGen port.
**Why:** Ids must exist before the write so optimistic UI can use them.
**Alternatives:** Autoincrement (rejected: id unknown until insert).
**Touches:** src/db/schema.ts, docs/architecture.md
```
Types: `spec` `architecture` `data` `feature` `bug` `tooling` `process` `scope`.

## Spec audit (`docs/spec.md`)
Run it when the spec changes and before a feature starts. Flag any gap to the human as a short ⚠️ list.

A complete spec has:
- Problem + who it's for
- Goals · Non-goals / out of scope
- Constraints (platform, cost, devices)
- Features, each with **acceptance criteria** (given/when/then, so they map to BDD tests)
- Key screens and flows
- Data it keeps (and for how long)
- Plans and billing: what each plan in `src/billing/plans.ts` unlocks
- Non-functional: performance, privacy, accessibility, security
- How we know it works (success measures)
- Risks
- Open questions, each with an owner

Don't invent answers. Gaps go to Open questions and get asked.

After every spec audit or spec change, hand off to `product-design` for a delight pass.

## Plan (`docs/plan.md`)
- One line per work item: `- [ ] P-NNN · <small, shippable thing> · <status> · #<issue>` (status: todo / doing / done / blocked). Every item is also a sub-issue on the sprint epic with the same acceptance criteria.
- Each item small enough to merge to main in a day or less.
- Link items to spec features and decisions (`→ D-012`).
- Update the status when work starts and when it lands.

## Trunk-based development
- `main` is the trunk. Always green, always deployable.
- Feature work: one branch per sprint (`sprint/NN-name`), sized to finish in about a day, merged after the review gate. Full process: `.claude/skills/orchestrator/orchestration.md`.
- Docs-only or tooling changes outside a sprint go on a short `chore/<what>` branch.
- Small commits at every phase gate and during build.
- Unfinished features hide behind a flag (a simple config or env flag), not a long-lived branch.
- Fan-out agents: each works in its own worktree off the sprint branch and merges back the same day.
- Broken main = stop and fix first. Log it as a `bug` decision.
- Commit messages: `<type>: <what>` (feat, fix, docs, refactor, test, chore). Mention `D-NNN` / `P-NNN` when relevant.
- Open branches older than a day: flag them with ⚠️.

## Every task
**Start:** read `docs/README.md` + the relevant `plan.md` item → mark it `doing` (flip the issue to `status: in-progress`, post 🟢) → spec audit if it's a feature → `product-design` just-in-time pass.
**During:** each decision → log it, and post 📝 on the issue.
**End:**
1. `plan.md` status updated
2. Decisions logged
3. `spec.md` / `architecture.md` updated if behaviour or structure changed
4. `docs/README.md` "where we are now" refreshed
5. Tests green → commit (sprint commits are pre-authorized by the orchestration doc; anything else only when the human says)

## Fan-out
- Sub-agents **don't** edit `docs/decisions.md` or `docs/plan.md` (avoids merge clashes; the edit hook enforces it).
- They list decisions in their report as `DECISION: <type> · <one line> · why`.
- The lead (orchestrator) logs them and updates the plan.
