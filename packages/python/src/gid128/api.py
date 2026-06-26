from typing import Union

from .core import Gid128
from .native import native_gid_bytes, native_timestamp_ms


def gid_bytes() -> bytes:
    return native_gid_bytes()


def to_string(id: Gid128) -> str:
    return id.text


def to_bytes(id: Gid128) -> bytes:
    return id.bytes


def timestamp_ms(id: Union[Gid128, str]) -> int:
    return native_timestamp_ms(id) if isinstance(id, str) else id.timestamp_ms
