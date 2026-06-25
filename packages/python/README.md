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

Local validation:

```bash
uv sync --dev
uv run ruff format .
uv run ruff check .
uv run ty check
uv run pytest
uv build
uv run python examples/basic.py
```
