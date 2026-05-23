# Design Spec: Integrate `@pierre/diffs` Diff Viewer Into Pi

Date: 2026-05-23
Status: draft for review
Owner: Pi UI

## Context

Pi needs a high-quality diff viewer similar to the one used by opencode. The opencode implementation has two relevant paths:

1. Production review UI in `packages/ui`, backed by `@pierre/diffs`.
2. Simple shared web diff in `packages/web/src/components/share/content-diff.tsx`, backed by `diff.parsePatch()` and custom two-column rendering.

This spec chooses the `@pierre/diffs` path because it gives Pi a stronger long-term foundation: syntax highlighting, unified/split diff support, word-level diffing, line numbers, hunk rendering, and an upgrade path toward comments and review workflows.

Pi repo was not available in this workspace at spec time, so this design uses placeholder module paths under `src/features/diff/`. During implementation, map these paths to Pi's actual frontend structure.

## Goals

- Render file diffs in Pi using `@pierre/diffs`.
- Support unified diff input from tools/agents/API responses.
- Support fallback input as `before`/`after` file contents.
- Keep the first version read-only and low-risk.
- Make the viewer framework-agnostic enough to adapt if Pi is React, Solid, or another web frontend.
- Preserve a clear path to later features: split view, virtualized large diffs, line comments, and file review grouping.

## Non-Goals

- No inline comments in v1.
- No code review submission workflow in v1.
- No image/media diff rendering in v1.
- No full opencode `SessionReview` port in v1.
- No backend changes unless Pi currently lacks a way to return patches or before/after file contents.

## Recommended Approach

Use a thin Pi-owned wrapper around `@pierre/diffs` rather than copying opencode's entire UI stack.

Reasoning:

- opencode's `SessionReview` depends on its UI kit, i18n, comments, icons, accordion, scroll view, and file/media abstractions.
- The actual reusable core is much smaller: normalize raw diff data into `FileDiffMetadata`, instantiate `FileDiff`, and render into a DOM container.
- Keeping Pi's own wrapper makes styling and future behavior easier to control.

## Source References From opencode

Primary files:

- `packages/ui/src/components/session-diff.ts` — converts `patch` or `before`/`after` into `FileDiffMetadata`.
- `packages/ui/src/components/file.tsx` — contains the `DiffViewer` that creates and renders `FileDiff` / `VirtualizedFileDiff`.
- `packages/ui/src/pierre/index.ts` — default diff options and CSS variables used by opencode.
- `packages/ui/src/pierre/worker.ts` — Shiki worker pool setup for syntax highlighting.
- `packages/ui/src/components/session-review.tsx` — review shell: file list, accordion, split/unified toggle, lazy mount, comments.
- `packages/ui/src/components/diff-changes.tsx` — small `+N/-N` summary component.

Simple fallback reference:

- `packages/web/src/components/share/content-diff.tsx` — custom two-column renderer using `diff.parsePatch()`.

## Data Model

Pi should normalize all diff inputs into one internal shape before rendering.

```ts
export type PiDiffInput = {
  file: string
  patch?: string
  before?: string
  after?: string
  additions: number
  deletions: number
  status?: "added" | "deleted" | "modified"
}

export type PiViewDiff = {
  file: string
  patch: string
  additions: number
  deletions: number
  status?: "added" | "deleted" | "modified"
  fileDiff: FileDiffMetadata
}
```

Input rules:

- Prefer `patch` when available.
- If no `patch` exists, generate one from `before` and `after` via `diff.structuredPatch()` / `diff.formatPatch()`.
- If `patch` is partial, parse it with `parsePatchFiles()`.
- Otherwise compute metadata with `parseDiffFromFile({ name, contents: before }, { name, contents: after })`.
- Cache `FileDiffMetadata` by patch string to avoid repeated parsing.

## Components

### `normalizeDiff`

Suggested path: `src/features/diff/normalizeDiff.ts`

Responsibilities:

- Accept `PiDiffInput`.
- Parse unified patches safely.
- Reconstruct `before` and `after` text from patches when needed.
- Handle `\ No newline at end of file` markers.
- Return `PiViewDiff`.
- Cache normalized metadata.

Dependencies:

- `@pierre/diffs`: `parseDiffFromFile`, `parsePatchFiles`, `FileDiffMetadata`.
- `diff`: `parsePatch`, `structuredPatch`, `formatPatch`.

### `PierreDiffViewer`

Suggested path: `src/features/diff/PierreDiffViewer.tsx`

Responsibilities:

- Own the DOM container ref.
- Create `FileDiff` from `@pierre/diffs`.
- Render the normalized `fileDiff` into the container.
- Clean up the `FileDiff` instance on unmount or diff replacement.
- Accept a minimal public API:

