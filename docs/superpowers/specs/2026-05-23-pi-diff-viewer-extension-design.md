# Pi Diff Viewer Extension Design

Date: 2026-05-23

## Scope

Implement the extension layer from the provided Pierre diffs design. The Pi frontend is not present in this workspace, so this change adds a source-controlled Pi extension that registers `/diff` and `/review-diff` and renders unified diffs in Pi's terminal UI as a safe fallback.

## Approach

- Keep the extension thin and installable at `~/.pi/agent/extensions/pi-diff-viewer/`.
- Register `/diff` for read-only diff rendering.
- Register `/review-diff` as a review shortcut that renders the diff, then sends a capped review prompt to the agent.
- Resolve sources from current git diff, staged git diff, path-scoped git diff, patch files, inline patch text, or explicit `git diff` args.
- Cap stored diff output by bytes and lines to avoid large session entries.

## Non-goals

- No `@pierre/diffs` web renderer in this repo because the Pi frontend/bundler is not available here.
- No comments, review submission workflow, or virtualized web UI.

## Error Handling

- Invalid arguments show usage-oriented warnings.
- Git failures report stderr/stdout without invoking the agent.
- Empty diffs show a notification instead of adding empty session messages.
- Large diffs are clipped before rendering and before agent review prompts.

## Testing

Manual validation covers argument parsing, patch-file rendering, working-tree diffs, staged diffs, and install/uninstall copying.
