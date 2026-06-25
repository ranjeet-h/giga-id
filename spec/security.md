# GID-128 Security

`gid_s` has 80 bits of entropy in the tail and exposes approximate creation time through the upper 48 bits.

Use `gid_x` when public identifiers should not reveal creation time:

```text
gid_x = Base64Sort(AES-256-PRP(secret_key, gid_s_binary))
```

Rules:

- `gid_x` requires a 32-byte key.
- `gid_x` is reversible by a server that has the key.
- `gid_x` is not sortable.
- `gid_x` should not be treated as authenticated data.
- Wrong-key decode may produce a syntactically valid but incorrect `Gid128`.

Avoid claims such as zero collision, impossible to guess, military-grade, or solves all ID problems.
