# /review-diff

Render a unified diff and ask the agent to review it.

Review focus:

- Correctness bugs and regressions.
- Risky edge cases.
- Missing or weak tests.
- Security and data-loss issues.
- Concrete fixes, not broad style commentary.

This command is equivalent to `/diff --ask` for the same source.
