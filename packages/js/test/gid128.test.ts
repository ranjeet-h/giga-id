import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  BASE64SORT_ALPHABET,
  Gid128,
  Gid128Error,
  Gid128Generator,
  backend,
  backendInfo,
  compare,
  customAlphabet,
  customRandom,
  decodeTime,
  derive,
  encodeTime,
  factory,
  decodeBase64Sort,
  encodeBase64Sort,
  from_bytes,
  fromBytes,
  fromBuffer,
  fromHex,
  fromSQLHex,
  fromUuidString,
  getSuffix,
  getType,
  gid,
  gidBytes,
  isPublicToken,
  isKeyedPublicToken,
  monotonicFactory,
  nonSecure,
  max,
  nil,
  parse,
  parsePrefixed,
  publicDecode,
  publicDecodeWithKeyring,
  publicEncode,
  publicEncodeWithKeyId,
  sqlHexToBytes,
  timestampFromBytes,
  timestampMs,
  to_bytes,
  toBuffer,
  toSQLHex,
  to_string,
  toUuidString,
  validate,
  uuidCompat,
  withPrefix
} from "../src/index.js";

const vectors = JSON.parse(
  readFileSync(join(import.meta.dirname, "../../../spec/test-vectors.json"), "utf8")
) as {
  alphabet: string;
  valid: Array<{ timestampMs: number; hex: string; text: string }>;
  invalidText: string[];
  sortOrder: string[];
  publicToken: { hex: string; keyHex: string; token: string; keyedToken: string };
  deterministic: { name: string; namespace: string; v3: string; v5: string; deriveSha256: string };
  prefixed: { type: string; suffix: string; text: string };
  clockRollback: { times: number[]; tailHex: string; increment: number; expectedHex: string[] };
  overflow: { time: number; waitTime: number; firstTailHex: string; increment: number; expectedHex: string[] };
  malformedKeys: { shortKeyLength: number; badKid: string };
};

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

describe("GID-128 vectors", () => {
  it("uses the spec alphabet", () => {
    expect(BASE64SORT_ALPHABET).toBe(vectors.alphabet);
  });

  it("exposes stable backend-compatible API aliases", () => {
    const id = gid();
    const bytes = gidBytes();

    expect(backend.kind).toBe("native");
    expect(backend.name).toBe("rust-napi");
    expect(backend.fallback).toBe(false);
    expect(backendInfo()).toEqual(backend);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes).toHaveLength(16);
    expect(from_bytes(id.toBytes()).equals(id)).toBe(true);
    expect(to_string(id)).toBe(id.toString());
    expect(to_bytes(id)).toEqual(id.toBytes());
    expect(timestampMs(id)).toBe(id.timestampMs());
    expect(timestampMs(id.toString())).toBe(id.timestampMs());
    expect(validate(id.toString())).toBe(true);
  });

  it("encodes and decodes valid vectors", () => {
    for (const vector of vectors.valid) {
      const id = fromHex(vector.hex);
      expect(id.toString()).toBe(vector.text);
      expect(id.toHex()).toBe(vector.hex);
      expect(id.timestampMs()).toBe(vector.timestampMs);
      expect(parse(vector.text).toHex()).toBe(vector.hex);
      expect(encodeBase64Sort(hexToBytes(vector.hex))).toBe(vector.text);
      expect(Buffer.from(decodeBase64Sort(vector.text)).toString("hex")).toBe(vector.hex);
    }
  });

  it("rejects invalid text", () => {
    for (const text of vectors.invalidText) {
      expect(() => parse(text)).toThrow(Gid128Error);
    }
  });

  it("keeps binary sort order canonical", () => {
    const ids = vectors.sortOrder.map(fromHex);
    const byteSorted = [...ids].sort(compare);
    expect(byteSorted.map((id) => id.toHex())).toEqual(vectors.sortOrder);
  });

  it("checks deterministic public, namespace, and prefix vectors", () => {
    const id = fromHex(vectors.publicToken.hex);
    const key = hexToBytes(vectors.publicToken.keyHex);

    expect(publicEncode(id, key)).toBe(vectors.publicToken.token);
    expect(publicEncodeWithKeyId(id, { kid: "k1", key })).toBe(vectors.publicToken.keyedToken);
    expect(publicDecode(vectors.publicToken.token, key).equals(id)).toBe(true);
    expect(uuidCompat.v3(vectors.deterministic.name, vectors.deterministic.namespace)).toBe(
      vectors.deterministic.v3
    );
    expect(uuidCompat.v5(vectors.deterministic.name, vectors.deterministic.namespace)).toBe(
      vectors.deterministic.v5
    );
    expect(derive(vectors.deterministic.name, vectors.deterministic.namespace).toString()).toBe(
      vectors.deterministic.deriveSha256
    );
    expect(withPrefix(vectors.prefixed.type, vectors.prefixed.suffix)).toBe(vectors.prefixed.text);
  });

  it("checks generator edge vectors", () => {
    const rollbackTimes = [...vectors.clockRollback.times];
    const rollback = new Gid128Generator({
      nowMs: () => rollbackTimes.shift() ?? vectors.clockRollback.times.at(-1)!,
      randomBytes: () => hexToBytes(vectors.clockRollback.tailHex),
      randomIncrement: () => vectors.clockRollback.increment
    });
    expect([rollback.new().toHex(), rollback.new().toHex(), rollback.new().toHex()]).toEqual(
      vectors.clockRollback.expectedHex
    );

    let firstRandom = true;
    const overflow = new Gid128Generator({
      nowMs: () => vectors.overflow.time,
      randomBytes: (length) => {
        if (firstRandom) {
          firstRandom = false;
          return hexToBytes(vectors.overflow.firstTailHex);
        }
        return new Uint8Array(length);
      },
      randomIncrement: () => vectors.overflow.increment,
      waitNextMs: () => vectors.overflow.waitTime
    });
    expect([overflow.new().toHex(), overflow.new().toHex()]).toEqual(vectors.overflow.expectedHex);

    expect(() => publicEncode(fromHex(vectors.publicToken.hex), new Uint8Array(vectors.malformedKeys.shortKeyLength))).toThrow(
      Gid128Error
    );
    expect(() =>
      publicEncodeWithKeyId(fromHex(vectors.publicToken.hex), {
        kid: vectors.malformedKeys.badKid,
        key: hexToBytes(vectors.publicToken.keyHex)
      })
    ).toThrow(Gid128Error);
  });
});

