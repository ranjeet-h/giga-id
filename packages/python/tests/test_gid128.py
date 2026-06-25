import json
from pathlib import Path

import pytest

from gid128 import (
    ALPHABET,
    Gid128,
    Gid128Error,
    Gid128Generator,
    compare,
    decode_base64sort,
    decode_time,
    derive,
    encode_base64sort,
    encode_time,
    from_bytes,
    from_hex,
    from_uuid_string,
    gid,
    is_keyed_public_token,
    is_public_token,
    parse,
    parse_prefixed,
    public_decode,
    public_decode_with_keyring,
    public_encode,
    public_encode_with_key_id,
    to_uuid_string,
    with_prefix,
)
from gid128.compat import namespace_bytes
from gid128.core import pack
from gid128.generator import (
    increment_tail,
    random_positive_increment,
    random_tail,
    wait_next_ms_default,
)

VECTORS = json.loads(
    (Path(__file__).resolve().parents[3] / "spec" / "test-vectors.json").read_text()
)


def test_spec_vectors_round_trip():
    assert VECTORS["alphabet"] == ALPHABET

    for vector in VECTORS["valid"]:
        id = from_hex(vector["hex"])
        assert str(id) == vector["text"]
        assert id.hex == vector["hex"]
        assert id.timestamp_ms == vector["timestampMs"]
        assert parse(vector["text"]).hex == vector["hex"]
        assert encode_base64sort(bytes.fromhex(vector["hex"])) == vector["text"]
        assert decode_base64sort(vector["text"]).hex() == vector["hex"]


def test_invalid_text_vectors():
    for text in VECTORS["invalidText"]:
        with pytest.raises(Gid128Error):
            parse(text)


def test_sort_order_matches_binary_order():
    ids = [from_hex(value) for value in VECTORS["sortOrder"]]
    assert [id.hex for id in sorted(ids, key=str)] == [
        id.hex for id in sorted(ids, key=lambda item: item.bytes)
    ]
    assert compare(ids[0], ids[-1]) < 0


def test_public_token_vectors():
    id = from_hex(VECTORS["publicToken"]["hex"])
    key = bytes.fromhex(VECTORS["publicToken"]["keyHex"])
    assert public_encode(id, key) == VECTORS["publicToken"]["token"]
    assert public_decode(VECTORS["publicToken"]["token"], key) == id
    assert public_encode_with_key_id(id, "k1", key) == VECTORS["publicToken"]["keyedToken"]
    assert public_decode_with_keyring(VECTORS["publicToken"]["keyedToken"], {"k1": key}) == id
    assert is_public_token(VECTORS["publicToken"]["token"])
    assert not is_public_token(VECTORS["publicToken"]["keyedToken"])
    assert is_keyed_public_token(VECTORS["publicToken"]["keyedToken"])


def test_deterministic_vectors_and_uuid_bridge():
    data = VECTORS["deterministic"]
    assert derive(data["name"], data["namespace"], "md5").text == data["v3"]
    assert derive(data["name"], data["namespace"], "sha1").text == data["v5"]
    assert derive(data["name"], data["namespace"]).text == data["deriveSha256"]

    uuid_text = "00112233-4455-6677-8899-aabbccddeeff"
    assert from_uuid_string(uuid_text).hex == "00112233445566778899aabbccddeeff"
    assert to_uuid_string(from_uuid_string(uuid_text)) == uuid_text


def test_prefix_vectors():
    data = VECTORS["prefixed"]
    assert with_prefix(data["type"], data["suffix"]) == data["text"]
    parsed = parse_prefixed(data["text"], data["type"])
    assert parsed.type == data["type"]
    assert parsed.suffix == data["suffix"]
    assert parsed.id == parse(data["suffix"])


