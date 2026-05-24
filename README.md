# diff-extension-pi

A minimal Pi extension that adds a `/diff` slash command for browsing git changes in a full-screen terminal diff viewer.

![Pi diff extension screenshot](docs/diff-extension.png)

## What it does

- Opens git diffs in an overlay instead of pasting them into chat.
- Shows changed files in a sidebar and the selected file as a unified diff.
- Lets `/review-diff` send only selected files to the agent for review.

## Install

```bash
./install.sh
```

Then reload Pi with `/reload`, or restart Pi.

To uninstall:

```bash
./install.sh --uninstall
```

## Usage

Most of the time, use one of these:

```text
/diff                         Show working-tree changes
/review-diff [source]         Pick files and ask the agent to review them
```

`/diff` opens your current working-tree changes in the full-screen diff viewer, without adding the diff to chat.

`/review-diff [source]` opens the diff viewer in review mode. Pick the files you want, then send only those selected changes to the agent for review. `source` is optional; it can be `--staged`, a path, or another supported diff source.

## Additional usage

```text
/diff --staged                Show staged changes
/diff <path>                  Show changes for a file/path, or render a patch file
/diff git <git-diff-args...>  Pass arguments directly to git diff
/diff --no-overlay            Print the diff inline instead of opening the viewer
```
