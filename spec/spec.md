# GID-128 Specification

Version: draft-0.

GID-128 is a 128-bit, time-sortable, coordination-free identifier format.

## Binary Layout

```text
+--------------------+----------------------------------------+
| Unix MS Time (48)  | Monotonic Entropy Tail (80)            |
+--------------------+----------------------------------------+
```

- Total size: 16 bytes.
- Byte order: big-endian.
- `timestamp_ms`: unsigned 48-bit Unix epoch milliseconds.
- `tail`: unsigned 80-bit monotonic entropy tail.
- Canonical identity: the 16-byte binary value.

## Text Forms

- `gid_s`: clean 22-character URL-safe Base64Sort text.
- `gid_x`: opaque 22-character public projection.

The 16-byte binary GID is the primary sortable database identity. `gid_s` is the canonical text form. `gid_x` is a public projection created from the same 16-byte value.

## Generation

If `now_ms > last_ms`, generate a random 80-bit tail.

If `now_ms <= last_ms`, keep `timestamp_ms = max(now_ms, last_ms)` and increment the previous tail by a random positive increment.

If the 80-bit tail overflows, wait for the next millisecond and generate a new random 80-bit tail.
