#!/usr/bin/env node
// PreToolUse(Bash): commands nobody runs unattended, and commands only the lead runs.
import { readStdin, context, branch, block } from "./lib.mjs";

const input = readStdin();
const cmd = String(input.tool_input?.command ?? "");
const cwd = input.cwd || process.cwd();
const ctx = context();
const lead = ctx.role === "lead";
const has = (re) => re.test(cmd);

// Deploys and remote D1: the lead may; agents never.
if (!lead && (has(/\b(wrangler|cf|vinext|vinext-cloudflare)\s+(deploy|publish)\b/) || has(/\b(npm|pnpm|bun)\s+(run\s+)?deploy\b/)))
  block("⛔ Deploys are the lead's. Post 🛑 and stop.");
if (!lead && (has(/\bd1\b.*--remote\b/) || has(/--remote\b.*\bd1\b/)))
  block("⛔ Remote D1 is production data (lead only). Use the local database (bun run db:local).");
if (has(/\b(secret\s+(put|bulk|delete)|wrangler\s+login|cf\s+auth)\b/))
  block("⛔ Secrets and logins are for the human to do (halt trigger 3).");
if (has(/--no-verify\b/) || has(/\bcore\.hooksPath\b/))
  block("⛔ Git hooks are the gate. No --no-verify, no changing core.hooksPath.");
if (has(/\bgit\s+push\b.*(\s--force(?!-with-lease)\b|\s-f\b)/))
  block("⛔ No force pushes. Use --force-with-lease on your own branch if you must.");
if (has(/\bgit\s+push\b.*\bmain\b/) && !lead)
  block("⛔ Only the lead pushes main, after the sprint gate.");

// Never commit on main (merges are how main moves).
if (has(/\bgit\s+commit\b/) && branch(cwd) === "main" && process.env.KIT_ALLOW_MAIN !== "1")
  block("⛔ No commits on main. Branch first; main only moves by `git merge --no-ff` after the gate. (Override for your own session: KIT_ALLOW_MAIN=1.)");

if (!lead) {
  // GitHub is the hooks' job for agents: they report lines, hooks post and flip labels.
  const ghRead = has(/\bgh\s+(issue|pr)\s+(view|list|diff|checks|status)\b/)
    || (has(/\bgh\s+api\b/) && !has(/\s(-X|--method)\s*(POST|PATCH|PUT|DELETE)\b|\s(-f|-F|--field|--raw-field|--input)\b/));
  if (has(/\bgh\s+(issue|pr|label|api|release|repo)\b/) && !ghRead)
    block("⛔ Agents don't write to GitHub. End your turn with DECISION: / DELIGHT: / QUESTION: / FINDING: lines and the hooks post them.");
  if (has(/\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f|checkout\s+--\s+\.|restore\s+\.)/))
    block("⛔ Destructive git is the lead's call. Ask in your report.");
  if (has(/\bgit\s+(merge|rebase)\b/) && ctx.role !== "builder")
    block("⛔ Merging is the lead's job.");
  if (ctx.role === "reviewer" && has(/\bgit\s+(commit|push|add)\b/))
    block("⛔ Reviewers never commit.");
  // The edit hook guards Edit/Write; this closes the shell side (heredocs, tee, sed -i, cp/mv into tests).
  const testPath = String.raw`\S*(\.(spec|test)\.[cm]?[jt]sx?|\btest/|__tests__/)`;
  if ((ctx.role === "builder" || ctx.role === "architect") &&
      (new RegExp(String.raw`(>>?|\btee\b(\s+-a)?)\s*['"]?` + testPath).test(cmd) || new RegExp(String.raw`\b(sed\s+-i|cp|mv)\b.*\s['"]?` + testPath).test(cmd)))
    block(`⛔ ${ctx.role}s never write tests, by editor or by shell. A test is missing or wrong? Say so in your report as QUESTION: <test> · <why>.`);
  if (has(/\bkit\s+(spawn|send)\b/) || has(/\bclaude\s+(-p|--print)\b/))
    block("⛔ Agents don't start agents. Ask the lead.");
}
process.exit(0);
