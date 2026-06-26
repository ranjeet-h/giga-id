# GID-128 Examples

This folder holds runnable examples for current packages and placeholders for future language examples.

Current examples:

- `nodejs/`: Node.js usage through the bundled Rust NAPI backend.
- `python/`: Python usage through the bundled Rust PyO3 backend.
- `browser-vite/`: browser/WASM shape. The Rust WASM core builds, but package glue is not wired yet, so this example reports that status instead of pretending browser support is complete.

Future layout:

```text
examples/
  nodejs/
  browser-vite/
  python/
  go/
  java/
  dotnet/
  php/
  ruby/
  swift/
  dart/
  elixir/
```
