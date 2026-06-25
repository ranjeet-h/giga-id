import { Gid128Error } from "./errors.js";
import type { AnyBytes } from "./types.js";

export function incrementTail(tail: AnyBytes, increment: number): boolean {
  if (!Number.isInteger(increment) || increment <= 0 || increment > 0xffff_ffff) {
    throw new Gid128Error(`Invalid tail increment: ${increment}`);
  }

  let carry = increment;
  for (let i = tail.length - 1; i >= 0; i -= 1) {
    carry += tail[i]!;
    tail[i] = carry & 0xff;
    carry = Math.floor(carry / 256);
    if (carry === 0) {
      return true;
    }
  }
  return false;
}
