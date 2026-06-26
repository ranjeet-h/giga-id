import re
from collections.abc import Mapping

from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

from .constants import BYTE_LENGTH, TEXT_LENGTH
from .core import Gid128
from .encoding import decode_base64sort, encode_base64sort
from .errors import Gid128Error
from .native import native_public_decode, native_public_encode

_KID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9.-]{0,31}$")


def public_encode(id: Gid128, key: bytes) -> str:
    return native_public_encode(id.text, bytes(key))


def public_encode_pure_for_testing(id: Gid128, key: bytes) -> str:
    assert_key32(key)
    encryptor = Cipher(algorithms.AES(key), modes.ECB()).encryptor()
    return encode_base64sort(encryptor.update(id.bytes) + encryptor.finalize())


def public_decode(text: str, key: bytes) -> Gid128:
    from .core import parse

    return parse(native_public_decode(text, bytes(key)))


def public_decode_pure_for_testing(text: str, key: bytes) -> Gid128:
    assert_key32(key)
    decryptor = Cipher(algorithms.AES(key), modes.ECB()).decryptor()
    return Gid128(decryptor.update(decode_base64sort(text)) + decryptor.finalize())


def public_encode_with_key_id(id: Gid128, kid: str, key: bytes) -> str:
    assert_kid(kid)
    return f"{kid}_{public_encode(id, key)}"


def public_decode_with_keyring(text: str, keyring: Mapping[str, bytes]) -> Gid128:
    kid, sep, token = text.partition("_")
    if not sep:
        raise Gid128Error("Keyed public token must use kid_gid_x format")
    assert_kid(kid)
    key = keyring.get(kid)
    if key is None:
        raise Gid128Error(f"No public key found for kid {kid}")
    return public_decode(token, key)


def is_public_token(text: str) -> bool:
    try:
        return len(text) == TEXT_LENGTH and len(decode_base64sort(text)) == BYTE_LENGTH
    except Gid128Error:
        return False


def is_keyed_public_token(text: str) -> bool:
    try:
        kid, sep, token = text.partition("_")
        if not sep:
            return False
        assert_kid(kid)
        return is_public_token(token)
    except Gid128Error:
        return False


def assert_key32(key: bytes) -> None:
    if not isinstance(key, (bytes, bytearray, memoryview)) or len(key) != 32:
        raise Gid128Error("GID-128 public key must be exactly 32 bytes")


def assert_kid(kid: str) -> None:
    if not _KID_RE.fullmatch(kid):
        raise Gid128Error("Public key id must match /^[A-Za-z0-9][A-Za-z0-9.-]{0,31}$/")
