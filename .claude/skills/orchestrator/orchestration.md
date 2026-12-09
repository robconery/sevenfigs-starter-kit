# Orchestration

How the app gets built. **Hard gate:** all development follows this. No skipped phases. Nothing merges to `main` without passing the gate (`kit gate`).

The app is built as a series of **sprints**. One sprint = one epic issue = one branch = one PR = one shippable slice. The human says go once; the whole roadmap runs without them unless something halts it.

**GitHub is the work record.** `docs/` is the truth about the product (spec, architecture, decisions). Issues are the truth about the work (who did what, when, why, what failed). The repo is the `origin` remote (`<owner>/<repo>`).

## Roles (each is a separate agent)
| Role | Who | Does | Never |
|---|---|---|---|
| 🎼 Orchestrator | lead session (the human's Claude Code session), `orchestrator` skill | runs the roadmap, spawns agents with `kit spawn`, creates epics/sub-issues, merges, owns `decisions.md` + `plan.md` | writes feature code or tests |
| 📋 PM | `pm` skill | sprint scope, spec audit, docs, decision log | |
| ✨ Designer | `product-design` skill | delight pass on sprint scope | |
| 📐 Architect | agent | contracts: ports, schema, types, slice map | implements |
| 🧪 Tester | agent | failing BDD tests from acceptance criteria | writes app code |
| 🔨 Builders | 1 to 4 agents | make the tests pass, one slice each | edit tests |
| 🔍 Reviewers | up to 4 agents | security, performance, quality, design (per sprint) | fix code |
| 🚪 Gate | `kit gate` (a script, not an agent) | deterministic acceptance check on the sprint branch | |

Agent definitions live in `.claude/agents/` (architect, tester, builder, reviewer). Each one runs as a headless Claude Code session (`claude -p --agent <role>`) in its own worktree, started by `kit spawn`. Its output streams to `.git/kit/agents/<name>.log`; `kit report` shows its final message and `kit send` resumes the same session for a follow-up. The human can open any agent interactively with `claude --resume <session>` (the id is in `kit spawn`'s output).

Tester and builder are never the same agent.

Autonomous: the human doesn't approve sprints, issues, or merges. The orchestrator decides, logs it, and moves on. It stops only on the halt triggers below.

## Issues and labels

### Shape
- **Epic** (`type: epic`): one per sprint, titled `S<NN> · <name>`. Body = the sprint doc (template below). Open from kickoff to close.
- **Sub-issues**: one per work item (`P-NNN`), attached to the epic as native GitHub sub-issues. Title `P-NNN · <small shippable thing>`. Body = goal + **acceptance criteria in given/when/then** + files touched. No criteria = not `status: ready`.
- Every issue carries exactly one `type:` label (`epic`, `feature`, `bug`, `chore`, `delight`), exactly one `status:` label, and any `area:` labels that fit (`area: ui` means load the design skills).

### Status state machine (exactly one at a time)
```
ready → in-progress → in-review → (closed)
                 ↘ changes-requested → in-progress
                 ↘ blocked / needs-human → in-progress
anything → halted 🛑 (build stops)
```
| Label | Set when | Cleared when |
|---|---|---|
| `status: ready` | groomed with acceptance criteria | a session picks it up |
| `status: in-progress` | a session owns it; the 🟢 start comment names the session | work lands or parks |
| `status: in-review` | the agent's Stop gate went green (hook sets it) | pass → close · fail → changes-requested |
| `status: changes-requested` | a reviewer posted 🔴/🟡 findings | builder posts 🔁 fixed |
| `status: blocked` | waits on another issue (link it), or a Stop gate gave up | that issue closes / the lead steers |
| `status: needs-human` | a question only the human can answer | the human replies; the lead posts ✅ resolved |
| `status: halted` | a halt trigger fired | the human decides |

The orchestrator **closes** sub-issues when their slice is merged into the sprint branch and tests are green, and closes the epic when the gate passes and the PR merges. The human never has to touch a label, but may.

### Comment protocol (every session, every issue it touches)
Every agent comment starts with `🤖`. Short. Bullets. Facts, not prose.

| Comment | Who | When | Contains |
|---|---|---|---|
| 🟢 **Session start** | any agent | on pickup | date, role, branch/worktree |
| 📝 **Decision** | orchestrator | when logged | `D-NNN` number + the one-line decision + why (mirrors `decisions.md`) |
| ❓ **Question** | any agent | can't proceed without the human | the question, the options, what the agent would pick and why → `status: needs-human` |
| ✅ **Resolved** | orchestrator | the human replied | the answer, the `D-NNN` it became |
| 🔴 **Review failed** | reviewer (via Stop hook) | findings exist | each finding with severity + file:line + why → `status: changes-requested` |
| 🔁 **Fixed** | builder | after fixing | commit sha per finding, what changed |
| 🏁 **Session end** | any agent | on handoff/finish | shipped (commits), test count, left undone, anything odd |
| 🛑 **Halted** | orchestrator | halt trigger | what fired, the evidence, how it got in, what the human must decide |

Agents never call `gh` to write. Their **hooks** post 🟢 (SessionStart), 🏁 / ❓ / 📝 / 🔴 (Stop, from the agent's report lines) and flip status labels. The orchestrator posts on the epic with `kit comment`. If it isn't on the issue, it didn't happen.

### Mechanics (`kit`, a wrapper over `gh`, `git worktree` and `claude -p`)
```sh
kit epic "S00 · Skeleton" body.md                          # → epic number (type: epic, status: ready)
kit sub 1 "P-001 · Health route" body.md --type chore --area infra   # creates + attaches as a sub-issue
kit status 14 in-progress                                  # exactly one status: label
kit close 14                                               # close it
kit comment 1 "🟢 Session start ..."                        # 🤖 prefix added
kit spawn builder s00-infra --issues 13,14 --epic 1 --owns 'src/adapters/**' -- "Make S00 slice A green"
kit ps                                                     # running / done, Stop gate state, log path
kit wait s00-infra                                         # block until it finishes (--any: first of several)
kit report s00-infra                                       # its final message: report lines + ≤5 bullets
kit send s00-infra "..."                                   # follow-up turn in the same session
kit merge s00-infra                                        # merge slice/s00-infra, stop the agent, drop the worktree
kit gate                                                   # the sprint gate
```
Set `KIT_NO_GH=1` to dry-run every GitHub call (prints what it would do).

## Watching it (`kit ps`)
`kit ps` lists every agent: running or done, its Stop gate state (working, red 2/3, green, question, findings, pass, gave up; set by the hooks in `.git/kit/gates.json`) and its log. `tail -f` the log to follow one live (stream-json).

## Hooks (the deterministic layer)
Rules a prompt can forget, a hook can't. Everything below runs as code (`.claude/hooks/`, `.claude/githooks/`), in every session, lead and agents alike. Role, issues and owned files come from the agent's `KIT_*` env vars (`KIT_ROLE`, `KIT_NAME`, `KIT_ISSUES`, `KIT_EPIC`, `KIT_OWNS`, `KIT_LENS`, `KIT_BASE`), set by `kit spawn` on the `claude` process. An agent can't change them: hooks run in that process, not in the agent's shell.

| Hook | Enforces |
|---|---|
| SessionStart | tells the session its role, issues and slice; agents' issues → `in-progress` + 🟢 comment |
| PreToolUse · edits | no edits on `main` · `decisions.md`/`plan.md` lead-only · testers: tests only · builders/architect: no tests · builders: owned globs only · reviewers: no edits · UI files need the installed `UI_SKILLS` loaded |
| PreToolUse · Bash | no deploys, remote D1, secrets, logins, `--no-verify`, force pushes, commits on main · agents: no `gh` writes, no destructive git, no merges (builders may rebase), no spawning agents |
| Stop | the role's gate must be green before the turn ends (clean tree, typecheck, slice tests green / specs red for the right reason / findings reported); 3 tries, then `status: blocked` + 🔴. Green → 🏁 / ❓ / 📝 / review table posted, labels flipped |
| git `pre-commit` | no commits on `main` (merges only), no `.env`/`.dev.vars`, no secret-looking strings |
| git `commit-msg` | `<type>: <what>`, and `(#N)` on sprint/slice/wave branches |
| git `pre-push` | typecheck + tests; pushing `main` runs `kit gate` |

The human can override the main guard with `KIT_ALLOW_MAIN=1`. Agents can't: `kit spawn` strips it from their env.

## Sprint lifecycle

### 0. Kickoff
- Orchestrator reads `plan.md`, picks the next sprint whose **Needs** are done.
- Branch from `main`: `sprint/NN-short-name`. Push it.
- Epic: create it if `plan.md` has no link yet; otherwise reuse. Flip to `status: in-progress`, post 🟢.
- Write the epic link into `plan.md`.

### 1. Spec
- PM scopes the sprint from `plan.md` + `spec.md` to what one sprint can finish. Spec audit on the features in scope.
- Designer runs a delight pass (0 to 3 ✨, each becomes a `type: delight` sub-issue).
- One sub-issue per work item with given/when/then criteria, attached to the epic, `status: ready`. `plan.md` gets the `P-NNN` lines.
- Open question → orchestrator decides, logs `D-NNN`, posts 📝. Only a halt trigger reaches the human.
- Gate: every sub-issue has acceptance criteria. Commit `docs: S<NN> spec (#epic)`.

### 2. Contracts
- Architect writes what builders and tester share: `ports.ts`, read-model types, `schema.ts` + migration (`bun run db:generate`), route/action signatures, `wiring.ts` stubs.
- Writes the **slice map** (`docs/slices/S<NN>.md`, copied into the epic body): which builder owns which files and which sub-issues. No file in two slices.
- Gate: `bun run typecheck` passes. Commit `feat: S<NN> contracts (#epic)`.

### 3. Tests (red)
- Tester writes BDD specs (`bdd-testing`) from the sub-issues' criteria against the contracts. Fakes + builders included.
- Gate: tests compile and **fail for the right reason** (not implemented). Commit `test: S<NN> specs (red) (#epic)`.

### 4. Build (fan-out)
- Any `area: ui` slice: the builder loads the design skills before writing UI.
- One builder per slice, `kit spawn builder ...` from the sprint branch: own worktree (`../<repo>.wt/<name>`, branch `slice/<name>`), own headless session, in parallel (max 4). Commit small and often; commits mention `#<sub-issue>`.
- A test looks wrong? The builder reports `QUESTION:`; the lead sends it to the tester. Builders never edit tests.
- Builders report `DECISION:` / `DELIGHT:` lines; the orchestrator logs them and posts 📝.
- Done = the builder's Stop gate is green → hook posts 🏁 and flips the sub-issue to `in-review` → orchestrator reads it with `kit report` → `kit merge`s the slice into the sprint branch. Wait with `kit wait` (`kit wait --any` merges slices as they land).
- Dependent slices run in order, not in parallel.

### 5. Integrate
- On the sprint branch: `bun run db:local && bun run typecheck && bun run lint && bun run test && bun run build`.
- Smoke-run the app (`bun run dev`) at phone and desktop size and check the sprint's features by hand: sign in with an email code (the code prints to the console without a Resend key), and run any billing change through Stripe test mode.
- Gate: all green. Commit fixes. Open the PR: `S<NN> · <name>`, body links the epic (don't use `Closes #<epic>`; the orchestrator closes it explicitly after the gate).

### 6. Review
Reviewers run in parallel on the sprint diff (`git diff main...HEAD`):
`kit spawn reviewer s<NN>-<lens> --lens <lens> --epic <N> --issues <sub-issues> -- "Review S<NN>"`, one session each. Their Stop hook posts the findings table on the epic.
- **Security:** auth and ownership checks on every server action and route, input validation, the Stripe webhook verifies its signature on the raw body and is idempotent, rate limits on sign-in codes, secrets only in `.dev.vars` / Worker secrets, nothing secret in logs, OWASP Top 10 (hunt list: `.claude/councils/security.md`).
- **Performance and scale:** query indexes, N+1, D1 batching, client vs server split, bundle size, Worker CPU, the budgets below (hunt list: `.claude/councils/performance.md`).
- **Design:** loads the design skills, screenshots every changed screen at phone and desktop size, judges against them. "Fine" is a 🔴. (Skipped when the sprint touched no UI.)
- **Quality and changeability:** `architecture` rules (interfaces, CQS, no repositories, core is pure), test quality (one assertion, BDD), naming, dead code, accessibility (hunt list: `.claude/councils/quality.md`).

Each finding: 🔴 blocker / 🟡 should / ⚪ nit, as a `FINDING:` line with file:line. The hook posts them as 🔴 **Review failed** on the epic and flips the reviewed sub-issues to `changes-requested` on any 🔴.
- 🔴 must be fixed. 🟡 fixed or logged as a decision with a reason. ⚪ optional.
- Fixes → builders (🔁 on the issue) → re-run phase 5 → reviewers re-check.
- Max 3 review rounds. Still 🔴? **Halt.**
- For a deeper look, the lead can also run the councils (`security-council`, `performance-council`, `quality-council`, `chaos-council` agents) on the diff.

### 6½. Gate (`kit gate`)
The gate is a script, not an agent: same verdict every time. Run it on the final sprint commit.
- `bun run typecheck`, `lint`, `test`, `build` green · `budget` too if `package.json` has one · `bun audit` clean of high/critical.
- `src/core` has no I/O imports · no `*Repository` · no secret-looking strings in the diff · `src/` changes come with test changes.
- Judgement calls (input validation on every action, no raw SQL from user text, security headers) belong to the phase 6 security reviewer.
- The orchestrator posts the gate's output on the epic as 🚪 **Gate passed** or 🔴 **Gate failed**.
- Failed: one fix round via phase 4/5, then re-run. If the security reviewer found something that *shouldn't have been possible* (a secret committed, an injection path, auth bypass, data exposure): **halt**.

### 7. Close
- PM updates `spec.md`, `architecture.md` (what now exists), `plan.md` (sprint `done`, items `done`), `docs/README.md` "where we are now".
- Orchestrator logs all decisions, fills the epic's **Outcome** + **Retro** (kept / changed / learned, 3 bullets), posts 🏁 on the epic with: shipped, slipped, test count, review rounds, gate result.
- `kit merge` anything left, `git worktree prune`, and check `kit ps` shows no agents still running for the sprint.
- Merge the PR to `main` with `--no-ff`, tag `sprint-NN`, delete the branch. Close the epic.
- Straight on to the next sprint. Report to the human in ≤8 bullets only at the end of the roadmap or on a halt.

## Halt triggers (the only reasons to stop and wait for the human)
Post 🛑 **Halted** on the epic, flip it to `status: halted`, stop all agents, leave the branch pushed and unmerged.
1. The security reviewer finds a secret in the repo, an injection path, an auth bypass, or user data exposure.
2. A 🔴 survives 3 review rounds.
3. It needs something only the human can do: `cf auth login`, a secret or API key (Stripe, Resend, OAuth), an account, money, a remote resource, a GitHub remote.
4. An action would touch remote or production data destructively.
5. Two spec statements contradict and either choice would be costly to reverse.

Anything else: decide, log, post 📝, keep going.

`status: needs-human` without a halt: ask on the issue, park that sub-issue, keep working on everything else. If the sprint can't close without the answer, it becomes a halt.

## Parallel sprints (waves)
Sprints run in the **waves** listed in `plan.md`. A wave's sprints share one phase 1 + phase 2: the PM scopes all of them, then **one architect writes every contract in the wave** (schema, migrations, ports, wiring stubs) on a `wave/N` branch. Shared files are written once, before anyone builds; that is what makes parallel work safe.
- Each sprint then branches off `wave/N` (`sprint/NN-name`) and runs phases 3 to 6½ on its own, in parallel with its wave-mates.
- Close: merge the sprints into `main` one at a time (`--no-ff`), re-running `bun run typecheck && bun run test` after each.
- A builder that needs a shared file changed reports it; the orchestrator changes it on `wave/N` and rebases the sprints.
- One sprint needs another's output inside a wave = the wave is wrong. Move the item to the next wave and log it.

## Budgets
Starting numbers. Changing one is a decision.
- Click or tap → visible feedback < 100 ms (optimistic UI where it fits).
- Any page: client JS < 150 KB as served (brotli); LCP < 2.5 s on a mid-range phone on 4G.
- Worker request CPU p95 < 10 ms. D1 queries index-backed, ≤ 3 per request.
- Every acceptance criterion has a test. Core stays free of I/O imports.
- Every command and route handler logs through the `Logger` port. No secrets or personal data in logs.

## Branches and commits
- `main` always green and deployable. Only the orchestrator merges to it, only after 6½ passes.
- Sprint branches are short-lived and pushed; size sprints to finish within about a day.
- Commit at every phase gate plus small commits during build. `<type>: <what> (#issue)` (feat, fix, test, docs, refactor, chore).
- Commits, pushes, PRs and merges to `main` are pre-authorized by this doc.
- No CI by default. The hooks + `kit gate` are the CI. (Adding GitHub Actions is a sprint item when it earns its keep.)
- Deploys happen only in sprints that list them in scope, only by the lead with `bun run deploy`, and never without the human's `cf auth login` (halt trigger 3).

## Epic body template
```md
**Goal:** one sentence. **Branch:** `sprint/NN-name` · **PR:** #...
## Scope
- [ ] #12 P-001 · ... (sub-issues; GitHub renders progress)
- ✨ Delights: #...
## Out of scope
## Dependencies
Needs: S<NN> · Parallel with: none
## Contracts
## Slice map
| Slice | Builder | Sub-issues | Owns files |
## Review findings
| # | Reviewer | Sev | Finding | Resolution |
## Gate
## Outcome
## Retro
- Kept · Changed · Learned
```
