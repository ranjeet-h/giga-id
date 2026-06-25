import { Gid128Error } from "./errors.js";
import { randomBytes } from "./random.js";
import type { RandomSource } from "./types.js";

export type CustomIdFactory = (size?: number) => string;

export function customAlphabet(alphabet: string, defaultSize = 21): CustomIdFactory {
  assertAlphabet(alphabet);
  assertSize(defaultSize);
  return (size = defaultSize) => buildCustomId(alphabet, size, randomBytes);
}

export function customRandom(
  alphabet: string,
  defaultSize: number,
  random: RandomSource
): CustomIdFactory {
  assertAlphabet(alphabet);
  assertSize(defaultSize);
  return (size = defaultSize) => buildCustomId(alphabet, size, random);
}

export function nonSecure(size = 21): string {
  assertSize(size);
  let out = "";
  const alphabet = "ModuleSymbhasOwnPr-0123456789ABCDEFGHNRVfgctiUvz_KqYTJkLxpZXIjQW";
  for (let i = 0; i < size; i += 1) {
    out += alphabet[(Math.random() * alphabet.length) | 0]!;
  }
  return out;
}

function buildCustomId(alphabet: string, size: number, random: RandomSource): string {
  assertSize(size);
  const mask = (2 << Math.floor(Math.log2(alphabet.length - 1))) - 1;
  const step = Math.ceil((1.6 * mask * size) / alphabet.length);
  let id = "";

  while (id.length < size) {
    const bytes = random(step);
    for (let i = 0; i < bytes.length && id.length < size; i += 1) {
      const char = alphabet[bytes[i]! & mask];
      if (char !== undefined) id += char;
    }
  }

  return id;
}

function assertAlphabet(alphabet: string): void {
  if (typeof alphabet !== "string" || alphabet.length < 2 || alphabet.length > 256) {
    throw new Gid128Error("Custom alphabet must contain 2 to 256 characters");
  }
  if (new Set(alphabet).size !== alphabet.length) {
    throw new Gid128Error("Custom alphabet must not contain duplicate characters");
  }
}

function assertSize(size: number): void {
  if (!Number.isInteger(size) || size < 1) {
    throw new Gid128Error(`Invalid custom ID size: ${size}`);
  }
}
