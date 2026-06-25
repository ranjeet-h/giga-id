import re
from typing import Union

from .constants import BYTE_LENGTH, MAX_TIMESTAMP_MS, TIMESTAMP_LENGTH
from .errors import Gid128Error


def normalize_timestamp(value: int) -> int:
    if not isinstance(value, int) or value < 0 or value > MAX_TIMESTAMP_MS:
        raise Gid128Error(f"Invalid timestamp_ms: {value}")
    return value


def read_timestamp(data: bytes) -> int:
    return int.from_bytes(data[:TIMESTAMP_LENGTH], "big")


def write_timestamp(timestamp_ms: int) -> bytes:
    return normalize_timestamp(timestamp_ms).to_bytes(TIMESTAMP_LENGTH, "big")


def copy_bytes16(data: Union[bytes, bytearray, memoryview]) -> bytes:
    out = bytes(data)
    if len(out) != BYTE_LENGTH:
        raise Gid128Error(f"GID-128 bytes must be exactly 16 bytes, got {len(out)}")
    return out


def bytes_from_hex(text: str) -> bytes:
    if not re.fullmatch(r"[0-9a-fA-F]{32}", text):
        raise Gid128Error("GID-128 hex must be exactly 32 hexadecimal characters")
    return bytes.fromhex(text)
