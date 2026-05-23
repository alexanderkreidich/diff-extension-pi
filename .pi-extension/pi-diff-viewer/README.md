# Pi Diff Viewer Extension

Registers `/diff` in Pi and renders unified diffs in the terminal using a Pi custom message renderer.

This is the extension integration layer from the design spec. The full `@pierre/diffs` web viewer still belongs in Pi's frontend/runtime; this extension provides the slash-command entrypoint and a safe terminal fallback.

## Commands

```text
/diff                         Show current working-tree git diff
/diff --staged                Show staged git diff
/diff <path>                  Show git diff for a path, or render a patch file
/diff <path> <path...>        Show git diff for multiple paths
/diff git <git-diff-args...>  Pass arguments directly to git diff
/diff --ask [source]          Render the diff and ask the agent to review it
/review-diff [source]         Shortcut for /diff --ask [source]
```

Examples:

```text
/diff
/diff --staged src/index.ts
/diff changes.patch
/diff git HEAD~1..HEAD -- src
/review-diff --staged
```

## Install

From this repository:

```bash
./.pi-extension/pi-diff-viewer/install.sh
```

Then run `/reload` inside Pi or restart Pi.

Uninstall:

```bash
./.pi-extension/pi-diff-viewer/install.sh --uninstall
```

## Notes

- Diff output is capped before storing in the session to avoid bloating context/session files.
- `/diff git ...` passes arguments to `git diff` as an argv array; no shell interpolation is used.
- `/review-diff` sends a capped patch to the agent for review after rendering it.