describe("Gid128 API", () => {
  it("generates 22-char text and 16-byte IDs", () => {
    const id = gid();
    expect(id.toString()).toHaveLength(22);
    expect(id.toBytes()).toHaveLength(16);
    expect(id.toHex()).toMatch(/^[0-9a-f]{32}$/);
    expect(Gid128.parse(id.toString()).equals(id)).toBe(true);
  });

  it("copies byte inputs and outputs", () => {
    const input = hexToBytes("00000000000100000000000000000000");
    const id = fromBytes(input);
    input[15] = 1;
    expect(id.toHex()).toBe("00000000000100000000000000000000");

    const output = id.toBytes();
    output[15] = 1;
    expect(id.toHex()).toBe("00000000000100000000000000000000");
  });

  it("rejects malformed bytes and hex", () => {
    expect(() => fromBytes(new Uint8Array(15))).toThrow(Gid128Error);
    expect(() => fromBytes([0, 1, 256])).toThrow(Gid128Error);
    expect(() => fromHex("abc")).toThrow(Gid128Error);
    expect(() => fromHex("g".repeat(32))).toThrow(Gid128Error);
  });

  it("formats UUID-compatible text", () => {
    expect(fromHex("00112233445566778899aabbccddeeff").toUuidString()).toBe(
      "00112233-4455-6677-8899-aabbccddeeff"
    );
  });

  it("returns Node buffer aliases without mutating identity", () => {
    const id = fromHex("00112233445566778899aabbccddeeff");
    const buffer = id.toBuffer();
    buffer[0] = 0xff;
    expect(id.toHex()).toBe("00112233445566778899aabbccddeeff");
    expect(Buffer.isBuffer(toBuffer(id))).toBe(true);
    expect(fromBuffer(toBuffer(id)).equals(id)).toBe(true);
    expect(toSQLHex(id)).toBe("00112233445566778899aabbccddeeff");
    expect(fromSQLHex("00112233445566778899aabbccddeeff").equals(id)).toBe(true);
    expect(fromSQLHex("\\x00112233445566778899aabbccddeeff").equals(id)).toBe(true);
    expect(Buffer.from(sqlHexToBytes("00112233445566778899aabbccddeeff")).toString("hex")).toBe(
      id.toHex()
    );
    expect(Buffer.from(sqlHexToBytes("\\x00112233445566778899aabbccddeeff")).toString("hex")).toBe(
      id.toHex()
    );
  });
});

