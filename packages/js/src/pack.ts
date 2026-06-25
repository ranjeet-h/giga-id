import { BYTE_LENGTH, TAIL_OFFSET } from "./constants.js";
import { writeTimestampMs } from "./bytes.js";
import { Gid128 } from "./gid128.js";
import type { AnyBytes } from "./types.js";

export function pack(timestampMs: number, tail: AnyBytes): Gid128 {
  const bytes = new Uint8Array(BYTE_LENGTH);
  writeTimestampMs(bytes, timestampMs);
  bytes.set(tail, TAIL_OFFSET);
  return new Gid128(bytes, true);
}
