# GID-128

GID-128 is a 128-bit, time-sortable, coordination-free identifier format with:

- 16-byte canonical binary storage.
- 22-character sortable URL-safe text form (`gid_s`).
- 22-character opaque public-token form (`gid_x`).

Current implementation priority is JavaScript / TypeScript first through `@gid128/core`.

## Quickstart

```ts
import { gid, parse, publicEncode, publicDecode, withPrefix } from "@gid128/core";

const id = gid();
const text = id.toString();
const bytes = id.toBytes();
const timestampMs = id.timestampMs();

const key = crypto.getRandomValues(new Uint8Array(32));
const publicId = publicEncode(id, key);
const original = publicDecode(publicId, key);
const apiId = withPrefix("order", id);

parse(text).equals(original);
```

Use `gid_s` as the database identity. Use `gid_x` when public URLs or API output should hide timestamp and sort order.

## Local Validation

No GitHub CI/CD is configured. Validate locally:

```bash
npm run validate
```

This runs:

- TypeScript build.
- Unit and conformance tests.
- Type checks.
- Performance benchmarks for implemented languages.

The benchmark gate requires `gid()` generation to be fastest among measured competitor libraries in each implemented language runtime. UUIDv4 and UUIDv7 are reported as baselines where available.

Long-running duplicate checks are manual because they intentionally allocate a large set of generated IDs:

```bash
npm run collision:proof
npm run collision:check
GID128_COLLISION_COUNT=10000000 npm run collision:check
```

`collision:proof` is the fast proof-style check. It exhaustively verifies a reduced tail space and overflow boundary shape so we test the invariant that prevents repeats, not just a large sample.

By default this uses `GID128_COLLISION_MODE=monotonic`, which stores only the previous ID. This scales to very large counts because GID-128 must be strictly increasing in a single process; any duplicate would be non-increasing. For smaller exact set-backed checks, run:

```bash
GID128_COLLISION_MODE=exact GID128_COLLISION_COUNT=1000000 npm run collision:check
```

Runs estimated above 24 hours are rejected unless `GID128_COLLISION_FORCE=1` is set.

`collision:check` runs both JS and Python public bindings even though both use the same Rust core, because wrapper batching bugs can still cause duplicate output.

Useful docs:

- [Base idea](base-idea.md)
- [JS/TS usage](docs/js.md)
- [Conformance](spec/conformance.md)
- [Public token keyrings](spec/public-token-keyring.md)
- [Database storage](spec/db-storage.md)

Examples:

- [Node.js](examples/nodejs)
- [Browser Vite](examples/browser-vite)
- [Python](examples/python)
