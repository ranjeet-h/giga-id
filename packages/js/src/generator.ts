import { TAIL_LENGTH } from "./constants.js";
import { normalizeTimestamp } from "./bytes.js";
import { Gid128 } from "./gid128.js";
import { pack } from "./pack.js";
import { randomBytes, randomPositiveIncrement, randomTail } from "./random.js";
import { incrementTail } from "./tail.js";
import type { AnyBytes, GeneratorHooks } from "./types.js";
import { nativeGid } from "./native-node.js";

let defaultLastMs = -1;
let defaultTailHi32 = 0;
let defaultTailMid32 = 0;
let defaultTailLo16 = 0;
let defaultIncrementSeed = 0;

export class Gid128Generator {
  private lastMs = -1;
  private lastTail: AnyBytes = new Uint8Array(TAIL_LENGTH);
  private readonly nowMs: () => number;
  private readonly randomBytes: (length: number) => Uint8Array;
  private readonly randomIncrement: () => number;
  private readonly waitNextMs: (lastMs: number) => number;

  constructor(hooks: GeneratorHooks = {}) {
    this.nowMs = hooks.nowMs ?? Date.now;
    this.randomBytes = hooks.randomBytes ?? randomBytes;
    this.randomIncrement = hooks.randomIncrement ?? randomPositiveIncrement;
    this.waitNextMs = hooks.waitNextMs ?? defaultWaitNextMs;
  }

  new(): Gid128 {
    let now = normalizeTimestamp(this.nowMs());

    if (now > this.lastMs) {
      this.lastMs = now;
      this.lastTail = randomTail(this.randomBytes);
      return pack(this.lastMs, this.lastTail);
    }

    now = Math.max(now, this.lastMs);
    this.lastMs = now;

    const increment = this.randomIncrement();
    if (!incrementTail(this.lastTail, increment)) {
      const nextMs = normalizeTimestamp(this.waitNextMs(this.lastMs));
      this.lastMs = Math.max(nextMs, this.lastMs + 1);
      this.lastTail = randomTail(this.randomBytes);
    }

    return pack(this.lastMs, this.lastTail);
  }
}

export function gid(): Gid128 {
  return nativeGid();
}

export function pureTypeScriptGidForTesting(): Gid128 {
  const now = normalizeTimestamp(Date.now());

  if (now > defaultLastMs) {
    defaultLastMs = now;
    randomizeDefaultTail();
  } else if (!incrementDefaultTail(nextDefaultIncrement())) {
    let next = Date.now();
    while (next <= defaultLastMs) {
      next = Date.now();
    }
    defaultLastMs = next;
    randomizeDefaultTail();
  }

  return Gid128.fromParts(
    defaultLastMs,
    defaultTailHi32,
    defaultTailMid32,
    defaultTailLo16
  );
}

function randomizeDefaultTail(): void {
  const tail = randomBytes(TAIL_LENGTH);
  defaultTailHi32 =
    (tail[0]! * 0x1_000000 + (tail[1]! << 16) + (tail[2]! << 8) + tail[3]!) >>> 0;
  defaultTailMid32 =
    (tail[4]! * 0x1_000000 + (tail[5]! << 16) + (tail[6]! << 8) + tail[7]!) >>> 0;
  defaultTailLo16 = (tail[8]! << 8) | tail[9]!;
}

function nextDefaultIncrement(): number {
  if (defaultIncrementSeed === 0) {
    const bytes = randomBytes(4);
    defaultIncrementSeed =
      ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
    if (defaultIncrementSeed === 0) {
      defaultIncrementSeed = 0x9e3779b9;
    }
  }

  defaultIncrementSeed ^= defaultIncrementSeed << 13;
  defaultIncrementSeed ^= defaultIncrementSeed >>> 17;
  defaultIncrementSeed ^= defaultIncrementSeed << 5;
  defaultIncrementSeed >>>= 0;
  return (defaultIncrementSeed & 0xffff) + 1;
}

function incrementDefaultTail(increment: number): boolean {
  let next = defaultTailLo16 + increment;
  defaultTailLo16 = next & 0xffff;
  let carry = next > 0xffff ? 1 : 0;
  if (carry === 0) return true;

  next = defaultTailMid32 + carry;
  defaultTailMid32 = next >>> 0;
  carry = next > 0xffff_ffff ? 1 : 0;
  if (carry === 0) return true;

  next = defaultTailHi32 + carry;
  defaultTailHi32 = next >>> 0;
  return next <= 0xffff_ffff;
}

function defaultWaitNextMs(lastMs: number): number {
  let now = Date.now();
  while (now <= lastMs) {
    now = Date.now();
  }
  return now;
}
