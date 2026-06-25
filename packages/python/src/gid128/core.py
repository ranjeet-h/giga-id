from __future__ import annotations

from dataclasses import dataclass
from typing import Union

from .bytes import bytes_from_hex, copy_bytes16, read_timestamp, write_timestamp
from .constants import BYTE_LENGTH
from .encoding import decode_base64sort, encode_base64sort
from .errors import Gid128Error


@dataclass(frozen=True, order=True)
class Gid128:
    bytes: bytes

    def __post_init__(self) -> None:
        object.__setattr__(self, "bytes", copy_bytes16(self.bytes))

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

    def public_encode(self, key: bytes) -> str:
        from .public_token import public_encode

        return public_encode(self, key)

    def __str__(self) -> str:
        return self.text


def from_bytes(data: Union[bytes, bytearray, memoryview]) -> Gid128:
    return Gid128(copy_bytes16(data))


def from_hex(text: str) -> Gid128:
    return Gid128(bytes_from_hex(text))


def parse(text: str) -> Gid128:
    return Gid128(decode_base64sort(text))


def compare(a: Gid128, b: Gid128) -> int:
    return (a.bytes > b.bytes) - (a.bytes < b.bytes)


def pack(timestamp_ms: int, tail: bytes) -> Gid128:
    if len(tail) != BYTE_LENGTH - 6:
        raise Gid128Error(f"Tail must be exactly 10 bytes, got {len(tail)}")
    return Gid128(write_timestamp(timestamp_ms) + tail)
