import hashlib
import re
import secrets
from typing import Optional, Union

from .bytes import copy_bytes16
from .constants import BYTE_LENGTH
from .core import Gid128, from_bytes, from_hex
from .encoding import decode_base64sort
from .errors import Gid128Error

_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)

NIL = "----------------------"
MAX = "zzzzzzzzzzzzzzzzzzzzzk"
SPEC_VERSION = 1
DNS = "6ba7b810-9dad-11d1-80b4-00c04fd430c8"
URL = "6ba7b811-9dad-11d1-80b4-00c04fd430c8"
OID = "6ba7b812-9dad-11d1-80b4-00c04fd430c8"
X500 = "6ba7b814-9dad-11d1-80b4-00c04fd430c8"


def stringify(data: Union[bytes, bytearray, memoryview], offset: int = 0) -> str:
    if not isinstance(offset, int) or offset < 0:
        raise Gid128Error(f"Invalid byte offset: {offset}")
    return from_bytes(bytes(data)[offset : offset + BYTE_LENGTH]).text


def parse_bytes(text: str) -> bytes:
    return decode_base64sort(text)


def validate(text: str) -> bool:
    try:
        decode_base64sort(text)
        return True
    except Gid128Error:
        return False


def version(text: str) -> int:
    if not validate(text):
        raise Gid128Error("Invalid GID-128 text")
    return SPEC_VERSION


def nil() -> Gid128:
    return from_bytes(bytes(BYTE_LENGTH))


def max() -> Gid128:
    return from_bytes(bytes([0xFF]) * BYTE_LENGTH)


def from_uuid_string(text: str) -> Gid128:
    if not _UUID_RE.fullmatch(text):
        raise Gid128Error("Invalid UUID string")
    return from_hex(text.replace("-", ""))


def to_uuid_string(id: Gid128) -> str:
    return id.to_uuid_string()


def from_uuid_bytes(data: Union[bytes, bytearray, memoryview]) -> Gid128:
    return from_bytes(data)


def to_uuid_bytes(id: Gid128) -> bytes:
    return id.bytes


def v1(msecs: Optional[int] = None) -> str:
    return time_gid(msecs).text


def v4(random: Optional[Union[bytes, bytearray, memoryview]] = None) -> str:
    if random is not None:
        return from_bytes(random).text
    from .generator import gid

    return gid().text


def v6(msecs: Optional[int] = None) -> str:
    return time_gid(msecs).text


def v7(msecs: Optional[int] = None) -> str:
    return time_gid(msecs).text


def v1_to_v6(text: str) -> str:
    assert_valid_gid(text)
    return text


def v6_to_v1(text: str) -> str:
    assert_valid_gid(text)
    return text


def v3(name: Union[str, bytes], namespace: Union[str, bytes]) -> str:
    return derive(name, namespace, "md5").text


def v5(name: Union[str, bytes], namespace: Union[str, bytes]) -> str:
    return derive(name, namespace, "sha1").text


def derive(
    name: Union[str, bytes],
    namespace: Union[str, bytes],
    hash: str = "sha256",
) -> Gid128:
    ns = namespace_bytes(namespace)
    value = name.encode() if isinstance(name, str) else bytes(name)
    payload = ns + value
    if hash == "md5":
        digest = hashlib.md5(payload, usedforsecurity=False).digest()
    elif hash == "sha1":
        digest = hashlib.sha1(payload, usedforsecurity=False).digest()
    elif hash == "sha256":
        digest = hashlib.sha256(payload).digest()
    else:
        raise Gid128Error(f"Unsupported hash: {hash}")
    return from_bytes(digest[:BYTE_LENGTH])


def namespace_bytes(namespace: Union[str, bytes, bytearray, memoryview]) -> bytes:
    if isinstance(namespace, (bytes, bytearray, memoryview)):
        return copy_bytes16(namespace)
    if _UUID_RE.fullmatch(namespace):
        return bytes.fromhex(namespace.replace("-", ""))
    return decode_base64sort(namespace)


def time_gid(msecs: Optional[int]) -> Gid128:
    if msecs is None:
        from .generator import gid

        return gid()
    if not isinstance(msecs, int) or msecs < 0:
        raise Gid128Error(f"Invalid msecs: {msecs}")
    timestamp = msecs.to_bytes(6, "big")
    return from_bytes(timestamp + secrets.token_bytes(10))


def assert_valid_gid(text: str) -> None:
    if not validate(text):
        raise Gid128Error("Invalid GID-128 text")
