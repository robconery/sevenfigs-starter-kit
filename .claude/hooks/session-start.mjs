#!/usr/bin/env node
// SessionStart: tell the session who it is, and (agents) claim their issues on GitHub.
import { existsSync } from "node:fs";
import path from "node:path";
import { readStdin, context, branch, loadState, saveState, setStatus, comment, today, setGate } from "./lib.mjs";

const input = readStdin();
const cwd = input.cwd || process.cwd();
const ctx = context();
const br = branch(cwd) || "(detached)";
const out = [];

if (ctx.role === "lead") {
  if (!existsSync(path.join(cwd, "docs", "spec.md")))
    out.push("💡 New project: no docs/spec.md yet. Before anything else, load the idea-pipeline skill and offer to run it: it interviews the user about their idea and writes the spec and plan.");
  out.push(`🎼 Lead session on \`${br}\`. Agents start headless with \`.claude/bin/kit spawn\`; hooks own their GitHub comments and labels.`);
} else {
  out.push(`🤖 You are the **${ctx.role}**${ctx.lens ? ` (${ctx.lens} lens)` : ""} on \`${br}\`.`,
    `Issues: ${ctx.issues.map((n) => `#${n}`).join(" ") || "none"} · epic #${ctx.epic ?? "?"}${ctx.owns.length ? ` · you own: ${ctx.owns.join(", ")}` : ""}.`,
    "Hooks enforce your role: they block out-of-slice edits, post your 🟢/🏁 comments and flip labels. Don't call `gh` to write.",
    "Your turn can only end when your Stop gate is green (see .claude/hooks/stop.mjs). End with report lines: DECISION: / DELIGHT: / QUESTION: / FINDING:.");

  if (input.source === "startup") setGate(cwd, ctx, "working");
  if (input.source === "startup" && ctx.issues.length) {
    const seen = loadState(cwd, "started");
    for (const n of ctx.issues) {
      const key = `${ctx.name}:${n}`;
      if (seen[key]) continue;
      setStatus(cwd, n, "in-progress");
      comment(cwd, n, `🟢 **Session start** · ${today()} · ${ctx.role}${ctx.lens ? `/${ctx.lens}` : ""} · \`${br}\` · \`${ctx.name ?? "?"}\``);
      seen[key] = Date.now();
    }
    saveState(cwd, "started", seen);
  }
}
console.log(out.join("\n"));
