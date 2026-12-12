# Idea Pipeline

A Claude skill from SevenFigs (https://sevenfigs.app). Give it a raw business idea and it tells you whether to build it. If the idea passes, it writes the offer and the landing page copy.

## What it does

1. Profile. It reads `ideas/profile.md`, or drafts one from what you wrote, with eight kill criteria.
2. Triage. It researches the idea. Three voices vote it against the kill criteria. One hit kills.
3. Offer. For an idea that passes: the promise, what the buyer gets, bonuses, a guarantee, three names, and the price range the research supports. You set the price.
4. Pitch. Landing page copy in PPPSSS order (Person, Problem, Pain, Story, Struggle, Solution), then the Ask. Nothing is invented; gaps go to open questions.
5. Expand and focus. Three directions (grounded, confident, dreamy), each with a one-page brief.
6. Report. Verdict first, ending with a "For SevenFigs" section you paste back into your shot page.

## Install

- Claude app: open Settings, find Skills, and upload the zip as it is.
- Claude Code: unzip into `~/.claude/skills/` so the file sits at `~/.claude/skills/idea-pipeline/SKILL.md`.

Then say "run this idea" and paste it.

Building an app from the idea? The starter kit (https://github.com/robconery/sevenfigs-starter-kit) has a fuller version that also builds prototypes and writes the spec.
