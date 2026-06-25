# Source Layout

This package is split to mirror the future cross-language implementation shape.

- `constants.ts`: wire-format constants shared by every implementation.
- `errors.ts`: public error type.
- `types.ts`: public and internal shared TypeScript types.
- `bytes.ts`: byte, hex, timestamp, and comparison helpers.
- `encoding/base64sort.ts`: canonical 16-byte to 22-character sortable encoding.
- `tail.ts`: 80-bit monotonic tail arithmetic.
- `random.ts`: secure random bytes and fast crypto-seeded increments.
- `gid128.ts`: `Gid128` value object and constructors.
- `generator.ts`: default fast generator and configurable deterministic generator.
- `compat.ts`: UUID-like helper surface (`NIL`, `MAX`, `stringify`, `validate`, UUID bridge).
- `compat.ts`: also includes UUID-version-style GID equivalents (`v1`, `v3`, `v4`, `v5`, `v6`, `v7`, `v1ToV6`, `v6ToV1`).
- `public-token.ts`: `gid_x` AES-256 single-block public projection.
- `parse.ts`: text parsing entrypoint.
- `pack.ts`: internal timestamp/tail packing.
- `testing.ts`: intentionally exposed test-only helpers under `__testing`.
- `index.ts`: public package exports only.

Future language ports should keep similar boundaries so conformance, encoding,
generation, and public-token behavior can be reviewed independently.
