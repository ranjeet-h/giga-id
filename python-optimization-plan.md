# GID-128 Python Optimization Plan

## Current State Assessment

### What's already well-optimized
- ✅ Per-millisecond random stride (avoids per-ID CSPRNG)
- ✅ Bit-manipulation encoding (not `divmod`) in `encoding.py:14-21`
- ✅ `time.time() * 1000` instead of `time.time_ns()` in `generator.py:66`
- ✅ Module-level globals for default generator state (`generator.py:87-89`)
- ✅ `__slots__` on `Gid128` class (`core.py:12`)

### Key bottlenecks identified
1. Object allocation in hot path - `gid()` returns `Gid128` object (`generator.py:101, 112`)
2. Function call overhead - Multiple nested calls: `gid()` → `Gid128._trusted()` → `__new__`
3. Global variable access - `_default_last_ms`, `_default_tail_int`, `_default_stride` accessed as globals
4. Bytes concatenation - `now.to_bytes(6, "big") + entropy[:TAIL_LENGTH]` creates new objects
5. Integer-to-bytes conversion - `_default_tail_int.to_bytes(TAIL_LENGTH, "big")` on every ID
6. No benchmark granularity - single combined benchmark masks where time is spent

---

## Phase 1: Benchmark Granularity (Immediate, Low Risk)

**Goal:** Split benchmarks to identify true bottlenecks

**Files to modify:** `packages/python/bench/generate_bench.py`

### New benchmark categories

```python
generation_tasks = [
    task("gid128/raw-int", "raw", lambda: _gid_raw_int()),      # int only
    task("gid128/bytes", "raw", lambda: _gid_bytes()),           # bytes only
    task("gid128/string", "raw", lambda: _gid_string()),         # string only
    task("gid128/object", "raw", lambda: gid()),                 # Gid128 object (current)
    task("uuid/v7", "time-sortable", uuid7),
    # ... existing comparisons
]

utility_tasks = [
    task("gid128/parse", "utility", lambda: parse(text)),
    task("gid128/encode", "utility", lambda: encode_base64sort(id.bytes)),
    task("gid128/decode", "utility", lambda: decode_base64sort(text)),
    task("gid128/timestamp", "utility", lambda: id.timestamp_ms),
    # ...
]
```

### Add internal functions to `generator.py`

- `def _gid_raw_int() -> int:` — returns packed 128-bit int
- `def _gid_bytes() -> bytes:` — returns 16 bytes
- `def _gid_string() -> str:` — returns 22-char string (fastest non-object)

---

## JavaScript benchmark validation

Confirmed: the JS benchmark is accidentally optimistic.

The bug is at `packages/js/bench/generate.bench.ts:21-22`:

```ts
{ name: "gid128/generate", category: "time-sortable", fn: () => {
  gid();  // ← Result NOT consumed - V8 eliminates this entirely
} },
```

All other benchmarks in that file (lines 24-47) have the same issue.
V8's dead code elimination removes the entire `gid()` call because the `Gid128` return value is unused and the function appears side-effect-free to the optimizer.

---

## Phase 2: Hot Path Micro-Optimizations (Low Risk, 10-30% gain)

**Goal:** Eliminate overhead in pure-Python hot path

### 1. Bind globals to locals at module load

```python
_time = time.time
_urandom = os.urandom
_int_from_bytes = int.from_bytes
_to_bytes = int.to_bytes
_pack = pack  # if needed
```

### 2. Flatten `gid()` into a single function with local variables

```python
def gid() -> Gid128:
    now = int(_time() * 1000)
    if now > _default_last_ms:
        _default_last_ms = now
        entropy = _urandom(TAIL_LENGTH + 2)
        _default_tail_int = _int_from_bytes(entropy[:TAIL_LENGTH], "big")
        _default_stride = _int_from_bytes(entropy[TAIL_LENGTH:], "big") + 1
        return Gid128._trusted(now.to_bytes(6, "big") + entropy[:TAIL_LENGTH])
    # ... rest with local refs
```

### 3. Add fast string/bytes APIs

```python
def gid_str() -> str:
    """Fastest: returns 22-char string directly, no object allocation."""
    # ... same logic but return encode_base64sort(bytes)


def gid_bytes() -> bytes:
    """Returns 16 raw bytes."""
```

### 4. Pre-compute timestamp bytes

- Cache last timestamp bytes when millisecond changes
- Update only on millisecond boundary

```python
_default_ts_bytes = b"\x00" * 6
```

---

## Phase 3: Encoding Optimization (Medium Risk, 20-40% gain)

**Goal:** Faster 16-byte → 22-char Base64Sort encoding

Current encoding (`encoding.py:7-26`): loop with bit buffer — already good, but can be faster.

### Options