describe("generator behavior", () => {
  it("is monotonic within the same millisecond", () => {
    const generator = new Gid128Generator({
      nowMs: () => 100,
      randomBytes: (length) => new Uint8Array(length),
      randomIncrement: () => 1
    });

    const first = generator.new();
    const second = generator.new();
    const third = generator.new();

    expect(first.timestampMs()).toBe(100);
    expect(first.compare(second)).toBeLessThan(0);
    expect(second.compare(third)).toBeLessThan(0);
    expect(second.toHex()).toBe("00000000006400000000000000000001");
    expect(third.toHex()).toBe("00000000006400000000000000000002");
  });

  it("keeps monotonic order during clock rollback", () => {
    const times = [100, 99, 98];
    const generator = new Gid128Generator({
      nowMs: () => times.shift() ?? 98,
      randomBytes: (length) => new Uint8Array(length),
      randomIncrement: () => 1
    });

    const first = generator.new();
    const second = generator.new();
    const third = generator.new();

    expect(second.timestampMs()).toBe(100);
    expect(third.timestampMs()).toBe(100);
    expect(first.compare(second)).toBeLessThan(0);
    expect(second.compare(third)).toBeLessThan(0);
  });

  it("waits for next millisecond on tail overflow", () => {
    let waitCalled = false;
    let firstRandom = true;
    const generator = new Gid128Generator({
      nowMs: () => 100,
      randomBytes: (length) => {
        if (firstRandom) {
          firstRandom = false;
          return new Uint8Array(length).fill(0xff);
        }
        return new Uint8Array(length);
      },
      randomIncrement: () => 1,
      waitNextMs: () => {
        waitCalled = true;
        return 101;
      }
    });

    const first = generator.new();
    const second = generator.new();

    expect(first.toHex()).toBe("000000000064ffffffffffffffffffff");
    expect(second.timestampMs()).toBe(101);
    expect(second.toHex()).toBe("00000000006500000000000000000000");
    expect(waitCalled).toBe(true);
  });

  it("has no duplicates in a local collision smoke run", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10_000; i += 1) {
      const text = gid().toString();
      expect(seen.has(text)).toBe(false);
      seen.add(text);
    }
  });
});

describe("public opaque IDs", () => {
  it("encodes and decodes with a 32-byte key", () => {
    const id = fromHex("00000000000100000000000000000000");
    const key = new Uint8Array(32).fill(7);
    const publicId = publicEncode(id, key);

    expect(publicId).toHaveLength(22);
    expect(publicId).not.toBe(id.toString());
    expect(publicDecode(publicId, key).equals(id)).toBe(true);
    expect(id.publicEncode(key)).toBe(publicId);
  });

  it("rejects malformed keys", () => {
    const id = fromHex("00000000000100000000000000000000");
    expect(() => publicEncode(id, new Uint8Array(31))).toThrow(Gid128Error);
    expect(() => publicDecode(id.toString(), new Uint8Array(31))).toThrow(Gid128Error);
  });

  it("supports key ids and keyring decode", () => {
    const id = fromHex("00000000000100000000000000000000");
    const key = new Uint8Array(32).fill(9);
    const token = publicEncodeWithKeyId(id, { kid: "k1", key });

    expect(token.startsWith("k1_")).toBe(true);
    expect(isPublicToken(token)).toBe(false);
    expect(isKeyedPublicToken(token)).toBe(true);
    expect(publicDecodeWithKeyring(token, { k1: key }).equals(id)).toBe(true);
    expect(publicDecodeWithKeyring(token, [{ kid: "k1", key }]).equals(id)).toBe(true);
    expect(isPublicToken("a".repeat(22))).toBe(false);
    expect(isPublicToken("bad_token")).toBe(false);
    expect(() => publicDecode(token, key)).toThrow(Gid128Error);
    expect(() => publicDecodeWithKeyring(token, { k2: key })).toThrow(Gid128Error);
    expect(() => publicDecodeWithKeyring(token, [{ kid: "k2", key }])).toThrow(Gid128Error);
    expect(() => publicDecodeWithKeyring(id.toString(), { k1: key })).toThrow(Gid128Error);
    expect(() => publicDecodeWithKeyring("bad-kid_bad", { k1: key })).toThrow(Gid128Error);
    expect(isKeyedPublicToken("_bad")).toBe(false);
    expect(() => publicEncodeWithKeyId(id, { kid: "_bad", key })).toThrow(Gid128Error);
  });
});

