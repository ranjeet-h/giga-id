# Node.js Example

Run from repo root:

```bash
npm run example:node
```

This builds the bundled Rust NAPI addon, builds `@gid128/core`, and runs `basic.mjs`.

The example prints:

- `backend`: should be `rust-napi` with `fallback: false`.
- `gid_s`: canonical database ID.
- `gid_x`: public URL/API token.
- `dbLookupId`: decoded canonical ID to use for database lookup.
