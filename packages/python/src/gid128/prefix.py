import re
from dataclasses import dataclass
from typing import Optional, Union

from .core import Gid128, parse
from .errors import Gid128Error

_TYPE_RE = re.compile(r"^[a-z][a-z0-9_]{0,62}$")


@dataclass(frozen=True)
class PrefixedGid:
    type: str
    suffix: str
    id: Gid128


def with_prefix(type: str, id: Union[Gid128, str]) -> str:
    assert_type(type)
    suffix = str(id)
    parse(suffix)
    return f"{type}_{suffix}"


def parse_prefixed(text: str, expected_type: Optional[str] = None) -> PrefixedGid:
    type, sep, suffix = text.partition("_")
    if not sep:
        raise Gid128Error("Prefixed GID must use type_gid format")
    assert_type(type)
    if expected_type is not None and type != expected_type:
        raise Gid128Error(f"Expected prefixed GID type {expected_type}, got {type}")
    return PrefixedGid(type=type, suffix=suffix, id=parse(suffix))


def assert_type(type: str) -> None:
    if not _TYPE_RE.fullmatch(type):
        raise Gid128Error("GID prefix type must match /^[a-z][a-z0-9_]{0,62}$/")


def get_type(text: str) -> str:
    return parse_prefixed(text).type


def get_suffix(text: str) -> str:
    return parse_prefixed(text).suffix
