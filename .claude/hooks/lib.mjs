// Shared helpers for the Claude Code hooks and the `kit` CLI (.claude/bin/kit).
// Deterministic only: no model calls. Everything here can be run by hand. No dependencies.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const sh = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, ...opts });
  return { code: r.status ?? 1, out: (r.stdout ?? "") + (r.stderr ?? ""), stdout: r.stdout ?? "" };
};
export const git = (cwd, ...args) => sh("git", args, { cwd }).stdout.trim();

export const readStdin = () => { try { return JSON.parse(readFileSync(0, "utf8") || "{}"); } catch { return {}; } };

export const repoRoot = (cwd = process.cwd()) => git(cwd, "rev-parse", "--show-toplevel") || cwd;
// The repo a (possibly not yet existing) file belongs to, or null outside any repo.
export const repoOf = (file) => {
  let dir = path.dirname(file);
  while (!existsSync(dir) && dir !== path.dirname(dir)) dir = path.dirname(dir);
  return git(dir, "rev-parse", "--show-toplevel") || null;
};
// A path with symlinks resolved, even if the file doesn't exist yet (git reports real paths,
// so /tmp vs /private/tmp style links would otherwise make relative paths wrong).
export const realish = (p) => {
  let dir = p, rest = "";
  while (!existsSync(dir) && dir !== path.dirname(dir)) { rest = path.join(path.basename(dir), rest); dir = path.dirname(dir); }
  try { return path.join(realpathSync(dir), rest); } catch { return p; }
};
export const branch = (cwd) => git(cwd, "branch", "--show-current");
// Agent and gate state lives in .git/kit (shared by every worktree, never committed).
export const stateDir = (cwd) => {
  const common = git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir");
  const dir = path.join(common || path.join(cwd, ".git"), "kit");
  mkdirSync(dir, { recursive: true });
  return dir;
};
export const loadState = (cwd, name) => {
  const f = path.join(stateDir(cwd), `${name}.json`);
  try { return JSON.parse(readFileSync(f, "utf8")); } catch { return {}; }
};
export const saveState = (cwd, name, data) => writeFileSync(path.join(stateDir(cwd), `${name}.json`), JSON.stringify(data, null, 2));

// "<owner>/<repo>" from the origin remote (KIT_REPO overrides).
export const repoSlug = (cwd) => {
  if (process.env.KIT_REPO) return process.env.KIT_REPO;
  const url = git(cwd, "remote", "get-url", "origin");
  const m = /github\.com[:/](.+?)(\.git)?$/.exec(url);
  return m ? m[1] : null;
};

// Who this session is. Agents are started headless by `kit spawn`, which sets their role,
// issues and slice as KIT_* env vars on the claude process. No KIT_ROLE = the lead (your own session).
export function context() {
  const get = (k) => process.env[`KIT_${k.toUpperCase()}`] ?? "";
  const list = (k) => get(k).split(",").map((s) => s.trim()).filter(Boolean);
  return {
    name: get("name") || null,
    role: get("role") || "lead",
    issues: list("issues").map(Number).filter(Boolean),
    epic: Number(get("epic")) || null,
    owns: list("owns"),
    lens: get("lens") || null,
    base: get("base") || null,
  };
}

export const matches = (file, globs) => globs.some((g) => path.matchesGlob(file, g));
export const isTest = (f) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(f) || /^test\//.test(f) || f.includes("/__tests__/");
export const isUi = (f) => /\.(tsx|jsx|css)$/.test(f) && !isTest(f);
export const LEAD_ONLY = ["docs/decisions.md", "docs/plan.md"];

// UI design skills a session must load before it edits a UI file (.tsx, .jsx, .css).
// Only skills that are actually installed are enforced: in the project (.claude/skills/<name>)
// or for the user (~/.claude/skills/<name>). Edit this list to match the design skills you use;
// an empty list turns the check off.
export const UI_SKILLS = ["interface-design", "design-taste-frontend"];
export const installedSkills = (root, names) =>
  names.filter((s) => [path.join(root, ".claude", "skills", s), path.join(os.homedir(), ".claude", "skills", s)]
    .some((d) => existsSync(path.join(d, "SKILL.md"))));

