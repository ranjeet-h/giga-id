from typing import Union

from .bytes import bytes_from_hex
from .core import Gid128, from_bytes, from_hex


def to_buffer(id: Gid128) -> bytes:
    return id.bytes


def from_buffer(buffer: Union[bytes, bytearray, memoryview]) -> Gid128:
    return from_bytes(buffer)


def to_sql_hex(id: Gid128) -> str:
    return id.hex


def from_sql_hex(hex: str) -> Gid128:
    return from_hex(strip_sql_hex_prefix(hex))


def sql_hex_to_bytes(hex: str) -> bytes:
    return bytes_from_hex(strip_sql_hex_prefix(hex))


def strip_sql_hex_prefix(hex: str) -> str:
    return hex[2:] if hex.startswith("\\x") else hex
