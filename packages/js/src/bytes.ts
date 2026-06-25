import { BYTE_LENGTH, MAX_TIMESTAMP_MS } from "./constants.js";
import { Gid128Error } from "./errors.js";

const HEX_RE = /^[0-9a-fA-F]{32}$/;

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0");
  }
  return out;
}

export function bytesFromHex(hex: string): Uint8Array {
  if (!HEX_RE.test(hex)) {
    throw new Gid128Error("GID-128 hex must be exactly 32 hexadecimal characters");
  }

  const out = new Uint8Array(BYTE_LENGTH);
  for (let i = 0; i < BYTE_LENGTH; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function copyBytes16(bytes: Uint8Array | ArrayLike<number>): Uint8Array {
  if (bytes.length !== BYTE_LENGTH) {
    throw new Gid128Error(`GID-128 bytes must be exactly 16 bytes, got ${bytes.length}`);
  }

  const out = new Uint8Array(BYTE_LENGTH);
  for (let i = 0; i < BYTE_LENGTH; i += 1) {
    const value = bytes[i];
    if (value === undefined || !Number.isInteger(value) || value < 0 || value > 255) {
      throw new Gid128Error(`Invalid byte at index ${i}`);
    }
    out[i] = value;
  }
  return out;
}

export function compareBytes(a: Uint8Array, b: Uint8Array): number {
  for (let i = 0; i < BYTE_LENGTH; i += 1) {
    const diff = a[i]! - b[i]!;
    if (diff !== 0) {
      return diff < 0 ? -1 : 1;
    }
  }
  return 0;
}

export function readTimestampMs(bytes: Uint8Array): number {
  return (
    bytes[0]! * 0x1_0000_0000_00 +
    bytes[1]! * 0x1_0000_0000 +
    bytes[2]! * 0x1_0000_00 +
    bytes[3]! * 0x1_0000 +
    bytes[4]! * 0x100 +
    bytes[5]!
  );
}

export function writeTimestampMs(bytes: Uint8Array, timestampMs: number): void {
  bytes[0] = Math.floor(timestampMs / 0x1_0000_0000_00) & 0xff;
  bytes[1] = Math.floor(timestampMs / 0x1_0000_0000) & 0xff;
  bytes[2] = Math.floor(timestampMs / 0x1_0000_00) & 0xff;
  bytes[3] = Math.floor(timestampMs / 0x1_0000) & 0xff;
  bytes[4] = Math.floor(timestampMs / 0x100) & 0xff;
  bytes[5] = timestampMs & 0xff;
}

export function normalizeTimestamp(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > MAX_TIMESTAMP_MS) {
    throw new Gid128Error(`Invalid timestamp_ms: ${value}`);
  }
  return Math.floor(value);
}
