# Browser Vite Example

Run from repo root:

```bash
npm run example:browser
```

Then open the localhost URL printed by Vite.

Current status: the Rust WASM core builds, but browser package glue is not wired yet. This example now reports that status clearly. Once WASM glue is added, it should print the same `gid_s`, `gid_x`, and `dbLookupId` flow as Node and Python.
