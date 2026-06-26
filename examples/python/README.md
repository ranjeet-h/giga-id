# Python Example

Run from repo root:

```bash
cd packages/python
uv sync --dev
uv run python examples/basic.py
```

The repo-level `examples/python/basic.py` wrapper runs the same package-local example so all
languages can keep examples under both `examples/<language>` and `packages/<language>/examples`.

The example prints:

- `backend`: should be `rust-pyo3` with `fallback: False`.
- `gid_s`: canonical database ID.
- `gid_x`: public URL/API token.
- `dbLookupId`: decoded canonical ID to use for database lookup.
