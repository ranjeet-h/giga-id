import { ecb } from "@noble/ciphers/aes.js";
import { TEXT_LENGTH } from "./constants.js";
import { decodeBase64Sort, encodeBase64Sort } from "./encoding/base64sort.js";
import { Gid128Error } from "./errors.js";
import { Gid128 } from "./gid128.js";
import { nativeCall } from "./native-node.js";

export interface PublicKeyEntry {
  kid: string;
  key: Uint8Array;
}

export type PublicKeyring = Record<string, Uint8Array> | PublicKeyEntry[];

export function publicEncode(id: Gid128, key: Uint8Array): string {
  return nativeCall((native) => native.publicEncode(id.toString(), key));
}

export function publicEncodePureForTesting(id: Gid128, key: Uint8Array): string {
  assertKey32(key);
  const cipher = ecb(key, { disablePadding: true });
  return encodeBase64Sort(new Uint8Array(cipher.encrypt(id.toBytes())));
}

export function publicDecode(text: string, key: Uint8Array): Gid128 {
  return new Gid128(
    nativeCall((native) => native.parse(native.publicDecode(text, key))),
    true
  );
}

export function publicDecodePureForTesting(text: string, key: Uint8Array): Gid128 {
  assertKey32(key);
  const cipher = ecb(key, { disablePadding: true });
  return new Gid128(new Uint8Array(cipher.decrypt(decodeBase64Sort(text))), true);
}

export function isPublicToken(text: string): boolean {
  try {
    if (text.length !== TEXT_LENGTH) return false;
    decodeBase64Sort(text);
    return true;
  } catch {
    return false;
  }
}

export function publicEncodeWithKeyId(id: Gid128, entry: PublicKeyEntry): string {
  assertKid(entry.kid);
  const token = publicEncode(id, entry.key);
  return `${entry.kid}_${token}`;
}

export function publicDecodeWithKeyring(text: string, keyring: PublicKeyring): Gid128 {
  const parts = splitToken(text);
  if (parts.kid === undefined) {
    throw new Gid128Error("Keyed public token must use kid_gid_x format");
  }

  if (Array.isArray(keyring)) {
    const found = keyring.find((entry) => entry.kid === parts.kid);
    if (found === undefined) {
      throw new Gid128Error(`No public key found for kid ${parts.kid}`);
    }
    return publicDecode(parts.token, found.key);
  }

  const selected = keyring[parts.kid];
  if (selected === undefined) {
    throw new Gid128Error(`No public key found for kid ${parts.kid}`);
  }
  return publicDecode(parts.token, selected);
}

export function isKeyedPublicToken(text: string): boolean {
  try {
    const parts = splitToken(text);
    return parts.kid !== undefined && isPublicToken(parts.token);
  } catch {
    return false;
  }
}

function splitToken(text: string): { kid?: string; token: string } {
  const split = text.indexOf("_");
  if (split < 0) return { token: text };
  const kid = text.slice(0, split);
  assertKid(kid);
  return { kid, token: text.slice(split + 1) };
}

function assertKid(kid: string): void {
  if (!/^[A-Za-z0-9][A-Za-z0-9.-]{0,31}$/.test(kid)) {
    throw new Gid128Error("Public key id must match /^[A-Za-z0-9][A-Za-z0-9.-]{0,31}$/");
  }
}

function assertKey32(key: Uint8Array): void {
  if (!(key instanceof Uint8Array) || key.length !== 32) {
    throw new Gid128Error("GID-128 public key must be exactly 32 bytes");
  }
}
