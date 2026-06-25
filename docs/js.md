# JavaScript / TypeScript Usage

Package:

```bash
npm install @gid128/core
```

Runtime:

- Node/Bun: works directly from the ESM package.
- Browser: use a modern bundler that preserves ESM and provides `globalThis.crypto.getRandomValues`.
- `toBuffer()` returns a Node `Buffer` when `Buffer` exists, otherwise a `Uint8Array`.

Core:

```ts
import { gid, parse } from "@gid128/core";

const id = gid();
const text = id.toString();
const bytes = id.toBytes();
const hex = id.toHex();
const timestampMs = id.timestampMs();

parse(text).equals(id);
```

Public token:

```ts
import { publicEncode, publicDecode } from "@gid128/core";

const key = crypto.getRandomValues(new Uint8Array(32));
const publicId = publicEncode(id, key);
const original = publicDecode(publicId, key);
```

Key rotation:

```ts
import { publicEncodeWithKeyId, publicDecodeWithKeyring } from "@gid128/core";

const token = publicEncodeWithKeyId(id, { kid: "k1", key });
const original = publicDecodeWithKeyring(token, { k1: key });
```

Prefixes:

```ts
import { withPrefix, parsePrefixed } from "@gid128/core";

const apiId = withPrefix("order", id);
const parsed = parsePrefixed(apiId, "order");
```

Database helpers:

```ts
import { toBuffer, fromBuffer, toSQLHex, fromSQLHex } from "@gid128/core";

const binary = toBuffer(id);
const same = fromBuffer(binary);
const sqlHex = toSQLHex(id);
const fromSql = fromSQLHex(sqlHex);
```

Rule:

Use `gid_s` as the stored identity. Use `gid_x` only when public output should not reveal timestamp or sort order.
