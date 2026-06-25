import { bytesFromHex } from "./bytes.js";
import { fromBytes, fromHex, type Gid128 } from "./gid128.js";

export function toBuffer(id: Gid128): Uint8Array {
  return makeNodeBuffer(id.toBytes());
}

export function fromBuffer(buffer: Uint8Array | ArrayLike<number>): Gid128 {
  return fromBytes(buffer);
}

export function toSQLHex(id: Gid128): string {
  return id.toHex();
}

export function fromSQLHex(hex: string): Gid128 {
  return fromHex(hex.startsWith("\\x") ? hex.slice(2) : hex);
}

export function sqlHexToBytes(hex: string): Uint8Array {
  return bytesFromHex(hex.startsWith("\\x") ? hex.slice(2) : hex);
}

function makeNodeBuffer(bytes: Uint8Array): Uint8Array {
  const maybeBuffer = globalThis as typeof globalThis & {
    Buffer?: { from(bytes: Uint8Array): Uint8Array };
  };
  return maybeBuffer.Buffer?.from(bytes) ?? bytes;
}
