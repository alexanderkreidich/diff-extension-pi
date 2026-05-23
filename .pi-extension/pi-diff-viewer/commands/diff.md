# /diff

Render a unified diff in Pi.

Supported sources:

- No arguments: current working-tree git diff.
- `--staged` / `--cached`: staged git diff.
- One or more paths: `git diff -- <paths>`.
- Patch file path: if the file contains a unified patch, render the patch file directly.
- `git <args...>`: pass arguments directly to `git diff`.

The command renders a read-only terminal diff panel. Use `--ask` to also send a capped review prompt to the agent.
