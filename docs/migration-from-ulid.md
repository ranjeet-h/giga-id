# Migration From ULID

Both ULID and GID-128 are time-sortable, but GID-128 uses 16-byte canonical storage and 22-character Base64Sort text.

Mapping:

- `ulid()` -> `gid().toString()`
- `monotonicFactory()` -> `monotonicFactory()`
- `decodeTime(id)` -> `decodeTime(id)`
- `encodeTime(ms)` -> `encodeTime(ms)`

GID-128 keeps the original base idea:

- 48-bit Unix millisecond timestamp.
- 80-bit monotonic entropy tail.
- No worker/node/machine ID.
- Optional `gid_x` projection for public URLs.

