# Security

Report security issues privately to the project maintainer until a public disclosure process exists.

Security model:

- `gid_s` is sortable and exposes approximate creation time.
- `gid_x` hides timestamp and sort order using a 32-byte AES key.
- `gid_x` is reversible privacy projection, not authentication.
- Applications must still perform authorization checks.
- Claims such as "zero collision" or "impossible to guess" are not allowed.

Before release, run:

```bash
npm audit
npm run validate
```

