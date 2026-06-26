# GID-128 API

Language-neutral shape:

```text
new() -> Gid128
gid() -> Gid128
gid_bytes() -> bytes[16]
parse(text: string) -> Gid128
from_bytes(bytes[16]) -> Gid128
from_hex(hex: string) -> Gid128
to_bytes() -> bytes[16]
to_hex() -> string
to_string() -> string
to_uuid_string() -> string
timestamp_ms() -> u64
compare(a, b) -> Ordering
public_encode(id, key) -> string
public_decode(text, key) -> Gid128
encode_time(timestamp_ms) -> string
decode_time(text) -> u64
with_prefix(type, id) -> string
parse_prefixed(text, expected_type?) -> { type, suffix, id }
to_buffer(id) -> bytes[16]
from_buffer(bytes[16]) -> Gid128
backend_info() -> { kind, name, fallback }
```

Utility rule:

- Prefixes and custom alphabets are display/API helpers only.
- Canonical GID identity remains 16 bytes and 22-character Base64Sort `gid_s`.
- `gid_x` public tokens are reversible projections of the same 16 bytes, optionally wrapped as `kid_token` for key rotation.
- Official first-six packages must use the Rust core. JS Node uses NAPI, JS browser / edge uses WASM, Python uses PyO3, Go uses C ABI, Java / Kotlin uses JNI, and .NET uses native interop. Public runtime fallback to pure JS/Python is not allowed.
