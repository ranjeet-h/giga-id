# Migration From UUID

GID-128 is not RFC UUID. It provides UUID-style helper names for easier adoption, but canonical output is the 22-character sortable `gid_s`.

Use:

- `gid()` instead of `uuid.v7()` or `uuid.v4()` for new IDs.
- `fromUuidString()` to import existing UUID-shaped bytes.
- `toUuidString()` only when a UUID-shaped display bridge is needed.
- `parseBytes()` and `stringify()` for byte/text conversion with GID semantics.

Storage migration:

1. Add a new 16-byte GID column.
2. Write GID values for new rows.
3. Backfill old rows if desired.
4. Keep UUID columns during transition.
5. Move external APIs to `gid_s` or prefixed `type_gid_s`.

