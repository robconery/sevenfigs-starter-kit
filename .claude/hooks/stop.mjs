#!/usr/bin/env node
// Stop: an agent's turn ends only when its role's gate is green. Then the hook does the
// GitHub work: 🏁 / 📝 / ❓ / 🔴 comments and status labels, from the agent's report lines.
// After 3 blocked stops in a row it lets go, marks the issues blocked and tells GitHub.
// The lead's own session (no KIT_ROLE) is never gated.
import { createHash } from "node:crypto";
import path from "node:path";
import { readStdin, context, sh, git, branch, loadState, saveState, setStatus, comment, lastAssistantText, reportLines, block, setGate } from "./lib.mjs";

const MAX_BLOCKS = 3;
const input = readStdin();
const cwd = input.cwd || process.cwd();
const ctx = context();
if (ctx.role === "lead") process.exit(0);

// Claude Code hands the final message to the hook; the transcript can lag behind it.
const text = [input.last_assistant_message, lastAssistantText(input.transcript_path)].filter(Boolean).join("\n");
const lines = (tag) => reportLines(text, tag);
const decisions = lines("DECISION"), delights = lines("DELIGHT"), questions = lines("QUESTION"), findings = lines("FINDING");
const passed = /^\s*RESULT:\s*pass\b/im.test(text);

const state = loadState(cwd, `stop-${input.session_id}`);
const run = (args) => sh("bun", ["run", "--silent", ...args], { cwd });
const tail = (s, n = 60) => s.trim().split("\n").slice(-n).join("\n");

