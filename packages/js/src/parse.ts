import { Gid128 } from "./gid128.js";
import { nativeCall } from "./native-node.js";

export function parse(text: string): Gid128 {
  return new Gid128(nativeCall((native) => native.parse(text)), true);
}
