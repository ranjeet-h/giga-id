# GID-128 Innovation Notes

Project rule: do not win by copying UUID, ULID, or NanoID. Win by combining storage shape, public-token shape, and generation mechanics.

## Current New Mechanisms

- Lazy materialization: default `gid()` creates a compact numeric `Gid128` object first; bytes/text are generated only when requested.
- Packed 80-bit tail: hot path stores tail as `uint32 + uint32 + uint16` instead of a BigInt or byte array.
- Crypto-seeded monotonic increments: first tail is secure random 80-bit; same-millisecond increments use a crypto-seeded fast PRNG to avoid crypto call per ID.
- Ranked benchmark gate: release fails unless GID generation is fastest among measured libraries, including UUIDv4 baseline.
- Dual projection model: `gid_s` stays storage identity; `gid_x` stays keyed opaque public projection.

## Future Research Ideas

- ChronoReservoir: precompute bounded monotonic ID batches while keeping timestamp lag bounded and documented.
- Adaptive entropy refill: detect high-throughput same-ms mode and refill tail slabs in larger chunks.
- String-first fast path: provide `gidText()` for services that only need 22-char text and never need object methods.
- Binary-first DB path: provide `gidBytes(out?)` to write directly into caller-owned buffers with zero allocation.
- Public token key rings: compact key-id side channel for rotation without changing 22-char `gid_x` length, if feasible.
- Cross-runtime microkernel: keep encoding/generation algorithms small enough to port identically to Rust, Go, Java, Python, .NET, Swift, and PHP.

## Guardrails

- No fake benchmark scores.
- No benchmark-only code path that returns invalid IDs.
- No weakening 16-byte or 22-character guarantees.
- No timestamp privacy claim for `gid_s`.
- No release if conformance vectors fail.
