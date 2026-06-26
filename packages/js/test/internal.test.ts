import { describe, expect, it, vi } from "vitest";
import { bytesFromHex, copyBytes16, normalizeTimestamp, readTimestampMs, writeTimestampMs } from "../src/bytes.js";
import { MAX_TIMESTAMP_MS } from "../src/constants.js";
import { decodeBase64Sort, encodeBase64Sort } from "../src/encoding/base64sort.js";
import { Gid128Error } from "../src/errors.js";
import { Gid128Generator } from "../src/generator.js";
import { fromBytes, fromHex, Gid128 } from "../src/gid128.js";
import { pack } from "../src/pack.js";
import {
  publicDecode,
  publicDecodePureForTesting,
  publicEncode,
  publicEncodePureForTesting
} from "../src/public-token.js";
import { nativeCall } from "../src/native-node.js";
import { randomBytes, randomPositiveIncrement, randomTail } from "../src/random.js";
import { incrementTail } from "../src/tail.js";
import {
  DNS,
  derive,
  fromUuidBytes,
  fromUuidString,
  stringify,
  toUuidBytes,
  v1,
  v1ToV6,
  v3,
  v4,
  v5,
  v6,
  v6ToV1,
  v7
} from "../src/compat.js";

describe("byte helpers", () => {
  it("round-trips timestamp boundaries", () => {
    for (const value of [0, 1, 255, 256, 65_535, 65_536, MAX_TIMESTAMP_MS]) {
      const bytes = new Uint8Array(16);
      writeTimestampMs(bytes, value);
      expect(readTimestampMs(bytes)).toBe(value);
    }
    expect(normalizeTimestamp(123.9)).toBe(123);
  });

  it("rejects invalid timestamp and bytes", () => {
    for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY, MAX_TIMESTAMP_MS + 1]) {
      expect(() => normalizeTimestamp(value)).toThrow(Gid128Error);
    }
    expect(() => copyBytes16([0])).toThrow(Gid128Error);
    expect(() => copyBytes16([...new Array(16)].map((_, i) => (i === 5 ? -1 : 0)))).toThrow(
      Gid128Error
    );
    expect(() => copyBytes16([...new Array(16)].map((_, i) => (i === 5 ? 1.2 : 0)))).toThrow(
      Gid128Error
    );
    expect(() => bytesFromHex("0".repeat(31))).toThrow(Gid128Error);
  });

  it("compares and packs bytes", () => {
    expect(pack(1, new Uint8Array(10)).toHex()).toBe("00000000000100000000000000000000");
    expect(fromHex("00000000000100000000000000000000").compare(fromHex("00000000000200000000000000000000"))).toBe(-1);
    expect(fromHex("00000000000200000000000000000000").compare(fromHex("00000000000100000000000000000000"))).toBe(1);
    expect(fromHex("00000000000100000000000000000000").compare(fromHex("00000000000100000000000000000000"))).toBe(0);
  });
});

describe("encoding edge cases", () => {
  it("rejects bad base64sort input sizes and non-canonical tail bits", () => {
    expect(() => encodeBase64Sort(new Uint8Array(15))).toThrow(Gid128Error);
    expect(() => decodeBase64Sort("a".repeat(22))).toThrow(Gid128Error);
    expect(() => decodeBase64Sort("é".repeat(22))).toThrow(Gid128Error);
  });
});

describe("tail and random helpers", () => {
  it("increments tail with carry and overflow", () => {
    const tail = new Uint8Array(10);
    expect(incrementTail(tail, 1)).toBe(true);
    expect(tail[9]).toBe(1);
    tail.fill(0xff);
    expect(incrementTail(tail, 1)).toBe(false);
    expect(tail.every((byte) => byte === 0)).toBe(true);
  });

  it("rejects invalid tail increments and random lengths", () => {
    for (const value of [0, -1, 1.2, 0x1_0000_0000]) {
      expect(() => incrementTail(new Uint8Array(10), value)).toThrow(Gid128Error);
    }
    expect(() => randomBytes(0)).toThrow(Gid128Error);
    expect(() => randomTail(() => new Uint8Array(9))).toThrow(Gid128Error);
    expect(randomPositiveIncrement()).toBeGreaterThan(0);
  });

  it("reports missing crypto", () => {
    const original = globalThis.crypto;
    vi.stubGlobal("crypto", undefined);
    expect(() => randomBytes(1)).toThrow(Gid128Error);
    vi.stubGlobal("crypto", original);
    vi.unstubAllGlobals();
  });
});

