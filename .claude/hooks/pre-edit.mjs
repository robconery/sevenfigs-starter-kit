#!/usr/bin/env node
// PreToolUse(Edit|Write|MultiEdit|NotebookEdit): who may change which file, and where.
import path from "node:path";
import { readStdin, context, branch, repoOf, realish, matches, isTest, isUi, LEAD_ONLY, UI_SKILLS, installedSkills, loadedSkills, block } from "./lib.mjs";

const input = readStdin();
const cwd = input.cwd || process.cwd();
const target = input.tool_input?.file_path || input.tool_input?.notebook_path;
if (!target) process.exit(0);

const abs = realish(path.resolve(cwd, target));
const root = repoOf(abs);
if (!root) process.exit(0); // outside any repo (scratch files, ~/.claude memory)
const file = path.relative(realish(root), abs);

const ctx = context();
const allowMain = process.env.KIT_ALLOW_MAIN === "1";

// 1. Never on main.
if (branch(root) === "main" && !allowMain)
  block(`⛔ main is the trunk: no edits on it. Branch first (git switch -c sprint/NN-name or chore/<what>). The human can override with KIT_ALLOW_MAIN=1.`);

// 2. Lead-only files.
if (LEAD_ONLY.includes(file) && ctx.role !== "lead")
  block(`⛔ ${file} belongs to the lead. Put it in your report as DECISION: <type> · <what> · why.`);

// 3. Roles.
switch (ctx.role) {
  case "reviewer":
    block("⛔ Reviewers never edit. Report findings as FINDING: 🔴|🟡|⚪ · file:line · what · why.");
  case "tester":
    if (!isTest(file) && !file.startsWith("test/"))
      block(`⛔ Testers write tests, fakes and builders only (*.spec.ts, test/**). ${file} is app code.`);
    break;
  case "builder":
  case "architect":
    if (isTest(file) || file.startsWith("test/"))
      block(`⛔ ${ctx.role}s never edit tests. A wrong test? Say so in your report as QUESTION: <test> · <why it's wrong>.`);
    if (ctx.role === "builder" && ctx.owns.length && !matches(file, ctx.owns))
      block(`⛔ ${file} is outside your slice (${ctx.owns.join(", ")}). Shared file needs a change? Report it as DECISION: architecture · <change> · why.`);
    break;
}

// 4. UI files need the installed design skills loaded first (UI_SKILLS in lib.mjs).
if (isUi(file) && ctx.role !== "tester") {
  const required = installedSkills(root, UI_SKILLS);
  const skills = loadedSkills(input.transcript_path);
  const missing = required.filter((s) => !skills.has(s));
  if (missing.length) block(`⛔ ${file} is UI. Load ${missing.map((s) => `\`${s}\``).join(" + ")} with the Skill tool first, then retry.`);
}
process.exit(0);
