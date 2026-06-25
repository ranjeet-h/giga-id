# UUID Feature Parity For GID-128

Goal: support UUID library ergonomics while preserving GID-128 base idea.

Important rule: GID-128 does not pretend to emit RFC UUIDs. UUID-style functions below return GID-128 text or GID-128 bytes. They exist under `uuidCompat` for migration ergonomics while the primary public API stays GID-first.

## Supported UUID-Style Surface

| UUID package feature | GID-128 equivalent | Status |
| --- | --- | --- |
| `NIL` | `uuidCompat.NIL` 22-char zero GID | Supported |
| `MAX` | `uuidCompat.MAX` 22-char max GID | Supported |
| `parse(str)` | `uuidCompat.parseBytes(gidText)` | Supported |
| `stringify(bytes)` | `uuidCompat.stringify(bytes)` | Supported |
| `validate(str)` | `uuidCompat.validate(gidText)` | Supported |
| `version(str)` | `uuidCompat.version(gidText)` returns GID spec version | Supported |
| `v1()` | `uuidCompat.v1()` returns GID-128 time-sortable ID; no node/clockseq leak | Supported |
| `v3(name, namespace)` | `uuidCompat.v3()` returns deterministic GID using MD5 namespace hash | Supported |
| `v4()` | `uuidCompat.v4()` returns normal GID-128 ID, not random-only UUID | Supported |
| `v5(name, namespace)` | `uuidCompat.v5()` returns deterministic GID using SHA-1 namespace hash | Supported |
| `v6()` | `uuidCompat.v6()` returns GID-128 time-sortable ID | Supported |
| `v7()` | `uuidCompat.v7()` returns GID-128 time-sortable ID | Supported |
| `v1ToV6(str)` | `uuidCompat.v1ToV6()` validates and returns GID text unchanged | Supported |
| `v6ToV1(str)` | `uuidCompat.v6ToV1()` validates and returns GID text unchanged | Supported |

## Namespace Constants

UUID namespace constants are exposed under `uuidCompat` for deterministic derivation compatibility:

- `DNS`
- `URL`
- `OID`
- `X500`

## GID-Native Additions

- `derive(name, namespace, "sha256")`: deterministic GID using stronger default hash.
- `fromUuidString(uuid)`: migration bridge from UUID text to same 16 bytes as GID.
- `toUuidString(id)`: compatibility string projection of GID bytes.
- `fromUuidBytes(bytes)`: same bytes as GID.
- `toUuidBytes(id)`: same bytes as UUID byte array.

## Semantics Preserved From Base Idea

- No node ID.
- No worker ID.
- No MAC address.
- No random-only identity as default.
- `gid_s` remains 16-byte database identity.
- `gid_x` remains keyed opaque public projection.
- 22-char text stays canonical GID text.