- **Option A:** Lookup table for 16-bit chunks (pure Python)
  - Precompute 65,536 entries: 2 bytes → 3 chars

- **Option B:** Use `base64` module with translation (stdlib, very fast)

```python
import base64


def encode_base64sort_fast(data: bytes) -> str:
    b64 = base64.urlsafe_b64encode(data).rstrip(b"=").decode()
    return b64.translate(_TRANS_TABLE)
```

- **Option C:** C-accelerated via `ctypes` / `cffi` (if avoiding Rust)

**Recommendation:** Start with Option B — minimal code, leverages C implementation.

---

## Phase 4: Native Accelerator - Rust via PyO3 (High Impact, 5-10x gain)

**Goal:** Optional Rust extension for native speed

### Suggested architecture

```
gid128/
├── gid128/
│   ├── __init__.py           # Try import native, fallback to pure
│   ├── _native.pyi           # Stubs for type checkers
│   └── _pure/                # Current pure-Python implementation
│       ├── generator.py
│       ├── encoding.py
│       └── ...
└── gid128-native/            # Separate crate (maturin)
    ├── Cargo.toml
    └── src/
        ├── lib.rs
        ├── generator.rs
        └── encoding.rs
```

### `__init__.py` pattern

```python
try:
    from ._native import gid, gid_str, gid_bytes, parse, encode_base64sort, decode_base64sort
    _HAS_NATIVE = True
except ImportError:
    from ._pure.generator import gid, gid_str, gid_bytes
    from ._pure.encoding import encode_base64sort, decode_base64sort
    from ._pure.core import parse
    _HAS_NATIVE = False

__all__ = [..., "gid_str", "gid_bytes"]
```

### Rust implementation priorities

1. `gid()` / `gid_str()` / `gid_bytes()` — hot path
2. `encode_base64sort()` / `decode_base64sort()` — encoding/decoding
3. `parse()` — parsing

---

## Phase 5: Wheel Publishing & CI (Release Engineering)

**Goal:** Publish binaries and tests across platforms

### GitHub Actions workflow

- Build wheels on Ubuntu (`manylinux_x86_64`, `manylinux_aarch64`)
- Build wheels on macOS (`x86_64`, `arm64`)
- Build wheels on Windows (`x86_64`)
- Test on all platforms
- Publish to PyPI on tag

### Package structure for dual distribution

```toml
# pyproject.toml
[project]
name = "gid128"
optional-dependencies = {
    "native" = ["gid128-native"]
}

# gid128-native/Cargo.toml
[package]
name = "gid128-native"
```

---

## Phase 6: Documentation & Benchmark Story

### Performance table

| Implementation | Generate (ops/sec) | vs UUIDv7 |
|---|---|---|
| Pure Python (`gid_str`) | ~3-5M | ~2-3x faster |
| Pure Python (`Gid128` object) | ~2-3M | ~1.5-2x faster |
| **Rust native (`gid_str`)** | **~15-30M** | **~10-15x faster** |
| Node.js (V8 JIT) | ~10-25M | Reference |

### Messaging

- The Python implementation is pure Python and therefore slower than JavaScript on V8 JIT.
- Despite that, GID-128 remains faster than common Python UUID/ULID/KSUID libraries because the hot path avoids per-ID CSPRNG calls.
- For maximum throughput, install the optional native accelerator:

```bash
pip install "gid128[native]"
```

---

## Priority Matrix

| Phase | Effort | Risk | Expected Gain | Timeline |
|-------|--------|------|---------------|----------|
| 1. Benchmark split | Low | None | Visibility | 1 day |
| 2. Micro-optimizations | Low | Low | 10-30% | 1-2 days |
| 3. Encoding optimization | Medium | Low | 20-40% | 2-3 days |
| 4. Rust native | High | Medium | 5-10x | 1-2 weeks |
| 5. Wheel publishing | Medium | Low | Distribution | 2-3 days |
| 6. Docs | Low | None | Adoption | 1 day |

---

## Clarifying Questions

Before proceeding, I'd like your input on:

1. **Rust native priority** — Is optional Rust accelerator the direction you want, or prefer pure-Python only?
2. **API surface** — Should `gid_str()` / `gid_bytes()` be public API, or keep `gid()` as sole entry with `Gid128.text` property?
3. **Minimum Python version** — Currently supports what? (Affects `base64.urlsafe_b64encode` availability)
4. **Benchmark CI** — Want automated benchmark runs on PRs to track regressions?

---

## Next Steps

Once you confirm direction, I will:

1. Implement Phase 1 (benchmark split) — immediate visibility
2. Implement Phase 2 (micro-optimizations) — quick wins
3. Prototype Phase 3 (encoding) — test both lookup table vs stdlib base64
4. Scaffold Phase 4 (Rust) — if approved
