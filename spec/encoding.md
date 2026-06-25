# GID-128 Encoding

GID-128 uses a sortable URL-safe Base64 alphabet:

```text
-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz
```

The alphabet is ordered by ASCII code point, so lexicographic text order follows numeric encoded value order.

Rules:

- Encode exactly 16 bytes to exactly 22 characters.
- Decode exactly 22 characters to exactly 16 bytes.
- No padding is allowed.
- Text is case-sensitive.
- Invalid characters are rejected.
- The final character carries only the final 2 data bits and must have its lower 4 bits zero in canonical text.
