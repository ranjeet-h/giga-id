from gid128 import (
    backend_info,
    gid,
    parse,
    public_decode,
    public_decode_with_keyring,
    public_encode,
    public_encode_with_key_id,
    with_prefix,
)


def main() -> None:
    key = bytes([1]) * 32
    id = gid()
    public_id = public_encode(id, key)
    keyed_public_id = public_encode_with_key_id(id, "k1", key)
    api_id = with_prefix("order", id)
    decoded_from_public_url = public_decode(public_id, key)
    db_lookup_id = decoded_from_public_url.text
    backend = backend_info()

    result = {
        "ok": (
            backend.kind == "native"
            and backend.fallback is False
            and len(id.text) == 22
            and len(public_id) == 22
            and parse(id.text) == id
            and db_lookup_id == id.text
            and public_decode_with_keyring(keyed_public_id, {"k1": key}) == id
        ),
        "backend": {
            "kind": backend.kind,
            "name": backend.name,
            "fallback": backend.fallback,
        },
        "gid_s": id.text,
        "gid_x": public_id,
        "keyedPublicId": keyed_public_id,
        "dbLookupId": db_lookup_id,
        "apiId": api_id,
        "timestampMs": id.timestamp_ms,
        "hex": id.hex,
    }

    print(result)

    if not result["ok"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
