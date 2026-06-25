import { BYTE_LENGTH } from "./constants.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesFromHex, copyBytes16 } from "./bytes.js";
import { decodeBase64Sort, encodeBase64Sort } from "./encoding/base64sort.js";
import { Gid128Error } from "./errors.js";
import { fromBytes, fromHex, Gid128 } from "./gid128.js";
import { gid } from "./generator.js";
import { parse } from "./parse.js";

export const NIL = "----------------------";
export const MAX = "zzzzzzzzzzzzzzzzzzzzzk";
export const SPEC_VERSION = 1;
export const DNS = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
export const URL = "6ba7b811-9dad-11d1-80b4-00c04fd430c8";
export const OID = "6ba7b812-9dad-11d1-80b4-00c04fd430c8";
export const X500 = "6ba7b814-9dad-11d1-80b4-00c04fd430c8";

const UUID_RE =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function stringify(bytes: Uint8Array | ArrayLike<number>, offset = 0): string {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new Gid128Error(`Invalid byte offset: ${offset}`);
  }

  const slice = Array.prototype.slice.call(bytes, offset, offset + BYTE_LENGTH) as number[];
  return encodeBase64Sort(copyBytes16(slice));
}

export function parseBytes(text: string): Uint8Array {
  return decodeBase64Sort(text);
}

export function validate(text: string): boolean {
  try {
    decodeBase64Sort(text);
    return true;
  } catch {
    return false;
  }
}

export function version(text: string): number {
  if (!validate(text)) {
    throw new Gid128Error("Invalid GID-128 text");
  }
  return SPEC_VERSION;
}

export function nil(): Gid128 {
  return parse(NIL);
}

export function max(): Gid128 {
  return parse(MAX);
}

export function fromUuidString(uuid: string): Gid128 {
  if (!UUID_RE.test(uuid)) {
    throw new Gid128Error("Invalid UUID string");
  }
  return fromHex(uuid.replaceAll("-", ""));
}

export function toUuidString(id: Gid128): string {
  return id.toUuidString();
}

export function fromUuidBytes(bytes: Uint8Array | ArrayLike<number>): Gid128 {
  return fromBytes(bytes);
}

export function toUuidBytes(id: Gid128): Uint8Array {
  return id.toBytes();
}

export interface TimeOptions {
  msecs?: number;
}

export interface RandomOptions {
  random?: Uint8Array | ArrayLike<number>;
}

export function v1(options: TimeOptions = {}): string {
  return timeGid(options).toString();
}

export function v4(options: RandomOptions = {}): string {
  if (options.random !== undefined) {
    return fromBytes(options.random).toString();
  }
  return gid().toString();
}

export function v6(options: TimeOptions = {}): string {
  return timeGid(options).toString();
}

export function v7(options: TimeOptions = {}): string {
  return timeGid(options).toString();
}

export function v1ToV6(text: string): string {
  assertValidGid(text);
  return text;
}

export function v6ToV1(text: string): string {
  assertValidGid(text);
  return text;
}

export function v3(name: string | Uint8Array, namespace: string | Uint8Array): string {
  return derive(name, namespace, "md5").toString();
}

export function v5(name: string | Uint8Array, namespace: string | Uint8Array): string {
  return derive(name, namespace, "sha1").toString();
}

export function derive(
  name: string | Uint8Array,
  namespace: string | Uint8Array,
  hash: "md5" | "sha1" | "sha256" = "sha256"
): Gid128 {
  const ns = namespaceBytes(namespace);
  const value = stringOrBytes(name);
  const input = new Uint8Array(ns.length + value.length);
  input.set(ns, 0);
  input.set(value, ns.length);

  const digest = hash === "md5" ? md5(input) : hash === "sha1" ? sha1(input) : sha256(input);
  return fromBytes(digest.slice(0, BYTE_LENGTH));
}

function timeGid(options: TimeOptions): Gid128 {
  if (options.msecs === undefined) {
    return gid();
  }

  if (!Number.isFinite(options.msecs) || options.msecs < 0) {
    throw new Gid128Error(`Invalid msecs: ${options.msecs}`);
  }

  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.getRandomValues) {
    throw new Gid128Error("No Web Crypto getRandomValues implementation is available");
  }
  const random = cryptoApi.getRandomValues(new Uint8Array(10));
  const bytes = new Uint8Array(BYTE_LENGTH);
  let ms = Math.floor(options.msecs);
  bytes[5] = ms & 0xff;
  ms = Math.floor(ms / 256);
  bytes[4] = ms & 0xff;
  ms = Math.floor(ms / 256);
  bytes[3] = ms & 0xff;
  ms = Math.floor(ms / 256);
  bytes[2] = ms & 0xff;
  ms = Math.floor(ms / 256);
  bytes[1] = ms & 0xff;
  ms = Math.floor(ms / 256);
  bytes[0] = ms & 0xff;
  bytes.set(random, 6);
  return fromBytes(bytes);
}

function namespaceBytes(namespace: string | Uint8Array): Uint8Array {
  if (typeof namespace !== "string") {
    return copyBytes16(namespace);
  }

  if (UUID_RE.test(namespace)) {
    return bytesFromHex(namespace.replaceAll("-", ""));
  }

  return decodeBase64Sort(namespace);
}

function stringOrBytes(value: string | Uint8Array): Uint8Array {
  return typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
}

function assertValidGid(text: string): void {
  if (!validate(text)) {
    throw new Gid128Error("Invalid GID-128 text");
  }
}
