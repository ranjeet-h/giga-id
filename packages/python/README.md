# gid128

Python implementation of GID-128.

```python
from gid128 import gid, public_encode, public_decode

id = gid()
text = str(id)
key = bytes([1]) * 32
public_id = public_encode(id, key)
same = public_decode(public_id, key)
assert same == id
```

Included API surface:

- Canonical IDs: `gid`, `parse`, `from_bytes`, `from_hex`, `Gid128`.
- Public URL IDs: `public_encode`, `public_decode`, keyed public tokens.
- UUID-style compatibility helpers: `v1`, `v3`, `v4`, `v5`, `v6`, `v7`, `validate`, `nil`, `max`.
- ULID-style helpers: `encode_time`, `decode_time`, `monotonic_factory`, `factory`.
- NanoID-style helpers: `custom_alphabet`, `custom_random`, `non_secure`.
- Type-prefixed IDs: `with_prefix`, `parse_prefixed`, `get_type`, `get_suffix`.
- DB helpers: `to_buffer`, `from_buffer`, `to_sql_hex`, `from_sql_hex`, `sql_hex_to_bytes`.

Local validation:

```bash
uv sync --dev
uv run ruff format .
uv run ruff check .
uv run ty check
uv run pytest --cov=gid128 --cov-report=term-missing --cov-fail-under=95
uv build
uv run python examples/basic.py
```

Repo-level validation:

```bash
npm run python:validate
```

Benchmark:

```bash
npm run bench:python
```

The repo-level `npm run bench` runs all implemented language benchmarks and writes JSON results
under `bench-results/`.
