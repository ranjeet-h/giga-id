import { BYTE_LENGTH, TAIL_OFFSET } from "./constants.js";
import {
  bytesFromHex,
  bytesToHex,
  compareBytes,
  copyBytes16,
  readTimestampMs,
  writeTimestampMs
} from "./bytes.js";
import { encodeBase64Sort } from "./encoding/base64sort.js";
import { Gid128Error } from "./errors.js";
import type { AnyBytes } from "./types.js";

export class Gid128 {
  private sourceBytes: AnyBytes | undefined;
  private timestamp: number;
  private tailHi32: number;
  private tailMid32: number;
  private tailLo16: number;

  constructor(bytes: AnyBytes, trusted?: boolean);
  constructor(timestampMs: number, tailHi32: number, tailMid32: number, tailLo16: number);
  constructor(
    bytesOrTimestamp: AnyBytes | number,
    trustedOrTailHi32: boolean | number = false,
    tailMid32 = 0,
    tailLo16 = 0
  ) {
    if (typeof bytesOrTimestamp === "number") {
      this.sourceBytes = undefined;
      this.timestamp = bytesOrTimestamp;
      this.tailHi32 = trustedOrTailHi32 as number;
      this.tailMid32 = tailMid32;
      this.tailLo16 = tailLo16;
      return;
    }

    const bytes = bytesOrTimestamp;
    const trusted = trustedOrTailHi32 as boolean;
    if (!trusted && bytes.length !== BYTE_LENGTH) {
      throw new Gid128Error(`GID-128 bytes must be exactly 16 bytes, got ${bytes.length}`);
    }
    this.sourceBytes = bytes;
    this.timestamp = readTimestampMs(bytes);
    this.tailHi32 = (bytes[6]! * 0x1_000000 + (bytes[7]! << 16) + (bytes[8]! << 8) + bytes[9]!) >>> 0;
    this.tailMid32 =
      (bytes[10]! * 0x1_000000 + (bytes[11]! << 16) + (bytes[12]! << 8) + bytes[13]!) >>> 0;
    this.tailLo16 = (bytes[14]! << 8) | bytes[15]!;
  }

  static fromParts(timestampMs: number, tailHi32: number, tailMid32: number, tailLo16: number): Gid128 {
    return new Gid128(timestampMs, tailHi32, tailMid32, tailLo16);
  }

  static new(): Gid128 {
    return gid();
  }

  static parse(text: string): Gid128 {
    return parse(text);
  }

  static fromBytes(bytes: Uint8Array | ArrayLike<number>): Gid128 {
    return fromBytes(bytes);
  }

  static fromHex(hex: string): Gid128 {
    return fromHex(hex);
  }

  toString(): string {
    return encodeBase64Sort(this.toBytes());
  }

  toBytes(): Uint8Array {
    if (this.sourceBytes !== undefined) {
      return new Uint8Array(this.sourceBytes);
    }
    return partsToBytes(
      this.timestamp,
      this.tailHi32,
      this.tailMid32,
      this.tailLo16
    );
  }

  toBuffer(): Uint8Array {
    return makeNodeBuffer(this.toBytes());
  }

  toHex(): string {
    return bytesToHex(this.toBytes());
  }

  toUuidString(): string {
    const hex = this.toHex();
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  timestampMs(): number {
    return this.timestamp;
  }

  compare(other: Gid128): number {
    return compareBytes(this.toBytes(), other.toBytes());
  }

  equals(other: Gid128): boolean {
    return this.compare(other) === 0;
  }

  publicEncode(key: Uint8Array): string {
    return publicEncode(this, key);
  }
}

function partsToBytes(
  timestampMs: number,
  tailHi32: number,
  tailMid32: number,
  tailLo16: number
): Uint8Array {
  const bytes = new Uint8Array(BYTE_LENGTH);
  writeTimestampMs(bytes, timestampMs);
  bytes[TAIL_OFFSET] = tailHi32 >>> 24;
  bytes[TAIL_OFFSET + 1] = (tailHi32 >>> 16) & 0xff;
  bytes[TAIL_OFFSET + 2] = (tailHi32 >>> 8) & 0xff;
  bytes[TAIL_OFFSET + 3] = tailHi32 & 0xff;
  bytes[TAIL_OFFSET + 4] = tailMid32 >>> 24;
  bytes[TAIL_OFFSET + 5] = (tailMid32 >>> 16) & 0xff;
  bytes[TAIL_OFFSET + 6] = (tailMid32 >>> 8) & 0xff;
  bytes[TAIL_OFFSET + 7] = tailMid32 & 0xff;
  bytes[TAIL_OFFSET + 8] = tailLo16 >>> 8;
  bytes[TAIL_OFFSET + 9] = tailLo16 & 0xff;
  return bytes;
}


export function fromBytes(bytes: Uint8Array | ArrayLike<number>): Gid128 {
  return new Gid128(copyBytes16(bytes), true);
}

export function fromHex(hex: string): Gid128 {
  return new Gid128(bytesFromHex(hex), true);
}

export function compare(a: Gid128, b: Gid128): number {
  return a.compare(b);
}

// These imports are intentionally placed after value declarations to avoid
// circular runtime access during module initialization.
import { gid } from "./generator.js";
import { parse } from "./parse.js";
import { publicEncode } from "./public-token.js";

function makeNodeBuffer(bytes: Uint8Array): Uint8Array {
  const maybeBuffer = globalThis as typeof globalThis & {
    Buffer?: { from(bytes: Uint8Array): Uint8Array };
  };
  return maybeBuffer.Buffer?.from(bytes) ?? bytes;
}
