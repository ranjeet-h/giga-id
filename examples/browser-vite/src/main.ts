import {
  gid,
  parse,
  publicDecode,
  publicDecodeWithKeyring,
  publicEncode,
  publicEncodeWithKeyId,
  withPrefix
} from "@gid128/core";

const app = document.querySelector<HTMLPreElement>("#app")!;

try {
  const id = gid();
  const text = id.toString();
  const key = crypto.getRandomValues(new Uint8Array(32));
  const publicId = publicEncode(id, key);
  const keyedPublicId = publicEncodeWithKeyId(id, { kid: "k1", key });
  const apiId = withPrefix("order", id);
  const decodedFromPublicUrl = publicDecode(publicId, key);
  const dbLookupId = decodedFromPublicUrl.toString();

  const result = {
    ok:
      text.length === 22 &&
      publicId.length === 22 &&
      parse(text).equals(id) &&
      dbLookupId === text &&
      publicDecodeWithKeyring(keyedPublicId, { k1: key }).equals(id),
    runtime: "browser-wasm",
    gid_s: text,
    gid_x: publicId,
    keyedPublicId,
    dbLookupId,
    apiId,
    timestampMs: id.timestampMs(),
    hex: id.toHex()
  };

  app.textContent = JSON.stringify(result, null, 2);
} catch (error) {
  app.textContent = JSON.stringify(
    {
      ok: false,
      runtime: "browser-wasm",
      status: "not wired yet",
      reason:
        error instanceof Error
          ? error.message
          : String(error)
    },
    null,
    2
  );
}
