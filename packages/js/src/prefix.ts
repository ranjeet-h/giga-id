import { Gid128Error } from "./errors.js";
import { parse } from "./parse.js";
import type { Gid128 } from "./gid128.js";

const TYPE_RE = /^[a-z][a-z0-9_]{0,62}$/;

export interface PrefixedGid {
  type: string;
  suffix: string;
  id: Gid128;
}

export function withPrefix(type: string, id: Gid128 | string): string {
  assertType(type);
  const suffix = typeof id === "string" ? id : id.toString();
  parse(suffix);
  return `${type}_${suffix}`;
}

export function parsePrefixed(text: string, expectedType?: string): PrefixedGid {
  const split = text.indexOf("_");
  if (split <= 0) {
    throw new Gid128Error("Prefixed GID must use type_gid format");
  }

  const type = text.slice(0, split);
  assertType(type);
  if (expectedType !== undefined && type !== expectedType) {
    throw new Gid128Error(`Expected prefixed GID type ${expectedType}, got ${type}`);
  }

  const suffix = text.slice(split + 1);
  return { type, suffix, id: parse(suffix) };
}

export function getType(text: string): string {
  return parsePrefixed(text).type;
}

export function getSuffix(text: string): string {
  return parsePrefixed(text).suffix;
}

function assertType(type: string): void {
  if (!TYPE_RE.test(type)) {
    throw new Gid128Error("GID prefix type must match /^[a-z][a-z0-9_]{0,62}$/");
  }
}
