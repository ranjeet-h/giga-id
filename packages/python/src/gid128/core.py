from __future__ import annotations

from typing import Union

from .bytes import copy_bytes16, read_timestamp, write_timestamp
from .constants import BYTE_LENGTH
from .encoding import encode_base64sort
from .errors import Gid128Error
from .native import native_from_bytes, native_from_hex, native_parse


class Gid128:
    __slots__ = ("bytes",)

    bytes: bytes

    def __init__(self, data: Union[bytes, bytearray, memoryview]) -> None:
        self.bytes = copy_bytes16(data)

    @classmethod
    def _trusted(cls, data: bytes) -> "Gid128":
        id = cls.__new__(cls)
        id.bytes = data
        return id

    @classmethod
    def new(cls) -> "Gid128":
        from .generator import gid

        return gid()

    @classmethod
    def parse(cls, text: str) -> "Gid128":
        return parse(text)

    @classmethod
    def from_bytes(cls, data: Union[bytes, bytearray, memoryview]) -> "Gid128":
        return from_bytes(data)

    @classmethod
    def from_hex(cls, text: str) -> "Gid128":
        return from_hex(text)

    @property
    def text(self) -> str:
        return encode_base64sort(self.bytes)

    @property
    def hex(self) -> str:
        return self.bytes.hex()

    @property
    def timestamp_ms(self) -> int:
        return read_timestamp(self.bytes)

    def to_uuid_string(self) -> str:
        text = self.hex
        return f"{text[:8]}-{text[8:12]}-{text[12:16]}-{text[16:20]}-{text[20:]}"

    def to_string(self) -> str:
        return self.text

    def to_bytes(self) -> bytes:
        return self.bytes

    def to_hex(self) -> str:
        return self.hex

    def public_encode(self, key: bytes) -> str:
        from .public_token import public_encode

        return public_encode(self, key)

    def __eq__(self, other: object) -> bool:
        return isinstance(other, Gid128) and self.bytes == other.bytes

    def __lt__(self, other: object) -> bool:
        if not isinstance(other, Gid128):
            return NotImplemented
        return self.bytes < other.bytes

    def __le__(self, other: object) -> bool:
        if not isinstance(other, Gid128):
            return NotImplemented
        return self.bytes <= other.bytes

    def __gt__(self, other: object) -> bool:
        if not isinstance(other, Gid128):
            return NotImplemented
        return self.bytes > other.bytes

    def __ge__(self, other: object) -> bool:
        if not isinstance(other, Gid128):
            return NotImplemented
        return self.bytes >= other.bytes

    def __hash__(self) -> int:
        return hash(self.bytes)

    def __repr__(self) -> str:
        return f"Gid128('{self.text}')"

    def __str__(self) -> str:
        return self.text


def from_bytes(data: Union[bytes, bytearray, memoryview]) -> Gid128:
    return parse(native_from_bytes(bytes(data)))


def from_hex(text: str) -> Gid128:
    return parse(native_from_hex(text))


def parse(text: str) -> Gid128:
    return Gid128._trusted(native_parse(text))


def compare(a: Gid128, b: Gid128) -> int:
    return (a.bytes > b.bytes) - (a.bytes < b.bytes)


def pack(timestamp_ms: int, tail: bytes) -> Gid128:
    if len(tail) != BYTE_LENGTH - 6:
        raise Gid128Error(f"Tail must be exactly 10 bytes, got {len(tail)}")
    return Gid128(write_timestamp(timestamp_ms) + tail)
