# GID-128 Encoding

GID-128 uses a clean URL-safe Base64-style alphabet:

```text
0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~
```

The alphabet intentionally avoids `-` so generated IDs do not start or end with a dash. Binary storage is the primary sortable representation. Do not rely on raw ASCII text sort for canonical ordering.

Rules:

- Encode exactly 16 bytes to exactly 22 characters.
- Decode exactly 22 characters to exactly 16 bytes.
- No padding is allowed.
- Text is case-sensitive.
- Invalid characters are rejected.
- The final character carries only the final 2 data bits and must have its lower 4 bits zero in canonical text.
