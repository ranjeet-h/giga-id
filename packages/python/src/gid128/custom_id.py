import math
import random
import secrets
from collections.abc import Callable
from typing import Optional, Protocol

from .errors import Gid128Error

RandomSource = Callable[[int], bytes]


class CustomIdFactory(Protocol):
    def __call__(self, size: Optional[int] = None) -> str: ...


_NON_SECURE_ALPHABET = "ModuleSymbhasOwnPr-0123456789ABCDEFGHNRVfgctiUvz_KqYTJkLxpZXIjQW"


def custom_alphabet(alphabet: str, default_size: int = 21) -> CustomIdFactory:
    assert_alphabet(alphabet)
    assert_size(default_size)

    def factory(size: Optional[int] = None) -> str:
        return build_custom_id(
            alphabet, default_size if size is None else size, secrets.token_bytes
        )

    return factory


def custom_random(
    alphabet: str,
    default_size: int,
    random_source: RandomSource,
) -> CustomIdFactory:
    assert_alphabet(alphabet)
    assert_size(default_size)

    def factory(size: Optional[int] = None) -> str:
        return build_custom_id(alphabet, default_size if size is None else size, random_source)

    return factory


def non_secure(size: int = 21) -> str:
    assert_size(size)
    return "".join(
        _NON_SECURE_ALPHABET[int(random.random() * len(_NON_SECURE_ALPHABET))] for _ in range(size)
    )


def build_custom_id(alphabet: str, size: int, random_source: RandomSource) -> str:
    assert_size(size)
    mask = (2 << math.floor(math.log2(len(alphabet) - 1))) - 1
    step = math.ceil((1.6 * mask * size) / len(alphabet))
    out = []

    while len(out) < size:
        for byte in random_source(step):
            index = byte & mask
            if index < len(alphabet):
                out.append(alphabet[index])
                if len(out) == size:
                    break

    return "".join(out)


def assert_alphabet(alphabet: str) -> None:
    if not isinstance(alphabet, str) or len(alphabet) < 2 or len(alphabet) > 256:
        raise Gid128Error("Custom alphabet must contain 2 to 256 characters")
    if len(set(alphabet)) != len(alphabet):
        raise Gid128Error("Custom alphabet must not contain duplicate characters")


def assert_size(size: int) -> None:
    if not isinstance(size, int) or size < 1:
        raise Gid128Error(f"Invalid custom ID size: {size}")
