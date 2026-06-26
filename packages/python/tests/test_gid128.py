import json
from pathlib import Path

import pytest

import gid128.generator as generator_module
from gid128 import (
    ALPHABET,
    DNS,
    MAX,
    NIL,
    SPEC_VERSION,
    BackendInfo,
    Gid128,
    Gid128Error,
    Gid128Generator,
    backend,
    backend_info,
    compare,
    custom_alphabet,
    custom_random,
    decode_base64sort,
    decode_time,
    derive,
    encode_base64sort,
    encode_time,
    factory,
    from_buffer,
    from_bytes,
    from_hex,
    from_sql_hex,
    from_uuid_bytes,
    from_uuid_string,
    get_suffix,
    get_type,
    gid,
    gid_bytes,
    is_keyed_public_token,
    is_public_token,
    max,
    monotonic_factory,
    nil,
    non_secure,
    parse,
    parse_bytes,
    parse_prefixed,
    public_decode,
    public_decode_with_keyring,
    public_encode,
    public_encode_with_key_id,
    sql_hex_to_bytes,
    stringify,
    timestamp_from_bytes,
    timestamp_ms,
    to_buffer,
    to_bytes,
    to_sql_hex,
    to_string,
    to_uuid_bytes,
    to_uuid_string,
    v1,
    v1_to_v6,
    v3,
    v4,
    v5,
    v6,
    v6_to_v1,
    v7,
    validate,
    version,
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


def test_backend_compatible_api_aliases():
    id = gid()

    assert isinstance(backend, BackendInfo)
    assert backend.kind == "native"
    assert backend.name == "rust-pyo3"
    assert backend.fallback is False
    assert backend_info() == backend
    assert len(gid_bytes()) == 16
    assert id.to_string() == id.text
    assert id.to_bytes() == id.bytes
    assert id.to_hex() == id.hex
    assert to_string(id) == id.text
    assert to_bytes(id) == id.bytes
    assert timestamp_ms(id) == id.timestamp_ms
    assert timestamp_ms(id.text) == id.timestamp_ms


def test_invalid_text_vectors():
    for text in VECTORS["invalidText"]:
        with pytest.raises(Gid128Error):
            parse(text)


def test_sort_order_matches_binary_order():
    ids = [from_hex(value) for value in VECTORS["sortOrder"]]
    assert [id.hex for id in sorted(ids, key=lambda item: item.bytes)] == VECTORS["sortOrder"]
    assert compare(ids[0], ids[-1]) < 0
    assert ids[0] < ids[-1]
    assert ids[0] <= ids[0]
    assert ids[-1] >= ids[0]
    assert ids[-1] > ids[0]
    assert hash(ids[0]) == hash(from_hex(ids[0].hex))
    assert repr(ids[0]).startswith("Gid128('")
    assert ids[0].__lt__(object()) is NotImplemented
    assert ids[0].__le__(object()) is NotImplemented
    assert ids[0].__gt__(object()) is NotImplemented
    assert ids[0].__ge__(object()) is NotImplemented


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
    assert get_type(data["text"]) == data["type"]
    assert get_suffix(data["text"]) == data["suffix"]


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

    generator = Gid128Generator(now_ms=lambda: 1.5, random_bytes=lambda length: bytes(length))
    assert generator.new().timestamp_ms == 1

    generator = Gid128Generator(now_ms=lambda: 2**48, random_bytes=lambda length: bytes(length))
    with pytest.raises(Gid128Error):
        generator.new()

    generator = Gid128Generator(now_ms=lambda: 1, random_bytes=lambda length: bytes(length - 1))
    with pytest.raises(Gid128Error):
        generator.new()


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
    assert to_buffer(id) == id.bytes
    assert from_buffer(bytearray(id.bytes)) == id
    assert to_sql_hex(id) == id.hex
    assert from_sql_hex("\\x" + id.hex) == id
    assert sql_hex_to_bytes("\\x" + id.hex) == id.bytes
    assert to_uuid_bytes(id) == id.bytes
    assert from_uuid_bytes(id.bytes) == id
    assert timestamp_from_bytes(id.bytes) == id.timestamp_ms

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
        parse_prefixed("notprefixed")
    with pytest.raises(Gid128Error):
        parse_prefixed(with_prefix("user", id), "order")
    with pytest.raises(Gid128Error):
        with_prefix("Bad", id)
    with pytest.raises(Gid128Error):
        public_decode_with_keyring("k2_" + token, {"k1": key})
    with pytest.raises(Gid128Error):
        public_decode_with_keyring("0" * 22, {"k1": key})

    assert not is_public_token("!")
    assert not is_public_token("!" * 22)
    assert not is_keyed_public_token("0" * 22)
    assert not is_keyed_public_token("_" + token)


def test_wait_next_ms_spins_until_time_advances(monkeypatch):
    values = iter([10, 10, 11])
    monkeypatch.setattr(generator_module, "now_ms_default", lambda: next(values))
    assert wait_next_ms_default(10) == 11


def test_default_gid_overflow_waits_next_millisecond(monkeypatch):
    monkeypatch.setattr(generator_module, "_default_last_ms", 10)
    monkeypatch.setattr(generator_module, "_default_tail_int", (1 << 80) - 1)
    monkeypatch.setattr(generator_module, "_default_stride", 1)
    monkeypatch.setattr(generator_module.time, "time", lambda: 0.010)
    monkeypatch.setattr(generator_module, "wait_next_ms_default", lambda last_ms: last_ms + 1)
    monkeypatch.setattr(generator_module.os, "urandom", lambda length: bytes([1]) * length)

    id = generator_module.pure_python_gid_for_testing()

    assert id.timestamp_ms == 11
    assert id.bytes[6:] == bytes([1]) * 10


def test_uuid_compat_surface():
    id = from_hex("00112233445566778899aabbccddeeff")
    padded = b"xx" + id.bytes + b"yy"

    assert NIL == "0000000000000000000000"
    assert MAX == "~~~~~~~~~~~~~~~~~~~~~l"
    assert SPEC_VERSION == 1
    assert DNS == "6ba7b810-9dad-11d1-80b4-00c04fd430c8"
    assert nil().bytes == bytes(16)
    assert max().bytes == bytes([0xFF]) * 16
    assert stringify(padded, 2) == id.text
    assert parse_bytes(id.text) == id.bytes
    assert validate(id.text)
    assert not validate("not-valid")
    assert version(id.text) == 1
    assert validate(v4())
    assert validate(v1())
    assert v4(id.bytes) == id.text
    assert v1_to_v6(id.text) == id.text
    assert v6_to_v1(id.text) == id.text
    assert v3("python", DNS) == derive("python", DNS, "md5").text
    assert v5("python", DNS) == derive("python", DNS, "sha1").text

    for text in [v1(123), v6(123), v7(123)]:
        parsed = parse(text)
        assert parsed.timestamp_ms == 123

    with pytest.raises(Gid128Error):
        stringify(id.bytes, -1)
    with pytest.raises(Gid128Error):
        version("not-valid")
    with pytest.raises(Gid128Error):
        v1(-1)
    with pytest.raises(Gid128Error):
        v1_to_v6("not-valid")
    with pytest.raises(Gid128Error):
        v4(b"short")


def test_custom_id_and_factories():
    deterministic = custom_random("ab", 8, lambda length: bytes([0, 1]) * ((length // 2) + 1))
    assert deterministic() == "abababab"
    assert deterministic(4) == "abab"

    secure = custom_alphabet("abc", 5)
    assert len(secure()) == 5
    assert set(secure(8)) <= set("abc")
    assert len(non_secure(7)) == 7

    monotonic = monotonic_factory(
        now_ms=lambda: 10,
        random_bytes=lambda length: bytes(length),
        random_increment=lambda: 1,
    )
    first = monotonic()
    second = monotonic()
    assert first < second

    factory_id = factory(now_ms=lambda: 11, random_bytes=lambda length: bytes([1]) * length)
    assert parse(factory_id()).timestamp_ms == 11

    with pytest.raises(Gid128Error):
        custom_alphabet("a")
    with pytest.raises(Gid128Error):
        custom_alphabet("aa")
    with pytest.raises(Gid128Error):
        custom_alphabet("ab", 0)
    with pytest.raises(Gid128Error):
        deterministic(0)
