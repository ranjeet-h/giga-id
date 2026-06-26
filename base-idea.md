# GID-128 Base Idea

This document is the product and technical anchor for the project. Use it before implementation decisions so the library does not drift away from the original idea.

## One-Line Idea

GID-128 is a 128-bit, time-sortable, coordination-free identifier standard with a compact 22-character URL-safe sortable text form and an optional 22-character opaque public-token form.

## Why This Exists

The base pattern of a timestamp plus random entropy already exists in UUIDv7, ULID, SCRU128, Timeflake, KSUID, TypeID, NanoID, and related systems. GID-128 should not claim that this raw idea is new.

The product difference is combining these three things into one practical standard and library ecosystem:

- 128-bit binary-first sortable ID.
- 22-character sortable URL-safe text form.
- 22-character opaque public-token form.

The project should be positioned as a practical, storage-friendly, cross-language identity standard, not as a marketing claim that it replaces every ID system.

## Final Name And Package Direction

- Standard name: `GID-128`.
- JavaScript / TypeScript package: `@gid128/core`.
- Generic package name for other ecosystems: `gid128`.
- Avoid confusing names like `uuid`, `flake`, `snowflake`, `ulid`, or `secureId` in public APIs.

## Core Design

- Binary size: 16 bytes.
- Text size: exactly 22 characters.
- Sort order: chronological when using the sortable form.
- Coordinator: not required.
- Node ID: not required.
- Worker ID: not required.
- Machine ID / MAC address: not required.
- Database-friendly: yes.
- Public URL-safe: yes.
- Opaque public representation: optional.

## Binary Layout

```text
+--------------------+----------------------------------------+
| Unix MS Time (48)  | Monotonic Entropy Tail (80)            |
+--------------------+----------------------------------------+
```

- `timestamp_ms`: unsigned 48-bit Unix epoch milliseconds.
- `tail`: unsigned 80-bit monotonic entropy tail.
- Byte order: big-endian.
- Canonical storage: 16 bytes.

## Generation Rules

When the current millisecond is greater than the generator's last millisecond:

```text
timestamp_ms = now_ms
tail = random_80_bits()
```

When the current millisecond equals the generator's last millisecond:

```text
timestamp_ms = now_ms
tail = tail + random_positive_increment()
```

When the current millisecond is lower than the generator's last millisecond:

```text
timestamp_ms = last_ms
tail = tail + random_positive_increment()
```

When the tail overflows unsigned 80-bit range:

```text
wait until next millisecond
timestamp_ms = current_ms
tail = random_80_bits()
```

This gives each generator monotonic IDs without a central sequence, worker ID, node ID, or machine coordination.

## Text Encoding

The sortable text form is `gid_s`.

Rules:

- Exactly 22 characters.
- Base64Sort alphabet.
- URL-safe.
- No padding.
- Case-sensitive.
- Invalid characters are rejected.
- Binary sort order is canonical. Raw text sort order is not required because the final alphabet avoids dash-prefixed IDs.
- Timestamp is extractable from `gid_s`.

Example shape:

```text
2RJw3Z8GnJx4hV9MxKp1Qa
```

The exact Base64Sort alphabet must be fixed in the spec before publishing stable packages. Implementations must not invent their own alphabet.

## Public Opaque Form

The opaque public form is `gid_x`.

Use `gid_x` for:

- Public URLs.
- Invoice links.
- Share links.
- Customer-facing IDs.
- Reset links.
- Order tracking pages.
- API resources where timestamp leakage is unwanted.

Definition:

```text
gid_x = Base64Sort(AES-256-PRP(secret_key, gid_s_binary))
```

Properties:

- Same underlying 16-byte ID.
- Same 22-character length.
- Not sortable.
- Timestamp hidden.
- Reversible by the server with the key.
- Cannot be generated without the key.

Important rule:

```text
gid_s is the database identity.
gid_x is the public projection.
```

Do not store two IDs by default. Store the canonical 16-byte `gid_s` value and generate `gid_x` at the API boundary when needed.

## Language-Neutral API

Every implementation should preserve this API shape in the idioms of its language:

```text
new() -> Gid128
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
```

## JavaScript / TypeScript First Scope

The first implementation target is a complete JS/TS library before expanding to other languages.

Package target:

```text
@gid128/core
```

Expected JS/TS API:

```ts
import { Gid128, gid, parse, publicEncode, publicDecode } from "@gid128/core";

const id = gid();

id.toString();      // 22-char sortable gid_s
id.toBytes();       // Uint8Array(16)
id.toHex();         // 32-char lowercase hex
id.timestampMs();   // number when safe, bigint if needed by API choice

const publicId = publicEncode(id, key);
const original = publicDecode(publicId, key);
```

JS/TS implementation must include:

- Rust core as the production runtime for Node through NAPI.
- Rust WASM as the production runtime for browser / edge.
- Pure TypeScript only as a development conformance reference, not as a public runtime fallback.
- ESM package output.
- Type declarations.
- Node runtime support.
- Browser runtime support.
- Deno/Bun compatibility where practical.
- Web Crypto / Node crypto support for secure randomness and AES.
- No dependency on server coordination.
- No hidden global worker ID.
- Deterministic test hooks for timestamp, tail, and random increment generation.
- ID creation performance must be fastest among measured libraries in the same JS runtime. UUIDv4 is included as a native-random baseline.

