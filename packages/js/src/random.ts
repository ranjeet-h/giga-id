import { TAIL_LENGTH } from "./constants.js";
import { Gid128Error } from "./errors.js";
import type { AnyBytes } from "./types.js";

let incrementSeed = 0;

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new Gid128Error(`Invalid random byte length: ${length}`);
  }

  const out = new Uint8Array(length);
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Gid128Error("No Web Crypto getRandomValues implementation is available");
  }
  cryptoApi.getRandomValues(out);
  return out;
}

export function randomTail(random: (length: number) => Uint8Array): AnyBytes {
  const tail = random(TAIL_LENGTH);
  if (tail.length !== TAIL_LENGTH) {
    throw new Gid128Error(`Random source returned ${tail.length} bytes, expected ${TAIL_LENGTH}`);
  }
  const out = new Uint8Array(TAIL_LENGTH);
  out.set(tail);
  return out;
}

export function randomPositiveIncrement(): number {
  if (incrementSeed === 0) {
    const bytes = randomBytes(4);
    incrementSeed =
      ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
    if (incrementSeed === 0) {
      incrementSeed = 0x9e3779b9;
    }
  }

  incrementSeed ^= incrementSeed << 13;
  incrementSeed ^= incrementSeed >>> 17;
  incrementSeed ^= incrementSeed << 5;
  incrementSeed >>>= 0;

  return (incrementSeed & 0xffff) + 1;
}