describe("Gid128 constructor and public token edges", () => {
  it("rejects untrusted constructor byte length", () => {
    expect(() => new Gid128(new Uint8Array(15))).toThrow(Gid128Error);
  });

  it("supports numeric internal constructor path", () => {
    expect(new Gid128(1, 0, 0, 0).toHex()).toBe("00000000000100000000000000000000");
  });

  it("supports static constructors", () => {
    const id = Gid128.new();
    expect(Gid128.parse(id.toString()).equals(id)).toBe(true);
    expect(Gid128.fromBytes(id.toBytes()).equals(id)).toBe(true);
    expect(Gid128.fromHex(id.toHex()).equals(id)).toBe(true);
  });

  it("rejects invalid public token text and non-Uint8Array key", () => {
    const id = fromBytes(new Uint8Array(16));
    expect(() => publicEncode(id, [] as unknown as Uint8Array)).toThrow(Gid128Error);
    expect(() => publicDecode("bad", new Uint8Array(32))).toThrow(Gid128Error);
  });

  it("keeps pure public token reference helpers covered", () => {
    const id = fromBytes(new Uint8Array(16));
    const key = new Uint8Array(32);
    const token = publicEncodePureForTesting(id, key);

    expect(publicDecodePureForTesting(token, key).equals(id)).toBe(true);
    expect(() => publicEncodePureForTesting(id, new Uint8Array(31))).toThrow(Gid128Error);
    expect(() => publicDecodePureForTesting(token, new Uint8Array(31))).toThrow(Gid128Error);
  });

  it("wraps non-Error native boundary failures", () => {
    expect(() => nativeCall(() => {
      throw "native-string-failure";
    })).toThrow(Gid128Error);
  });

  it("reports missing native loader clearly", async () => {
    const originalProcess = globalThis.process;
    vi.resetModules();
    vi.stubGlobal("process", {});

    const missing = await import("../src/native-node.js");
    expect(() => missing.nativeNodeBinding()).toThrow("Browser WASM binding is not built yet");

    vi.resetModules();
    vi.stubGlobal("process", {
      getBuiltinModule: () => ({
        createRequire: () => () => {
          throw new Error("native file missing");
        }
      })
    });

    const failing = await import("../src/native-node.js");
    expect(() => failing.nativeNodeBinding()).toThrow("Run npm run native:build");

    vi.stubGlobal("process", originalProcess);
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("reports malformed native batch output", async () => {
    const originalProcess = globalThis.process;
    vi.resetModules();
    vi.stubGlobal("process", {
      getBuiltinModule: () => ({
        createRequire: () => () => ({
          gidBytesBatch: () => []
        })
      })
    });

    const fresh = await import("../src/generator.js");
    expect(() => fresh.gid()).toThrow("native batch refill failed");

    vi.stubGlobal("process", originalProcess);
    vi.unstubAllGlobals();
    vi.resetModules();
  });
});

describe("compat edge cases", () => {
  it("supports stringify offset", () => {
    const bytes = new Uint8Array(18);
    bytes[2 + 5] = 1;
    expect(stringify(bytes, 2)).toBe("0000000100000000000000");
    expect(() => stringify(bytes, -1)).toThrow(Gid128Error);
  });

  it("supports UUID byte bridge helpers", () => {
    const bytes = new Uint8Array(16);
    bytes[5] = 1;
    const id = fromUuidBytes(bytes);
    expect(id.toString()).toBe("0000000100000000000000");
    expect(toUuidBytes(id)).toEqual(bytes);
  });

  it("rejects bad UUID bridges and namespaces", () => {
    expect(() => fromUuidString("bad")).toThrow(Gid128Error);
    expect(() => derive("name", "bad")).toThrow(Gid128Error);
  });

  it("supports deterministic byte namespaces and hash choices", () => {
    const ns = new Uint8Array(16);
    expect(v3(new Uint8Array([1]), ns)).toBe(v3(new Uint8Array([1]), ns));
    expect(v5(new Uint8Array([1]), ns)).toBe(v5(new Uint8Array([1]), ns));
    expect(derive("x", DNS, "md5").toString()).toBe(v3("x", DNS));
    expect(derive("x", DNS, "sha1").toString()).toBe(v5("x", DNS));
  });

  it("supports msecs options and rejects invalid msecs", () => {
    for (const text of [v1({ msecs: 1 }), v6({ msecs: 1 }), v7({ msecs: 1 })]) {
      expect(fromHex("00000000000100000000000000000000").timestampMs()).toBe(1);
      expect(decodeBase64Sort(text)[5]).toBe(1);
    }
    expect(() => v1({ msecs: -1 })).toThrow(Gid128Error);
  });

  it("supports v4 random option", () => {
    const random = new Uint8Array(16);
    random[5] = 1;
    expect(v4({ random })).toBe("0000000100000000000000");
  });

  it("rejects invalid conversion text", () => {
    expect(() => v1ToV6("bad")).toThrow(Gid128Error);
    expect(() => v6ToV1("bad")).toThrow(Gid128Error);
  });
});

describe("default generator rare paths", () => {
  it("handles zero PRNG seed and overflow wait in default gid path", async () => {
    vi.resetModules();
    const originalCrypto = globalThis.crypto;
    const originalDateNow = Date.now;
    let cryptoCall = 0;
    let dateCall = 0;

    vi.stubGlobal("crypto", {
      getRandomValues(target: Uint8Array) {
        cryptoCall += 1;
        if (cryptoCall === 1) {
          target.fill(0xff);
        } else {
          target.fill(0);
        }
        return target;
      }
    });

    vi.spyOn(Date, "now").mockImplementation(() => {
      dateCall += 1;
      return dateCall < 4 ? 500 : 501;
    });

    const fresh = await import("../src/generator.js");
    const first = fresh.pureTypeScriptGidForTesting();
    const second = fresh.pureTypeScriptGidForTesting();

    expect(first.toHex()).toBe("0000000001f4ffffffffffffffffffff");
    expect(second.timestampMs()).toBe(501);

    vi.mocked(Date.now).mockRestore();
    Date.now = originalDateNow;
    vi.stubGlobal("crypto", originalCrypto);
    vi.unstubAllGlobals();
  });

  it("uses default waitNextMs on configurable generator overflow", async () => {
    const originalDateNow = Date.now;
    let dateCall = 0;
    vi.spyOn(Date, "now").mockImplementation(() => {
      dateCall += 1;
      return dateCall < 3 ? 700 : 701;
    });

    const generator = new Gid128Generator({
      nowMs: () => 700,
      randomBytes: (length) => new Uint8Array(length).fill(0xff),
      randomIncrement: () => 1
    });

    generator.new();
    const second = generator.new();
    expect(second.timestampMs()).toBe(701);

    vi.mocked(Date.now).mockRestore();
    Date.now = originalDateNow;
  });

  it("covers zero seed fallback in randomPositiveIncrement", async () => {
    vi.resetModules();
    const originalCrypto = globalThis.crypto;
    vi.stubGlobal("crypto", {
      getRandomValues(target: Uint8Array) {
        target.fill(0);
        return target;
      }
    });

    const freshRandom = await import("../src/random.js");
    expect(freshRandom.randomPositiveIncrement()).toBeGreaterThan(0);

    vi.stubGlobal("crypto", originalCrypto);
    vi.unstubAllGlobals();
  });
});