```ts
type PierreDiffViewerProps = {
  diff: PiDiffInput | PiViewDiff
  style?: "unified" | "split"
  className?: string
  onRendered?: () => void
}
```

Initial implementation should support `style="unified"` by default. `split` can be enabled once worker/highlighting and layout are stable.

### `DiffPanel`

Suggested path: `src/features/diff/DiffPanel.tsx`

Responsibilities:

- Render file header: path, status, `+additions`, `-deletions`.
- Render `PierreDiffViewer` below the header.
- Show parse/render errors in a compact fallback UI.
- Optionally expose a toggle for `unified` / `split` after v1.

### `DiffList`

Suggested path: `src/features/diff/DiffList.tsx`

Responsibilities:

- Render multiple `DiffPanel` items.
- Keep expanded/collapsed state per file if Pi needs review-style UI.
- Keep v1 simple: all files expanded or only a small local collapse state.

## Worker And Highlighting

`@pierre/diffs` uses a worker for syntax highlighting. Pi should add a small worker setup module.

Suggested path: `src/features/diff/pierreWorker.ts`

```ts
import { WorkerPoolManager } from "@pierre/diffs/worker"
import ShikiWorkerUrl from "@pierre/diffs/worker/worker.js?worker&url"

export function createPierreWorkerPool(lineDiffType: "none" | "word-alt") {
  return new WorkerPoolManager(
    { workerFactory: () => new Worker(ShikiWorkerUrl, { type: "module" }), poolSize: 2 },
    { theme: "OpenCode", lineDiffType, preferredHighlighter: "shiki-wasm" },
  )
}
```

If Pi's bundler does not support `?worker&url`, implementation should adapt this import to the bundler's worker syntax.

## Styling

Pi should not copy all opencode CSS. Start with a small token bridge:

```css
.pi-diff-viewer {
  --diffs-font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  --diffs-font-size: 12px;
  --diffs-line-height: 22px;
  --diffs-tab-size: 2;
  --diffs-gap-block: 0;
  --diffs-min-number-column-width: 4ch;

  --syntax-diff-add: #22c55e;
  --syntax-diff-delete: #ef4444;
  --syntax-diff-unknown: #f59e0b;
}
```

Then add theme integration later by mapping these variables to Pi's real design tokens.

## Error Handling

The viewer should fail soft:

- If patch parsing fails, show `Could not render diff` with the file name.
- Log the parse error in development only.
- If `before`/`after` are missing and no patch exists, render an empty-state message.
- If the diff is too large, render a large-diff gate before rendering.

Recommended v1 large diff threshold:

- More than 500 changed lines: show `Large diff` with a `Render anyway` button.
- More than 500 KB of before/after text: disable word-level diff and use simplified options.

## Performance

V1 should be safe for normal diffs without implementing full virtualization.

Initial behavior:

- Cache normalized metadata by patch string.
- Reuse a small worker pool.
- Clean up viewer instances on unmount.
- Gate very large diffs behind explicit user action.

V2 behavior:

- Add `VirtualizedFileDiff` and `Virtualizer` from `@pierre/diffs`.
- Share a virtualizer across the scroll container when rendering many files.

## Accessibility

- File headers should be buttons if collapsible.
- Add `aria-expanded` for collapsible panels.
- Preserve text selection inside diff content.
- Ensure additions/deletions are not color-only: include `+` / `-` indicators or accessible labels in the header.

## Testing Plan

Unit tests:

- `normalizeDiff` with a normal unified patch.
- `normalizeDiff` with `before`/`after` only.
- Added file.
- Deleted file.
- Modified file.
- No-newline marker.
- Invalid patch fallback.

Component tests:

- Renders file header and addition/deletion counts.
- Calls `onRendered` after render.
- Cleans up/re-renders when diff changes.
- Shows error UI on invalid input.

Visual/manual tests:

- Small modified file.
- New file.
- Deleted file.
- Long wrapped lines.
- Dark/light theme if Pi supports themes.

## Implementation Phases

### Phase 1: Read-only Single Diff

- Add dependencies.
- Add `normalizeDiff`.
- Add worker setup.
- Add `PierreDiffViewer`.
- Add minimal CSS token bridge.
- Render one diff in an existing Pi surface.

### Phase 2: Multi-file Diff Panel

- Add `DiffPanel` and `DiffList`.
- Add file headers and `+/-` summaries.
- Add large diff gate.
- Add unified/split toggle if desired.

### Phase 3: Review Features

- Add line selection.
- Add line comments.
- Add virtualized multi-file rendering.
- Add media/image diff support if needed.

## Correct Pi Extension Integration

Pi extensions should be treated as the integration layer, not as the place where the whole diff viewer implementation lives. Based on the available Pi extension documentation, the stable installation target is:

```text
~/.pi/agent/extensions/<extension-name>/
```

