import { decodeBase64Sort } from "./encoding/base64sort.js";
import { Gid128 } from "./gid128.js";

export function parse(text: string): Gid128 {
  return new Gid128(decodeBase64Sort(text), true);
}
