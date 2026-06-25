# GID-128 Prefixes

Prefixes are display and API metadata only. They are not part of canonical GID-128 identity.

Canonical identity remains:

```text
16 bytes -> 22-character gid_s
```

Prefixed shape:

```text
type_gid_s
```

Rules:

- `type` must match `/^[a-z][a-z0-9_]{0,62}$/`.
- The suffix must be a valid canonical 22-character `gid_s`.
- Store the 16-byte GID in databases.
- Use prefixes at API boundaries when resource type clarity helps.
- Do not encode tenant, node, worker, region, or machine identity into prefixes.

Example:

```text
order_-------0--------------
```

