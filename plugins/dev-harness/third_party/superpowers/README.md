# Vendored from obra/superpowers

- Source: https://github.com/obra/superpowers (MIT, see LICENSE in this folder)
- Commit: 22f0b463e7a5e579904dd6211a520321035526f7 (2026-11)
- Copied verbatim into `~/.claude/skills/`: `test-driven-development`, `verification-before-completion`, `receiving-code-review`, `systematic-debugging`.
- `code-reviewer-template.md` is the base of `~/.claude/agents/code-reviewer.md` (adapted).
- References like `superpowers:<skill>` inside those files mean the skill of the same name here.
- Not imported on purpose: `using-superpowers` (fixed per-turn cost), `brainstorming`/`writing-plans` (covered by /feature), `subagent-driven-development`/`executing-plans` (one subagent per task: too expensive), worktrees, parallel agents.
- To update: re-download the same files at a newer commit and diff before replacing.
