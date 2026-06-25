# GID-128 Feature Audit

Research date: 2026-06-25.

Goal: collect features expected from modern ID libraries, then map them to GID-128 without breaking `base-idea.md`.

## Researched Libraries / Standards

- `uuid`: RFC9562 UUID package with `NIL`, `MAX`, `parse`, `stringify`, `v1`, `v1ToV6`, `v3`, `v4`, `v5`, `v6`, `v6ToV1`, `v7`, `validate`, and `version`.
- `ulid`: sortable 26-char IDs, timestamp encode/decode helpers, monotonic generation helpers.
- `nanoid`: secure URL-friendly IDs, configurable size, custom alphabets, custom random, non-secure mode.
- `typeid-js`: typed prefixes, UUID bridges, byte bridges.

## Must-Have Public API

- [x] `gid()` default generator.
- [x] `Gid128.new()`.
- [x] `parse(text)`.
- [x] `fromBytes(bytes)`.
- [x] `fromHex(hex)`.
- [x] `toString()`.
- [x] `toBytes()`.
- [x] `toHex()`.
- [x] `toUuidString()`.
- [x] `timestampMs()`.
- [x] `compare(a, b)`.
- [x] `equals(other)`.
- [x] `publicEncode(id, key)`.
- [x] `publicDecode(text, key)`.

## UUID Ergonomics To Support

- [x] `NIL`.
- [x] `MAX`.
- [x] `parseBytes(text)`.
- [x] `stringify(bytes, offset?)`.
- [x] `validate(text)`.
- [x] `version(text)`.
- [x] `v1(options?)`.
- [x] `v3(name, namespace)`.
- [x] `v4(options?)`.
- [x] `v5(name, namespace)`.
- [x] `v6(options?)`.
- [x] `v7(options?)`.
- [x] `v1ToV6(text)`.
- [x] `v6ToV1(text)`.
- [x] Namespace constants: `DNS`, `URL`, `OID`, `X500`.

GID rule: these return GID-128 IDs or GID-128 bytes, not RFC UUID bytes with version/variant bit semantics.

## ULID Ergonomics To Add

- [x] `encodeTime(timestampMs)` returns sortable GID time prefix.
- [x] `decodeTime(text)` returns timestamp milliseconds from full GID text.
- [x] `monotonicFactory(options?)` returns independent generator.
- [x] `factory(options?)` returns independent generator with custom random source.
- [x] Explicit `randomSource` option for deterministic tests and embedded runtimes.

## NanoID Ergonomics To Add Carefully

- [x] `customAlphabet(alphabet, size)` equivalent only for non-canonical display IDs, not canonical GID.
- [x] `customRandom(alphabet, size, random)` equivalent only for non-canonical display IDs.
- [x] `nonSecure` mode only if clearly named and never default.
- [x] Collision calculator docs for non-canonical custom IDs.

GID rule: canonical `gid_s` always stays 22-char Base64Sort. Custom alphabets must not pretend to be canonical GID-128.

## TypeID / Stripe-Style Ergonomics To Add

- [x] Type prefixes: `withPrefix(type, id)` -> `type_gidtext`.
- [x] `parsePrefixed(text, expectedType?)`.
- [x] `getType(text)`.
- [x] `getSuffix(text)`.
- [x] `fromUuidString(uuid)`.
- [x] `fromUuidBytes(bytes)`.
- [x] `toUuidString(id)`.
- [x] `toUuidBytes(id)`.

GID rule: prefix is display/API metadata only. Stored identity remains 16 bytes.

## Database / ORM Utilities Needed

- [x] `toBuffer()` alias for Node `Buffer` users.
- [x] `fromBuffer(buffer)`.
- [x] `toSQLHex()` / `fromSQLHex()` helpers.
- [x] PostgreSQL `BYTEA` examples.
- [x] MySQL `BINARY(16)` examples.
- [x] SQLite `BLOB` examples.
- [ ] Prisma helper.
- [ ] Drizzle helper.
- [ ] SQLAlchemy helper later.

## Public Token Utilities Needed

- [x] `publicEncode(id, key)`.
- [x] `publicDecode(text, key)`.
- [x] Key ring wrapper support: `publicEncodeWithKeyId(id, { kid, key })`.
- [x] Key rotation wrapper decode: `publicDecodeWithKeyring(text, keyring)`.
- [x] `isPublicToken(text)` syntax check.
- [x] Clear docs: `gid_x` is reversible privacy projection, not authentication.

## Performance / Benchmark Utilities Needed

- [x] Ranked benchmark table.
- [x] Overall-fastest release gate.
- [x] UUIDv4 baseline.
- [x] UUIDv7 baseline.
- [x] NanoID, ULID, KSUID, CUID, CUID2, XID comparison.
- [x] Save benchmark JSON to `bench-results/`.
- [x] Add benchmark history docs.
- [ ] Add browser benchmark.
- [ ] Add Deno/Bun benchmark.

## Test / Conformance Utilities Needed

- [x] `spec/test-vectors.json`.
- [x] 100% JS line coverage gate.
- [x] Expand JSON vectors to include public token deterministic vectors.
- [x] Expand JSON vectors to include v3/v5/derive deterministic vectors.
- [x] Expand JSON vectors to include prefixed IDs.
- [x] Build language-agnostic conformance runner docs.

## Documentation Needed

- [x] `base-idea.md`.
- [x] `spec/spec.md`.
- [x] `spec/encoding.md`.
- [x] `spec/security.md`.
- [x] `spec/api.md`.
- [x] `spec/uuid-parity.md`.
- [x] `spec/prefixes.md`.
- [x] `spec/public-token-keyring.md`.
- [x] `spec/conformance.md`.
- [x] `docs/js.md`.
- [x] `docs/migration-from-uuid.md`.
- [x] `docs/migration-from-ulid.md`.
- [x] `docs/migration-from-nanoid.md`.

## Priority Order

1. Expand conformance vectors for every current API.
2. Add ULID-style `encodeTime`, `decodeTime`, and `monotonicFactory`.
3. Add TypeID-style prefixes.
4. Add public token keyring support.
5. Add DB helpers.
6. Add browser/Deno/Bun benchmark runs.
7. Add migration docs.