## JS/TS Done Criteria

The JS/TS package is not done until all of this is true:

- `gid()` generates valid GID-128 values.
- `Gid128.parse()` rejects invalid text.
- `Gid128.fromBytes()` accepts only 16 bytes.
- `Gid128.fromHex()` accepts only valid 32-character hex.
- `toString()` always returns exactly 22 characters.
- `toBytes()` always returns 16 bytes.
- `toHex()` always returns 32 lowercase hex characters.
- `timestampMs()` decodes the first 48 bits correctly.
- Same-millisecond generation is monotonic per generator.
- Clock rollback remains monotonic per generator.
- Benchmark tasks must consume outputs so V8 or other runtimes cannot eliminate the measured work.
- The benchmark report must include a trustworthy comparison across measured libraries and runtimes.

## Official Multi-Language Strategy

- Rust core is the source of truth for the first six official ecosystems: Rust, JavaScript / TypeScript, Python, Go, Java / Kotlin, and .NET.
- JS/TS must use Rust NAPI for Node and Rust WASM for browser / edge. No pure runtime fallback in official packages.
- Python must use the Rust PyO3 extension. No pure runtime fallback in the official package.
- Go, Java / Kotlin, and .NET must target Rust-backed bindings or native wrappers over the same core behavior.
- Remaining languages should stay native-only where that is the better adoption tradeoff.
- Every backend must preserve the same spec, same test vectors, same validation rules, and same public-token semantics.
- Tail overflow behavior is tested.
- Sortable text order matches binary order.
- `publicEncode()` returns exactly 22 characters.
- `publicDecode()` reverses `publicEncode()` with the same 32-byte key.
- Wrong-key behavior is documented and tested.
- Node tests pass.
- Browser-compatible tests pass.
- TypeScript type tests pass.
- Performance benchmarks exist for generate, parse, format, timestamp, public encode, and public decode.
- `gid()` generation is benchmarked against UUIDv4, UUIDv7, ULID, NanoID, KSUID, CUID, CUID2, XID, and any future serious competitor added to the bench.
- `gid()` generation must be fastest overall in supported JS runtimes before a stable release.
- Benchmark output must clearly show winner, rank, category, ops/sec, and relative speed.
- Benchmark output records ops/sec, relative speed, runtime version, package versions, hardware, and date.
- Package build output is tested before release.

## Tests Required For JS/TS

- Unit tests for byte packing and unpacking.
- Unit tests for Base64Sort encoding and decoding.
- Unit tests for invalid text inputs.
- Unit tests for invalid byte inputs.
- Unit tests for invalid hex inputs.
- Unit tests for timestamp extraction.
- Unit tests for generator monotonicity.
- Unit tests for clock rollback.
- Unit tests for tail overflow.
- Unit tests for `gid_x` public encode/decode.
- Unit tests for wrong key behavior.
- Property tests for round trips.
- Sort-order tests using binary byte order as canonical.
- Collision smoke tests.
- Type tests.
- Runtime compatibility tests.
- Performance benchmarks.
- Performance comparison against current UUIDv7 generation, with UUIDv4 reported separately.
- Performance comparison against all measured competitor libraries.
- Release-blocking performance gate for ID creation speed.

## Security Principles

Say:

- GID-128 has negligible collision probability for normal distributed systems.
- `gid_s` is hard to guess because of 80 bits of entropy.
- `gid_s` leaks approximate creation time.
- `gid_x` hides creation time using keyed reversible encryption.
- `gid_x` should be used for public URLs when timestamp privacy matters.

Do not say:

- Zero collision.
- Impossible to guess.
- Military-grade.
- Solves all ID problems.

## Database Principle

Preferred storage is always the 16-byte binary value.

Text fallback is acceptable when binary storage is inconvenient:

```text
CHAR(22), VARCHAR(22), TEXT with length check, or equivalent
```

Public APIs may expose `gid_s` internally or `gid_x` externally depending on privacy requirements.

## Multi-Language Expansion Rule

Do not start every language at once.

Execution order:

- Finish the JS/TS implementation end to end.
- Lock spec behavior with test vectors.
- Use the same vectors for every future language.
- Repeat the same standard for each language package.
- Do not allow language-specific behavior to change the standard.

Future languages should follow the JS/TS behavior and conformance vectors unless the official spec changes first.

## Non-Negotiables

- 16 bytes means 16 bytes.
- 22 characters means exactly 22 characters.
- Sortable text must sort the same way as bytes.
- `gid_s` remains the identity.
- `gid_x` remains a projection.
- No central coordinator.
- No node ID.
- No worker ID.
- No machine fingerprint.
- No timestamp hiding claims for `gid_s`.
- No stable release without conformance tests.
- No stable release unless GID-128 ID creation is fastest among measured competitor libraries in the same JS runtime.
- No performance claim without recorded benchmark numbers, runtime versions, package versions, hardware, and date.
