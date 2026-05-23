# diff-extension-pi

Pi extension that adds a `/diff` slash command.

The implementation lives in `.pi-extension/pi-diff-viewer/` and follows the provided design spec's extension integration guidance: keep the extension thin, register slash commands, and leave a future full `@pierre/diffs` web viewer to Pi's frontend/runtime.

## Install

```bash
./install.sh
```

Then run `/reload` inside Pi or restart Pi.

## Usage

```text
/diff                         Show current working-tree git diff
/diff --staged                Show staged git diff
/diff <path>                  Show git diff for a path, or render a patch file
/diff git <git-diff-args...>  Pass arguments directly to git diff
/diff --ask [source]          Render and ask the agent to review it
/review-diff [source]         Shortcut for /diff --ask [source]
```
