# Vendored from obra/superpowers

- Source: https://github.com/obra/superpowers (MIT, see LICENSE in this folder)
- Commit: 22f0b463e7a5e579904dd6211a520321035526f7 (2026-11)
- Used here: `skills/systematic-debugging`. Since v2.2 it is a condensed rewrite in a single file: the support documents were folded into short sections or dropped (their examples depended on another project, and layered validation pushed past a minimal fix). Its description is narrowed to non-obvious bugs; test-first and verification are inline because gentle-ai owns them.
- Dropped in v2 (covered by gentle-ai or by the global CLAUDE.md): `test-driven-development`, `verification-before-completion`, `receiving-code-review`, the code-reviewer template.
- To update: diff upstream at a newer commit and port only ideas that change behavior; do not replace the file.
