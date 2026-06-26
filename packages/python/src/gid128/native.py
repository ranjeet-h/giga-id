try:
    from . import _native
except ImportError as exc:  # pragma: no cover - exercised when native build is missing.
    raise ImportError(
        "GID-128 Rust native backend is required. Run `npm run native:build` before using gid128."
    ) from exc

from .errors import Gid128Error


def _call_native(fn, *args):
    try:
        return fn(*args)
    except ValueError as exc:
        raise Gid128Error(str(exc)) from exc


def native_gid() -> str:
    return _call_native(_native.gid)


def native_gid_bytes() -> bytes:
    return _call_native(_native.gid_bytes)


def native_gid_bytes_batch(count: int) -> list[bytes]:
    return _call_native(_native.gid_bytes_batch, count)


def native_parse(text: str) -> bytes:
    return _call_native(_native.parse, text)


def native_from_bytes(data: bytes) -> str:
    return _call_native(_native.from_bytes, data)


def native_from_hex(text: str) -> str:
    return _call_native(_native.from_hex, text)


def native_timestamp_ms(text: str) -> int:
    return _call_native(_native.timestamp_ms, text)


def native_validate(text: str) -> bool:
    return _call_native(_native.validate, text)


def native_public_encode(text: str, key: bytes) -> str:
    return _call_native(_native.public_encode, text, key)


def native_public_decode(text: str, key: bytes) -> str:
    return _call_native(_native.public_decode, text, key)
