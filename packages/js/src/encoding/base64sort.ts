import { BASE64SORT_ALPHABET, BYTE_LENGTH, TEXT_LENGTH } from "../constants.js";
import { Gid128Error } from "../errors.js";

const DECODE = new Int16Array(128).fill(-1);

for (let i = 0; i < BASE64SORT_ALPHABET.length; i += 1) {
  DECODE[BASE64SORT_ALPHABET.charCodeAt(i)] = i;
}

export function encodeBase64Sort(bytes: Uint8Array): string {
  if (bytes.length !== BYTE_LENGTH) {
    throw new Gid128Error(`Base64Sort input must be exactly 16 bytes, got ${bytes.length}`);
  }

  let out = "";
  let buffer = 0;
  let bits = 0;

  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;

    while (bits >= 6) {
      bits -= 6;
      out += BASE64SORT_ALPHABET[(buffer >>> bits) & 0x3f];
    }
  }

  if (bits > 0) {
    out += BASE64SORT_ALPHABET[(buffer << (6 - bits)) & 0x3f];
  }

  /* v8 ignore next 3 -- 16-byte input always encodes to 22 chars. */
  if (out.length !== TEXT_LENGTH) {
    throw new Gid128Error(`Internal encoding error: expected 22 chars, got ${out.length}`);
  }

  return out;
}

export function decodeBase64Sort(text: string): Uint8Array {
  if (text.length !== TEXT_LENGTH) {
    throw new Gid128Error(`GID-128 text must be exactly 22 characters, got ${text.length}`);
  }

  const out = new Uint8Array(BYTE_LENGTH);
  let buffer = 0;
  let bits = 0;
  let outIndex = 0;

  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const value = code < 128 ? DECODE[code] : -1;
    if (value === undefined || value < 0) {
      throw new Gid128Error(`Invalid GID-128 character at index ${i}`);
    }

    if (i === TEXT_LENGTH - 1 && (value & 0x0f) !== 0) {
      throw new Gid128Error("GID-128 text is not canonical");
    }

    buffer = (buffer << 6) | value;
    bits += 6;

    while (bits >= 8) {
      bits -= 8;
      if (outIndex < BYTE_LENGTH) {
        out[outIndex] = (buffer >>> bits) & 0xff;
        outIndex += 1;
      }
    }
  }

  /* v8 ignore next 3 -- 22 canonical chars always decode to 16 bytes. */
  if (outIndex !== BYTE_LENGTH) {
    throw new Gid128Error("Invalid GID-128 text payload");
  }

  return out;
}