def test_generator_edge_vectors():
    rollback = VECTORS["clockRollback"]
    times = list(rollback["times"])
    generator = Gid128Generator(
        now_ms=lambda: times.pop(0) if times else rollback["times"][-1],
        random_bytes=lambda length: bytes.fromhex(rollback["tailHex"]),
        random_increment=lambda: rollback["increment"],
    )
    assert [generator.new().hex for _ in range(3)] == rollback["expectedHex"]

    overflow = VECTORS["overflow"]
    first_random = True

    def random_bytes(length):
        nonlocal first_random
        if first_random:
            first_random = False
            return bytes.fromhex(overflow["firstTailHex"])
        return bytes(length)

    generator = Gid128Generator(
        now_ms=lambda: overflow["time"],
        random_bytes=random_bytes,
        random_increment=lambda: overflow["increment"],
        wait_next_ms=lambda last_ms: overflow["waitTime"],
    )
    assert [generator.new().hex for _ in range(2)] == overflow["expectedHex"]


def test_api_validation_and_helpers():
    id = gid()
    assert len(id.text) == 22
    assert len(id.bytes) == 16
    assert len(Gid128.new().text) == 22
    assert Gid128.parse(id.text) == id
    assert Gid128.from_bytes(id.bytes) == id
    assert Gid128.from_bytes(bytearray(id.bytes)) == id
    assert Gid128.from_bytes(memoryview(id.bytes)) == id
    assert Gid128.from_hex(id.hex) == id
    assert decode_time(id.text) == id.timestamp_ms
    assert encode_time(id.timestamp_ms) == id.text[:8]
    assert id.public_encode(bytes(32)) == public_encode(id, bytes(32))

    with pytest.raises(Gid128Error):
        from_bytes(b"short")
    with pytest.raises(Gid128Error):
        from_hex("bad")
    with pytest.raises(Gid128Error):
        encode_base64sort(b"short")
    with pytest.raises(Gid128Error):
        encode_time(-1)
    with pytest.raises(Gid128Error):
        encode_time(2**48)
    with pytest.raises(Gid128Error):
        pack(1, b"short")
    with pytest.raises(Gid128Error):
        public_encode(id, b"short")
    with pytest.raises(Gid128Error):
        public_encode_with_key_id(id, "_bad", bytes(32))
    with pytest.raises(Gid128Error):
        public_decode_with_keyring(id.text, {"k1": bytes(32)})


def test_validation_edge_cases():
    id = gid()
    key = bytes(32)
    token = public_encode(id, key)

    assert namespace_bytes(id.bytes) == id.bytes
    assert namespace_bytes(bytearray(id.bytes)) == id.bytes
    assert namespace_bytes(id.to_uuid_string()) == id.bytes
    assert namespace_bytes(id.text) == id.bytes
    assert 1 <= random_positive_increment() <= 0x10000
    assert len(wait_next_ms_default(-1).to_bytes(6, "big")) == 6

    with pytest.raises(Gid128Error):
        from_uuid_string("not-a-uuid")
    with pytest.raises(Gid128Error):
        derive("name", id.text, "sha512")
    with pytest.raises(Gid128Error):
        decode_base64sort("0" * 21)
    with pytest.raises(Gid128Error):
        decode_base64sort("!" + ("0" * 21))
    with pytest.raises(Gid128Error):
        decode_base64sort(("0" * 21) + "1")
    with pytest.raises(Gid128Error):
        increment_tail(bytes(10), 0)
    with pytest.raises(Gid128Error):
        increment_tail(bytes(10), 0x1_0000_0000)
    with pytest.raises(Gid128Error):
        random_tail(lambda length: bytes(length - 1))
    with pytest.raises(Gid128Error):
        parse_prefixed(id.text)
    with pytest.raises(Gid128Error):
        parse_prefixed(with_prefix("user", id), "order")
    with pytest.raises(Gid128Error):
        with_prefix("Bad", id)
    with pytest.raises(Gid128Error):
        public_decode_with_keyring("k2_" + token, {"k1": key})

    assert not is_public_token("!")
    assert not is_keyed_public_token(token)
    assert not is_keyed_public_token("_" + token)
