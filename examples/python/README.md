# Python Example

Run from repo root:

```bash
cd packages/python
uv sync --dev
uv run python examples/basic.py
```

The repo-level `examples/python/basic.py` wrapper runs the same package-local example so all
languages can keep examples under both `examples/<language>` and `packages/<language>/examples`.
