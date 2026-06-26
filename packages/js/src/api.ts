import { gid } from "./generator.js";
import { fromBytes, type Gid128 } from "./gid128.js";
import { parse } from "./parse.js";
import { nativeCall } from "./native-node.js";

export function gidBytes(): Uint8Array {
  return nativeCall((native) => native.gidBytes());
}

export function from_bytes(bytes: Uint8Array | ArrayLike<number>): Gid128 {
  return fromBytes(bytes);
}

export function to_string(id: Gid128): string {
  return id.toString();
}

export function to_bytes(id: Gid128): Uint8Array {
  return id.toBytes();
}

export function timestampMs(id: Gid128 | string): number {
  return typeof id === "string" ? nativeCall((native) => native.timestampMs(id)) : id.timestampMs();
}

export function validate(text: string): boolean {
  return nativeCall((native) => native.validate(text));
}
