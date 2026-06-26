# GID-128 Conformance

Every language implementation must pass `spec/test-vectors.json` before release.

Required checks:

- Alphabet exactly equals `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz~`.
- Valid vectors decode from text to bytes and encode from bytes to text.
- Timestamp vectors decode the first 48 bits as unsigned big-endian Unix milliseconds.
- Invalid text vectors are rejected.
- Sort vectors prove binary byte sort order. Raw text sort is not canonical.
- Public token vectors round-trip with the fixed 32-byte key.
- Deterministic namespace vectors match `v3`, `v5`, and SHA-256 `derive`.
- Prefix vectors parse as display metadata without changing the 16-byte identity.

Porting rule:

The JS/TS implementation is the first executable reference for v0.1. Other languages should copy the test vectors first, then implement until those tests pass.
