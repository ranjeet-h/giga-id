# @gid128/core

Pure TypeScript implementation of GID-128.

```ts
import {
  gid,
  parse,
  publicEncode,
  publicDecode,
  publicEncodeWithKeyId,
  publicDecodeWithKeyring,
  encodeTime,
  withPrefix
} from "@gid128/core";

const id = gid();
const text = id.toString();
const bytes = id.toBytes();
const timestamp = id.timestampMs();

const key = crypto.getRandomValues(new Uint8Array(32));
const publicId = publicEncode(id, key);
const original = publicDecode(publicId, key);
const keyedPublicId = publicEncodeWithKeyId(id, { kid: "k1", key });
const alsoOriginal = publicDecodeWithKeyring(keyedPublicId, { k1: key });
const timePrefix = encodeTime(id.timestampMs());
const orderId = withPrefix("order", id);

parse(text).equals(original);
parse(text).equals(alsoOriginal);
```

`publicId` is the 22-character `gid_x`. `keyedPublicId` is a wrapper for key rotation, not canonical `gid_x`.

Browser usage is ESM/bundler-compatible and requires `globalThis.crypto.getRandomValues`.

`customAlphabet`, `customRandom`, and `nonSecure` create display-only IDs. They do not replace canonical 22-character GID-128 text.

Local validation:

```bash
npm run validate
```
