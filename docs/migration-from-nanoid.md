# Migration From Nano ID

Nano ID is excellent for compact random public IDs. GID-128 is for sortable 128-bit identities with binary storage.

Use:

- `gid()` when you need sort order, timestamp extraction, and binary storage.
- `publicEncode(id, key)` when public output should hide timestamp.
- `customAlphabet()` only for display-only random IDs, not canonical GID identity.

Do not replace canonical GID text with a custom alphabet. Canonical `gid_s` is always 22-character Base64Sort.

