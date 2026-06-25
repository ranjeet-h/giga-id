import {
  gid,
  parse,
  publicDecode,
  publicDecodeWithKeyring,
  publicEncode,
  publicEncodeWithKeyId,
  withPrefix
} from "../../packages/js/dist/index.js";

const id = gid();
const text = id.toString();
const key = crypto.getRandomValues(new Uint8Array(32));
const publicId = publicEncode(id, key);
const keyedPublicId = publicEncodeWithKeyId(id, { kid: "k1", key });
const apiId = withPrefix("order", id);

const result = {
  ok:
    text.length === 22 &&
    publicId.length === 22 &&
    parse(text).equals(id) &&
    publicDecode(publicId, key).equals(id) &&
    publicDecodeWithKeyring(keyedPublicId, { k1: key }).equals(id),
  gid_s: text,
  gid_x: publicId,
  keyedPublicId,
  apiId,
  timestampMs: id.timestampMs(),
  hex: id.toHex()
};

console.log(JSON.stringify(result, null, 2));

if (!result.ok) {
  process.exitCode = 1;
}

