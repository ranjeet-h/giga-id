# GID-128

[![npm](https://img.shields.io/npm/v/@gid128/core?label=npm%20%40gid128%2Fcore)](https://www.npmjs.com/package/@gid128/core)
[![PyPI](https://img.shields.io/pypi/v/gid128?label=PyPI%20gid128)](https://pypi.org/project/gid128/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-ready-3178c6.svg)](packages/js)
[![Python](https://img.shields.io/badge/Python-3.9%2B-3776ab.svg)](packages/python)

Fast, sortable, 128-bit identifiers for databases, APIs, logs, and public URLs.

GID-128 gives you a compact canonical ID that sorts by creation time, stores as exactly
16 bytes, renders as 22 URL-safe characters, and can be projected into opaque public
tokens when you do not want to expose timestamp order.

```text
--------------------+----------------------------------------+
| Unix ms time (48)  | Monotonic entropy tail (80)            |
+--------------------+----------------------------------------+
```

Example generated ID:

```text
gid_s: 0PxC8imSolN0rarB5KBnJW
hex:   019f0c22dc5ccf05c0da5d8b1542f24e
       [ms time  ][monotonic tail    ]
        ms time     monotonic entropy tail
```

The first 6 bytes, `019f0c22dc5c`, are the Unix millisecond timestamp. The
remaining 10 bytes, `cf05c0da5d8b1542f24e`, are the monotonic entropy tail that
keeps IDs unique and ordered when many IDs are generated in the same millisecond.

```ts
import { gid } from "@gid128/core";

const id = gid();

id.toString();     // 22-character sortable text
id.toBytes();      // 16-byte canonical storage
id.timestampMs();  // creation timestamp in milliseconds
```

```python
from gid128 import gid

id = gid()

str(id)            # 22-character sortable text
id.to_bytes()      # 16-byte canonical storage
id.timestamp_ms    # creation timestamp in milliseconds
```

## Why GID-128?

- **Sortable by time**: generated IDs preserve chronological order without a central service.
- **Small and database-friendly**: canonical identity is exactly 16 bytes.
- **Short text form**: canonical `gid_s` text is 22 URL-safe characters.
- **Opaque public tokens**: `gid_x` hides timestamp and sort order for URLs and API output.
- **Monotonic generation**: same-process generation remains strictly increasing within a millisecond.
- **Multi-language spec**: JavaScript/TypeScript and Python are implemented now, with room for more runtimes.
- **Native performance**: Rust-backed Node and Python bindings are used for production speed.

## Packages

| Runtime | Package | Install |
| --- | --- | --- |
| JavaScript / TypeScript | [`@gid128/core`](https://www.npmjs.com/package/@gid128/core) | `npm install @gid128/core` |
| Python | [`gid128`](https://pypi.org/project/gid128/) | `pip install gid128` or `uv add gid128` |

More languages can follow the same specification later. Start with the shared docs in
[`spec/`](spec) when adding a new implementation.

## Installation

### JavaScript / TypeScript

```bash
npm install @gid128/core
```

```bash
pnpm add @gid128/core
```

```bash
yarn add @gid128/core
```

The package is ESM-first and works in Node, Bun, and modern browser bundlers. Browser
usage requires `globalThis.crypto.getRandomValues`.

### Python

```bash
pip install gid128
```

```bash
uv add gid128
```

Python requires 3.9 or newer.

## Quick Start

### JavaScript / TypeScript

```ts
import {
  gid,
  parse,
  publicEncode,
  publicDecode,
  withPrefix,
  parsePrefixed,
  toBuffer,
  fromBuffer
} from "@gid128/core";

const id = gid();

const text = id.toString();
const bytes = id.toBytes();
const timestamp = id.timestampMs();

const same = parse(text);
same.equals(id); // true

const dbValue = toBuffer(id);
const fromDb = fromBuffer(dbValue);

const key = crypto.getRandomValues(new Uint8Array(32));
const publicId = publicEncode(id, key);
const original = publicDecode(publicId, key);

const orderId = withPrefix("order", id);
const parsedOrder = parsePrefixed(orderId, "order");
```

### Python

```python
from gid128 import (
    gid,
    parse,
    public_encode,
    public_decode,
    with_prefix,
    parse_prefixed,
    to_buffer,
    from_buffer,
)

id = gid()

text = str(id)
bytes_value = id.to_bytes()
timestamp = id.timestamp_ms

same = parse(text)
assert same == id

db_value = to_buffer(id)
from_db = from_buffer(db_value)

key = bytes([1]) * 32
public_id = public_encode(id, key)
original = public_decode(public_id, key)

order_id = with_prefix("order", id)
parsed_order = parse_prefixed(order_id, "order")
```

## Text Forms

| Form | Length | Purpose |
| --- | ---: | --- |
| `gid_s` | 22 chars | Canonical sortable URL-safe text. Use for logs, APIs, and debugging. |
| `gid_x` | 22 chars | Opaque public projection. Use when URLs or external APIs should not reveal timestamp order. |
| bytes | 16 bytes | Canonical storage. Use for database primary keys, joins, and indexes. |
| prefixed | variable | Human-friendly API IDs such as `order_<gid_s>`. Prefixes are display helpers, not the canonical identity. |

Recommended rule:

```text
Store 16-byte GID values internally.
Expose gid_s when sortable text is acceptable.
Expose gid_x when public output should hide timestamp and sort order.
```

## JavaScript API

```ts
import {
  gid,
  parse,
  fromBytes,
  fromHex,
  compare,
  publicEncode,
  publicDecode,
  publicEncodeWithKeyId,
  publicDecodeWithKeyring,
  encodeTime,
  decodeTime,
  withPrefix,
  parsePrefixed,
  toBuffer,
  fromBuffer,
  toSQLHex,
  fromSQLHex,
  toUuidString,
  fromUuidString,
  customAlphabet,
  customRandom,
  nonSecure
} from "@gid128/core";
```

| Area | Exports |
| --- | --- |
| Canonical IDs | `gid`, `Gid128`, `parse`, `fromBytes`, `fromHex`, `compare`, `validate` |
| Binary and DB | `toBuffer`, `fromBuffer`, `toSQLHex`, `fromSQLHex`, `to_bytes`, `from_bytes` |
| Public tokens | `publicEncode`, `publicDecode`, `publicEncodeWithKeyId`, `publicDecodeWithKeyring` |
| Prefixes | `withPrefix`, `parsePrefixed`, `getType`, `getSuffix` |
| Time helpers | `encodeTime`, `decodeTime`, `timestampFromBytes`, `monotonicFactory`, `factory` |
| UUID compatibility | `toUuidString`, `fromUuidString`, `toUuidBytes`, `fromUuidBytes`, `derive` |
| Display-only IDs | `customAlphabet`, `customRandom`, `nonSecure` |

Full JavaScript docs: [`docs/js.md`](docs/js.md)

## Python API

```python
from gid128 import (
    gid,
    Gid128,
    parse,
    from_bytes,
    from_hex,
    compare,
    public_encode,
    public_decode,
    public_encode_with_key_id,
    public_decode_with_keyring,
    encode_time,
    decode_time,
    with_prefix,
    parse_prefixed,
    to_buffer,
    from_buffer,
    to_sql_hex,
    from_sql_hex,
    to_uuid_string,
    from_uuid_string,
    custom_alphabet,
    custom_random,
    non_secure,
)
```

| Area | Exports |
| --- | --- |
| Canonical IDs | `gid`, `Gid128`, `parse`, `from_bytes`, `from_hex`, `compare`, `validate` |
| Binary and DB | `to_buffer`, `from_buffer`, `to_sql_hex`, `from_sql_hex`, `gid_bytes` |
| Public tokens | `public_encode`, `public_decode`, `public_encode_with_key_id`, `public_decode_with_keyring` |
| Prefixes | `with_prefix`, `parse_prefixed`, `get_type`, `get_suffix` |
| Time helpers | `encode_time`, `decode_time`, `timestamp_from_bytes`, `monotonic_factory`, `factory` |
| UUID compatibility | `v1`, `v3`, `v4`, `v5`, `v6`, `v7`, `to_uuid_string`, `from_uuid_string` |
| Display-only IDs | `custom_alphabet`, `custom_random`, `non_secure` |

Python package docs: [`packages/python/README.md`](packages/python/README.md)

## Public Tokens

Use the canonical sortable token internally, and generate an opaque public token
when exposing IDs outside your system.

```text
Private/internal gid_s: 0PxC8imSolN0rarB5KBnJW
Prefixed API ID:        order_0PxC8imSolN0rarB5KBnJW
Public gid_x:           peMNPstYbdJ0~8KWdbpefW
```

The private `gid_s` keeps timestamp sort order. The public `gid_x` is generated
from the same ID with a 32-byte key, so it can be decoded by your service but does
not reveal timestamp order in URLs or API responses.

```ts
import { parse, publicEncode, publicDecode } from "@gid128/core";

const id = parse("0PxC8imSolN0rarB5KBnJW");
const key = new Uint8Array(32).fill(1);

const privateId = id.toString();       // "0PxC8imSolN0rarB5KBnJW"
const publicId = publicEncode(id, key); // "peMNPstYbdJ0~8KWdbpefW"
const same = publicDecode(publicId, key);
```

```python
from gid128 import parse, public_encode, public_decode

id = parse("0PxC8imSolN0rarB5KBnJW")
key = bytes([1]) * 32

private_id = str(id)                    # "0PxC8imSolN0rarB5KBnJW"
public_id = public_encode(id, key)      # "peMNPstYbdJ0~8KWdbpefW"
same = public_decode(public_id, key)
```

For key rotation, use keyed public tokens:

- JavaScript: `publicEncodeWithKeyId` and `publicDecodeWithKeyring`
- Python: `public_encode_with_key_id` and `public_decode_with_keyring`

See [`spec/public-token-keyring.md`](spec/public-token-keyring.md).

## Database Storage

Use the 16-byte canonical value for primary keys and indexed joins.

```sql
-- PostgreSQL
CREATE TABLE orders (
  id BYTEA PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

```sql
-- MySQL
CREATE TABLE orders (
  id BINARY(16) PRIMARY KEY,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

If your database or ORM needs text, use `gid_s`. If you need public external IDs,
store the canonical bytes and derive `gid_x` at the boundary.

More storage notes: [`spec/db-storage.md`](spec/db-storage.md)

## Benchmarks

Latest checked-in benchmark snapshots:

| Runtime | GID generation | Environment |
| --- | ---: | --- |
| Node.js | 19.1M ops/sec | Node v22.16.0, Apple M4, darwin arm64 |
| Python | 1.2M ops/sec | Python 3.14.4, darwin arm64 |

Generation benchmark comparisons from the repo snapshots:

| Runtime | Compared against | Result |
| --- | --- | --- |
| Node.js | UUID v4, UUID v7, NanoID, XID, CUID, KSUID, ULID, CUID2 | GID-128 is fastest in the checked-in run. |
| Python | UUID v4, UUID v7, NanoID, KSUID, ULID | GID-128 is fastest in the checked-in run. |

Benchmark results are machine-dependent. Re-run them locally before using numbers in
external marketing or performance-sensitive decisions.

```bash
npm run bench
npm run bench:python
```

Snapshots:

- [`bench-results/latest-js-node.json`](bench-results/latest-js-node.json)
- [`bench-results/latest-python.json`](bench-results/latest-python.json)

## Examples

- [Node.js](examples/nodejs)
- [Browser Vite](examples/browser-vite)
- [Python](examples/python)

## Documentation

- [JavaScript / TypeScript usage](docs/js.md)
- [GID-128 specification](spec/spec.md)
- [API shape](spec/api.md)
- [Encoding](spec/encoding.md)
- [Database storage](spec/db-storage.md)
- [Public token keyrings](spec/public-token-keyring.md)
- [Security notes](spec/security.md)
- [Conformance](spec/conformance.md)
- [Migration from UUID](docs/migration-from-uuid.md)
- [Migration from ULID](docs/migration-from-ulid.md)
- [Migration from NanoID](docs/migration-from-nanoid.md)

## Local Development

Install dependencies from the repo root:

```bash
npm install
```

Run the full local validation suite:

```bash
npm run validate
```

This runs the TypeScript build, JS tests, type checks, Python validation, conformance
checks, and benchmark gates configured in the repo.

Useful focused commands:

```bash
npm run test
npm run python:validate
npm run collision:proof
npm run collision:check
```

Long collision runs can be configured with:

```bash
GID128_COLLISION_COUNT=10000000 npm run collision:check
```

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`SECURITY.md`](SECURITY.md).

## License

MIT. See [`LICENSE`](LICENSE).