// ---- the gate for this role -------------------------------------------------
const problems = [];
const dirty = git(cwd, "status", "--porcelain");
const testCount = (out) => /Tests\s+(.+?)\s*\(/.exec(out)?.[1] ?? null;
let tests = null;

if (questions.length && ctx.role !== "reviewer") {
  // Stuck on something only the human or the lead can answer: let it stop, the hook posts ❓.
} else if (ctx.role === "reviewer") {
  if (!findings.length && !passed) problems.push("End your review with FINDING: 🔴|🟡|⚪ · file:line · what · why lines, or RESULT: pass.");
} else {
  if (dirty) problems.push(`Uncommitted changes. Commit them: \`<type>: <what> (#${ctx.issues[0] ?? "issue"})\`.\n${dirty}`);
  const tc = run(["typecheck"]);
  if (tc.code !== 0) problems.push(`bun run typecheck failed:\n${tail(tc.out)}`);
  if (ctx.role === "builder") {
    // Only this slice's tests: other slices' specs are still red by design.
    const base = ctx.base ? git(cwd, "merge-base", "HEAD", ctx.base) : "";
    const mine = base ? git(cwd, "diff", "--name-only", `${base}...HEAD`).split("\n").filter((f) => f.startsWith("src/")) : [];
    if (!mine.length) problems.push("No committed changes under src/ in your slice yet.");
    else {
      // Specs inside the slice's owned globs; `vitest related` would also pull in other
      // slices' red specs that merely import this slice's files.
      const specs = ctx.owns.length
        ? git(cwd, "ls-files", "src").split("\n").filter((f) => /\.spec\.tsx?$/.test(f) && ctx.owns.some((g) => path.matchesGlob(f, g) || path.matchesGlob(f.replace(/\.spec(\.tsx?)$/, "$1"), g)))
        : [];
      const t = specs.length
        ? run(["vitest", "run", ...specs])
        : run(["vitest", "related", "--run", "--passWithNoTests", ...mine]);
      tests = testCount(t.out);
      if (t.code !== 0) problems.push(`Your slice's tests fail:\n${tail(t.out)}`);
    }
  }
  if (ctx.role === "tester") {
    const t = run(["test"]);
    tests = testCount(t.out);
    if (ctx.lens === "green") {
      // Specs written after the build: they must pass against the code that's there.
      if (t.code !== 0) problems.push(`Specs fail. Written after the build, they must pass (a real bug? say so as QUESTION: <spec> · <bug>):\n${tail(t.out)}`);
    } else {
      if (t.code === 0) problems.push("Specs pass. Phase 3 specs must be red: they fail against the not-implemented contracts.");
      else if (/Failed to load|Cannot find module|SyntaxError|Transform failed|failed to resolve import/i.test(t.out))
        problems.push(`Specs fail for the wrong reason (load/import errors), not not-implemented:\n${tail(t.out, 30)}`);
    }
  }
}

if (problems.length) {
  state.blocks = (state.blocks ?? 0) + 1;
  saveState(cwd, `stop-${input.session_id}`, state);
  if (state.blocks <= MAX_BLOCKS) {
    setGate(cwd, ctx, `red ${state.blocks}/${MAX_BLOCKS}`);
    block(`🚧 Stop gate (${ctx.role}), try ${state.blocks}/${MAX_BLOCKS}. Fix this before you finish:\n\n${problems.join("\n\n")}`);
  }
  // Out of tries: let it stop, but say so where the human looks.
  for (const n of ctx.issues) {
    setStatus(cwd, n, "blocked");
    comment(cwd, n, `🔴 **Stop gate still red after ${MAX_BLOCKS} tries** · ${ctx.role} · \`${branch(cwd)}\`\n\n\`\`\`\n${problems.join("\n\n").slice(0, 3000)}\n\`\`\``);
  }
  state.blocks = 0; saveState(cwd, `stop-${input.session_id}`, state);
  setGate(cwd, ctx, "gave up");
  process.exit(0);
}
state.blocks = 0;
setGate(cwd, ctx, questions.length && ctx.role !== "reviewer" ? "question" : ctx.role === "reviewer" ? (findings.some((f) => f.startsWith("🔴")) ? "findings" : "pass") : "green");

// ---- green: post once per distinct result ----------------------------------
const head = git(cwd, "rev-parse", "--short", "HEAD");
const fingerprint = createHash("sha1").update(head + text).digest("hex");
if (state.posted === fingerprint) { saveState(cwd, `stop-${input.session_id}`, state); process.exit(0); }
state.posted = fingerprint;
saveState(cwd, `stop-${input.session_id}`, state);

const bullets = (tag, xs) => xs.map((x) => `- ${tag} ${x}`).join("\n");
const notes = [bullets("📝", decisions), bullets("✨", delights)].filter(Boolean).join("\n");

if (ctx.role === "reviewer") {
  const target = ctx.epic ?? ctx.issues[0];
  const red = findings.filter((f) => f.startsWith("🔴"));
  if (target) {
    const body = findings.length
      ? `${red.length ? "🔴 **Review failed**" : "🟡 **Review passed with notes**"} · ${ctx.lens ?? "review"} · \`${head}\`\n\n| Sev | Where | Finding |\n|---|---|---|\n${findings.map((f) => { const [sev, where, ...rest] = f.split("·").map((s) => s.trim()); return `| ${sev} | ${where ?? ""} | ${rest.join(" · ")} |`; }).join("\n")}`
      : `✅ **${ctx.lens ?? "review"} review passed** · \`${head}\``;
    comment(cwd, target, body);
  }
  if (red.length) for (const n of ctx.issues) setStatus(cwd, n, "changes-requested");
  process.exit(0);
}

const base = ctx.base ? git(cwd, "merge-base", "HEAD", ctx.base) : "";
const commits = base ? git(cwd, "log", "--oneline", `${base}..HEAD`) : git(cwd, "log", "--oneline", "-5");
for (const n of ctx.issues) {
  if (questions.length) {
    setStatus(cwd, n, "needs-human");
    comment(cwd, n, `❓ **Question** · ${ctx.role}\n\n${questions.map((q) => `- ${q}`).join("\n")}${notes ? `\n\n${notes}` : ""}`);
  } else {
    setStatus(cwd, n, "in-review");
    comment(cwd, n, `🏁 **Session end** · ${ctx.role} · \`${branch(cwd)}\` @ \`${head}\`${tests ? ` · tests: ${tests}` : ""}\n\n**Commits**\n\`\`\`\n${commits || "(none)"}\n\`\`\`${notes ? `\n\n${notes}` : ""}`);
  }
}
process.exit(0);
