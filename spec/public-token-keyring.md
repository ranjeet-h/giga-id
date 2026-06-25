# GID-128 Public Token Keyrings

`gid_x` is a reversible privacy projection of the same 16-byte GID. It hides timestamp and sort order for public URLs, but it is not an authentication token.

Canonical keyless shape:

```text
gid_x
```

Keyed rotation wrapper shape:

```text
kid_gid_x
```

Rules:

- AES key length is exactly 32 bytes.
- `kid` must match `/^[A-Za-z0-9][A-Za-z0-9.-]{0,31}$/`.
- `kid` selects a key. It is not secret.
- `kid_gid_x` is not canonical `gid_x`; it is a transport wrapper around one 22-character `gid_x`.
- Decode must fail when a keyed token is passed with a raw key instead of a keyring.
- Decode must fail when no key exists for the token `kid`.
- A decoded value is only the reversible GID projection. Applications must still authorize access.
- Store only canonical `gid_s` bytes by default. Generate `gid_x` at the API boundary.

Rotation pattern:

1. Keep old keys in the decode keyring.
2. Encode new public IDs with the newest `{ kid, key }`.
3. Remove old keys only after all old public links expire or are migrated.