describe("ULID/NanoID/TypeID-style ergonomics with GID semantics", () => {
  it("encodes and decodes time using the canonical GID prefix", () => {
    const id = fromHex("00000000006400000000000000000000");
    expect(encodeTime(100)).toBe(id.toString().slice(0, 8));
    expect(decodeTime(id.toString())).toBe(100);
    expect(timestampFromBytes(id.toBytes())).toBe(100);
  });

  it("creates independent monotonic factories with custom hooks", () => {
    const make = monotonicFactory({
      nowMs: () => 100,
      randomBytes: (length) => new Uint8Array(length),
      randomIncrement: () => 1
    });
    const first = make();
    const second = make();

    expect(parse(first).compare(parse(second))).toBeLessThan(0);
    expect(factory({ nowMs: () => 101, randomBytes: (length) => new Uint8Array(length) })()).toHaveLength(22);
  });

  it("creates custom display IDs without changing canonical GID", () => {
    const make = customAlphabet("abc", 8);
    const id = make();
    expect(id).toMatch(/^[abc]{8}$/);
    expect(make(4)).toMatch(/^[abc]{4}$/);

    const deterministic = customRandom("ab", 5, (length) => new Uint8Array(length).fill(1));
    expect(deterministic()).toBe("bbbbb");
    expect(nonSecure(6)).toHaveLength(6);
    expect(() => customAlphabet("aa")).toThrow(Gid128Error);
    expect(() => customAlphabet("a")).toThrow(Gid128Error);
    expect(() => customAlphabet("a".repeat(257))).toThrow(Gid128Error);
    expect(() => customRandom("ab", 0, () => new Uint8Array())).toThrow(Gid128Error);
  });

  it("adds and parses type prefixes as display metadata", () => {
    const id = fromHex("00000000006400000000000000000000");
    const text = withPrefix("order", id);
    const parsed = parsePrefixed(text, "order");

    expect(text).toBe(`order_${id.toString()}`);
    expect(parsed.type).toBe("order");
    expect(parsed.suffix).toBe(id.toString());
    expect(parsed.id.equals(id)).toBe(true);
    expect(getType(text)).toBe("order");
    expect(getSuffix(text)).toBe(id.toString());
    expect(() => parsePrefixed(text, "user")).toThrow(Gid128Error);
    expect(() => withPrefix("Bad", id)).toThrow(Gid128Error);
    expect(() => parsePrefixed("bad")).toThrow(Gid128Error);
  });
});

describe("UUID-like compatibility helpers", () => {
  it("exposes NIL and MAX constants", () => {
    expect(uuidCompat.NIL).toBe("0000000000000000000000");
    expect(uuidCompat.MAX).toBe("~~~~~~~~~~~~~~~~~~~~~l");
    expect(uuidCompat.nil().toHex()).toBe("00000000000000000000000000000000");
    expect(uuidCompat.max().toHex()).toBe("ffffffffffffffffffffffffffffffff");
  });

  it("stringifies and parses bytes", () => {
    const bytes = hexToBytes("00000000000100000000000000000000");
    expect(uuidCompat.stringify(bytes)).toBe("0000000100000000000000");
    expect(Buffer.from(uuidCompat.parseBytes("0000000100000000000000")).toString("hex")).toBe(
      "00000000000100000000000000000000"
    );
  });

  it("validates and reports spec version", () => {
    expect(uuidCompat.validate("0000000100000000000000")).toBe(true);
    expect(uuidCompat.validate("bad")).toBe(false);
    expect(uuidCompat.version("0000000100000000000000")).toBe(1);
    expect(() => uuidCompat.version("bad")).toThrow(Gid128Error);
  });

  it("bridges UUID string shape without changing bytes", () => {
    const uuid = "00112233-4455-6677-8899-aabbccddeeff";
    const id = fromUuidString(uuid);
    expect(id.toHex()).toBe("00112233445566778899aabbccddeeff");
    expect(toUuidString(id)).toBe(uuid);
  });

  it("supports UUID-style generation names with GID semantics", () => {
    for (const text of [uuidCompat.v1(), uuidCompat.v4(), uuidCompat.v6(), uuidCompat.v7()]) {
      expect(uuidCompat.validate(text)).toBe(true);
      expect(text).toHaveLength(22);
    }
  });

  it("reports missing crypto for seeded UUID-compatible generation", () => {
    const originalCrypto = globalThis.crypto;
    vi.stubGlobal("crypto", undefined);
    expect(() => uuidCompat.v7({ msecs: 123 })).toThrow(Gid128Error);
    vi.stubGlobal("crypto", originalCrypto);
    vi.unstubAllGlobals();
  });

  it("supports deterministic namespace equivalents for v3/v5", () => {
    expect(uuidCompat.v3("example.com", uuidCompat.DNS)).toBe(
      uuidCompat.v3("example.com", uuidCompat.DNS)
    );
    expect(uuidCompat.v5("example.com", uuidCompat.DNS)).toBe(
      uuidCompat.v5("example.com", uuidCompat.DNS)
    );
    expect(uuidCompat.v3("example.com", uuidCompat.DNS)).not.toBe(
      uuidCompat.v5("example.com", uuidCompat.DNS)
    );
    expect(derive("example.com", uuidCompat.DNS).toString()).toBe(
      derive("example.com", uuidCompat.DNS).toString()
    );
  });

  it("supports v1/v6 conversion names as validated GID no-ops", () => {
    const text = uuidCompat.v7();
    expect(uuidCompat.v1ToV6(text)).toBe(text);
    expect(uuidCompat.v6ToV1(text)).toBe(text);
    expect(() => uuidCompat.v1ToV6("bad")).toThrow(Gid128Error);
  });
});
