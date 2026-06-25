from collections.abc import Callable
from typing import Any

from .bytes import write_timestamp
from .constants import ALPHABET, TIMESTAMP_LENGTH
from .core import parse
from .generator import Gid128Generator


def encode_time(timestamp_ms: int) -> str:
    data = write_timestamp(timestamp_ms)
    out = []
    for index in range(0, TIMESTAMP_LENGTH, 3):
        value = (data[index] << 16) | (data[index + 1] << 8) | data[index + 2]
        out.append(ALPHABET[(value >> 18) & 0x3F])
        out.append(ALPHABET[(value >> 12) & 0x3F])
        out.append(ALPHABET[(value >> 6) & 0x3F])
        out.append(ALPHABET[value & 0x3F])
    return "".join(out)


def decode_time(text: str) -> int:
    return parse(text).timestamp_ms


def monotonic_factory(**options: Any) -> Callable[[], str]:
    generator = Gid128Generator(**options)
    return lambda: generator.new().text


def factory(**options: Any) -> Callable[[], str]:
    return monotonic_factory(**options)


def timestamp_from_bytes(data: bytes) -> int:
    return int.from_bytes(data[:TIMESTAMP_LENGTH], "big")
