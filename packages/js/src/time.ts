import { BASE64SORT_ALPHABET, TIMESTAMP_LENGTH } from "./constants.js";
import { readTimestampMs, writeTimestampMs } from "./bytes.js";
import { Gid128Generator } from "./generator.js";
import { parse } from "./parse.js";
import type { GeneratorHooks } from "./types.js";

export function encodeTime(timestampMs: number): string {
  const bytes = new Uint8Array(TIMESTAMP_LENGTH);
  writeTimestampMs(bytes, timestampMs);
  let out = "";
  for (let i = 0; i < TIMESTAMP_LENGTH; i += 3) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!;
    out += BASE64SORT_ALPHABET[(n >>> 18) & 0x3f];
    out += BASE64SORT_ALPHABET[(n >>> 12) & 0x3f];
    out += BASE64SORT_ALPHABET[(n >>> 6) & 0x3f];
    out += BASE64SORT_ALPHABET[n & 0x3f];
  }
  return out;
}

export function decodeTime(text: string): number {
  return parse(text).timestampMs();
}

export function monotonicFactory(options: GeneratorHooks = {}): () => string {
  const generator = new Gid128Generator(options);
  return () => generator.new().toString();
}

export function factory(options: GeneratorHooks = {}): () => string {
  return monotonicFactory(options);
}

export function timestampFromBytes(bytes: Uint8Array): number {
  return readTimestampMs(bytes);
}
