import hashlib
import re
from typing import Union

from .bytes import copy_bytes16
from .constants import BYTE_LENGTH
from .core import Gid128, from_bytes, from_hex
from .encoding import decode_base64sort
from .errors import Gid128Error

_UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)


def from_uuid_string(text: str) -> Gid128:
    if not _UUID_RE.fullmatch(text):
        raise Gid128Error("Invalid UUID string")
    return from_hex(text.replace("-", ""))


def to_uuid_string(id: Gid128) -> str:
    return id.to_uuid_string()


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