For this project, use:

```text
~/.pi/agent/extensions/pi-diff-viewer/
```

Recommended source layout in the Pi repo or companion repo:

```text
.pi-extension/pi-diff-viewer/
├── index.ts
├── install.sh
├── README.md
├── commands/
│   ├── diff.md
│   └── review-diff.md
└── assets/
```

Recommended installed layout:

```text
~/.pi/agent/extensions/pi-diff-viewer/
├── index.ts
├── README.md
├── commands/
│   ├── diff.md
│   └── review-diff.md
└── assets/
```

### Extension Responsibilities

The extension should stay thin:

- Register slash commands such as `/diff` or `/review-diff`.
- Validate user arguments enough to show helpful usage errors.
- Read bundled command specs from `commands/` when needed.
- Inject a clear agent instruction through `pi.sendUserMessage(...)`.
- Call into Pi-native UI/runtime hooks if Pi exposes a way to open custom panels.

The extension should not own the whole viewer implementation unless Pi has no internal plugin UI surface. The viewer should live in the Pi frontend codebase as normal application code:

```text
src/features/diff/normalizeDiff.ts
src/features/diff/PierreDiffViewer.tsx
src/features/diff/DiffPanel.tsx
src/features/diff/DiffList.tsx
src/features/diff/pierreWorker.ts
```

This keeps dependency management, bundling, styling, and testing inside the normal Pi frontend pipeline.

### Minimal Extension Entrypoint

```ts
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent"

export default function piDiffViewerExtension(pi: ExtensionAPI) {
  pi.registerCommand("diff", {
    description: "Open or render a diff with the Pi diff viewer",
    handler: async (args, ctx) => {
      const trimmed = args.trim()
      if (!trimmed) {
        ctx.ui.notify("Usage: /diff <file-or-diff-source>", "warning")
        return
      }

      pi.sendUserMessage(`Open the Pi diff viewer for: ${trimmed}`)
    },
  })
}
```

If Pi exposes a direct UI extension API for opening panels, prefer that over `sendUserMessage`. If not, `sendUserMessage` is the documented and proven bridge used by CLI-Anything-style Pi extensions.

### Install Script Pattern

The source-controlled extension should include an `install.sh` that copies the extension into Pi's global extension directory:

```bash
#!/usr/bin/env bash
set -euo pipefail

TARGET_DIR="$HOME/.pi/agent/extensions/pi-diff-viewer"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ "${1:-}" = "--uninstall" ]; then
  rm -rf "$TARGET_DIR"
  echo "pi-diff-viewer extension uninstalled from $TARGET_DIR"
  exit 0
fi

mkdir -p "$TARGET_DIR/commands" "$TARGET_DIR/assets"
cp "$SCRIPT_DIR/index.ts" "$TARGET_DIR/"
cp "$SCRIPT_DIR/README.md" "$TARGET_DIR/"
cp "$SCRIPT_DIR/commands/"*.md "$TARGET_DIR/commands/" 2>/dev/null || true
cp -R "$SCRIPT_DIR/assets/"* "$TARGET_DIR/assets/" 2>/dev/null || true

echo "pi-diff-viewer extension installed at $TARGET_DIR"
echo "Run /reload in Pi or restart Pi to activate it."
```

Activation flow:

```text
1. Build or copy the Pi frontend diff viewer into Pi itself.
2. Install the extension with `.pi-extension/pi-diff-viewer/install.sh`.
3. Run `/reload` inside Pi, or restart Pi.
4. Verify `/diff` appears and invokes the expected behavior.
```

### Recommended Rollout

1. Implement the in-app `@pierre/diffs` viewer first as a normal Pi frontend feature.
2. Add a local development route or debug panel to validate rendering without the extension system.
3. Add the global Pi extension only after the viewer works.
4. Keep extension commands small and stable: they should route users to the viewer, not duplicate rendering logic.
5. Package the extension source under `.pi-extension/pi-diff-viewer/` and use `install.sh` for repeatable install/uninstall.

This avoids coupling the complex rendering code to Pi's extension loader and matches the documented extension model: source-controlled extension files are copied into `~/.pi/agent/extensions/<name>/`, then Pi auto-discovers them after `/reload` or restart.

## Open Questions

1. What frontend framework does Pi use: React, Solid, Svelte, or something else?
2. What bundler does Pi use, and does it support `?worker&url` imports?
3. What is Pi's current diff data source: unified patch, before/after content, or both?
4. Should v1 show one diff at a time, or a full multi-file review?

## Recommendation

Implement Phase 1 first. It validates `@pierre/diffs` inside Pi with minimal coupling. Once rendering, worker setup, and theme variables work, build Pi-native review UI around it instead of porting opencode's `SessionReview` wholesale.