// Skills the session loaded, read from its transcript (Skill tool calls).
export function loadedSkills(transcriptPath) {
  const found = new Set();
  if (!transcriptPath || !existsSync(transcriptPath)) return found;
  const text = readFileSync(transcriptPath, "utf8");
  for (const m of text.matchAll(/"name":"Skill","input":\{"skill":"([^"]+)"/g)) found.add(m[1].split(":").pop());
  for (const m of text.matchAll(/<command-name>\/?([\w:-]+)<\/command-name>/g)) found.add(m[1].split(":").pop());
  return found;
}

// The text of the last assistant turn in a transcript (for DECISION:/FINDING: lines).
export function lastAssistantText(transcriptPath) {
  if (!transcriptPath || !existsSync(transcriptPath)) return "";
  const lines = readFileSync(transcriptPath, "utf8").trim().split("\n");
  const texts = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    let e; try { e = JSON.parse(lines[i]); } catch { continue; }
    if (e.type === "user" && !e.toolUseResult && typeof e.message?.content === "string") break;
    if (e.type !== "assistant") continue;
    const parts = (e.message?.content ?? []).filter((c) => c.type === "text").map((c) => c.text);
    if (parts.length) texts.unshift(parts.join("\n"));
  }
  return texts.join("\n");
}

export const reportLines = (text, tag) =>
  text.split("\n").map((l) => l.replace(/^[\s>*-]+/, "").replace(/\*\*/g, "")).filter((l) => l.startsWith(`${tag}:`)).map((l) => l.slice(tag.length + 1).trim());

// GitHub, via gh. Failures warn but never break a session (set KIT_NO_GH=1 to dry-run).
export function gh(cwd, args, input, { repo: withRepo = true } = {}) {
  if (process.env.KIT_NO_GH === "1") { process.stderr.write(`[kit dry-run] gh ${args.join(" ")}\n`); return ""; }
  const repo = repoSlug(cwd);
  if (!repo) { process.stderr.write("[kit] no GitHub origin remote; skipped gh\n"); return ""; }
  // `gh api` takes the repo in its path and rejects -R.
  const r = sh("gh", withRepo && args[0] !== "api" ? [...args, "-R", repo] : args, { cwd, input });
  if (r.code !== 0) process.stderr.write(`[kit] gh ${args.slice(0, 2).join(" ")} failed: ${r.out.trim()}\n`);
  return r.stdout.trim();
}
// Issue writes go through REST (`gh api`): `gh issue ...` uses GraphQL, which has a smaller shared quota.
const rest = (cwd, n) => `repos/${repoSlug(cwd)}/issues/${n}`;
export const comment = (cwd, n, body) => gh(cwd, ["api", `${rest(cwd, n)}/comments`, "-F", "body=@-", "-q", ".html_url"], body.startsWith("🤖") ? body : `🤖 ${body}`);
export const closeIssue = (cwd, n) => gh(cwd, ["api", "-X", "PATCH", rest(cwd, n), "-f", "state=closed", "-q", ".state"]);

// Exactly one status label: drop every other `status:` label, add the new one.
export function setStatus(cwd, n, status) {
  const cur = gh(cwd, ["api", `${rest(cwd, n)}/labels`, "-q", ".[].name"]).split("\n").filter((l) => l.startsWith("status:"));
  for (const l of cur) if (l !== `status: ${status}`) gh(cwd, ["api", "-X", "DELETE", `${rest(cwd, n)}/labels/${encodeURIComponent(l)}`, "--silent"]);
  if (!cur.includes(`status: ${status}`)) gh(cwd, ["api", "-X", "POST", `${rest(cwd, n)}/labels`, "-f", `labels[]=status: ${status}`, "--silent"]);
}

// The Stop gate's state per agent (working, red 2/3, green, ...), shown by `kit ps`.
export function setGate(cwd, ctx, value) {
  if (!ctx.name) return;
  const gates = loadState(cwd, "gates");
  gates[ctx.name] = value;
  saveState(cwd, "gates", gates);
}

export const block = (msg) => { process.stderr.write(msg.trim() + "\n"); process.exit(2); };
export const today = () => new Date().toISOString().slice(0, 10);
