from __future__ import annotations

import os
import secrets
import time
from collections.abc import Callable
from typing import Optional, Union

from .bytes import normalize_timestamp
from .constants import TAIL_LENGTH
from .core import Gid128, pack
from .errors import Gid128Error


def increment_tail(tail: bytes, increment: int) -> Optional[bytes]:
    if not isinstance(increment, int) or increment <= 0 or increment > 0xFFFFFFFF:
        raise Gid128Error(f"Invalid tail increment: {increment}")
    value = int.from_bytes(tail, "big") + increment
    if value > (1 << 80) - 1:
        return None
    return value.to_bytes(TAIL_LENGTH, "big")


class Gid128Generator:
    def __init__(
        self,
        *,
        now_ms: Optional[Callable[[], Union[int, float]]] = None,
        random_bytes: Optional[Callable[[int], bytes]] = None,
        random_increment: Optional[Callable[[], int]] = None,
        wait_next_ms: Optional[Callable[[int], int]] = None,
    ) -> None:
        self._last_ms = -1
        self._last_tail = bytes(TAIL_LENGTH)
        self._now_ms = now_ms or now_ms_default
        self._random_bytes = random_bytes or secrets.token_bytes
        self._random_increment = random_increment or random_positive_increment
        self._wait_next_ms = wait_next_ms or wait_next_ms_default

    def new(self) -> Gid128:
        now = self._now_ms()
        if not isinstance(now, int) or now < 0:
            now = normalize_timestamp(int(now))
        elif now > 0xFFFFFFFFFFFF:
            now = normalize_timestamp(now)
        if now > self._last_ms:
            self._last_ms = now
            tail = self._random_bytes(TAIL_LENGTH)
            if len(tail) != TAIL_LENGTH:
                tail = random_tail(lambda _length: tail)
            self._last_tail = tail
            return Gid128(now.to_bytes(6, "big") + tail)

        self._last_ms = max(now, self._last_ms)
        next_tail = increment_tail(self._last_tail, int(self._random_increment()))
        if next_tail is None:
            next_ms = normalize_timestamp(int(self._wait_next_ms(self._last_ms)))
            self._last_ms = max(next_ms, self._last_ms + 1)
            self._last_tail = random_tail(self._random_bytes)
        else:
            self._last_tail = next_tail
        return pack(self._last_ms, self._last_tail)


def now_ms_default() -> int:
    return int(time.time() * 1000)


def wait_next_ms_default(last_ms: int) -> int:
    now = now_ms_default()
    while now <= last_ms:
        now = now_ms_default()
    return now


def random_tail(random_bytes: Callable[[int], bytes]) -> bytes:
    tail = bytes(random_bytes(TAIL_LENGTH))
    if len(tail) != TAIL_LENGTH:
        raise Gid128Error(f"Random source returned {len(tail)} bytes, expected {TAIL_LENGTH}")
    return tail


def random_positive_increment() -> int:
    return int.from_bytes(secrets.token_bytes(2), "big") + 1


_default_last_ms = -1
_default_tail_int = 0
_default_stride = 1


def gid() -> Gid128:
    global _default_last_ms, _default_stride, _default_tail_int

    now = int(time.time() * 1000)
    if now > _default_last_ms:
        _default_last_ms = now
        entropy = os.urandom(TAIL_LENGTH + 2)
        _default_tail_int = int.from_bytes(entropy[:TAIL_LENGTH], "big")
        _default_stride = int.from_bytes(entropy[TAIL_LENGTH:], "big") + 1
        return Gid128._trusted(now.to_bytes(6, "big") + entropy[:TAIL_LENGTH])

    _default_last_ms = max(now, _default_last_ms)
    _default_tail_int += _default_stride
    if _default_tail_int > (1 << 80) - 1:
        next_ms = wait_next_ms_default(_default_last_ms)
        _default_last_ms = max(next_ms, _default_last_ms + 1)
        entropy = os.urandom(TAIL_LENGTH + 2)
        _default_tail_int = int.from_bytes(entropy[:TAIL_LENGTH], "big")
        _default_stride = int.from_bytes(entropy[TAIL_LENGTH:], "big") + 1
    return Gid128._trusted(
        _default_last_ms.to_bytes(6, "big") + _default_tail_int.to_bytes(TAIL_LENGTH, "big")
    )
