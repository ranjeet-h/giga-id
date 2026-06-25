import { gid, parse, publicDecode, publicEncode } from "../packages/js/src/index.ts";

const id = gid();
const text = id.toString();
const key = new Uint8Array(32).fill(2);
const token = publicEncode(id, key);

if (text.length !== 22) throw new Error("bad text length");
if (!parse(text).equals(id)) throw new Error("parse mismatch");
if (!publicDecode(token, key).equals(id)) throw new Error("public token mismatch");

console.log(`bun smoke ok ${text}`);
