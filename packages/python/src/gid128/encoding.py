from .constants import ALPHABET, BYTE_LENGTH, TEXT_LENGTH
from .errors import Gid128Error

_DECODE = {char: index for index, char in enumerate(ALPHABET)}


def encode_base64sort(data: bytes) -> str:
    if len(data) != BYTE_LENGTH:
        raise Gid128Error(f"Base64Sort input must be exactly 16 bytes, got {len(data)}")

    out: list[str] = []
    buffer = 0
    bits = 0
    for byte in data:
        buffer = (buffer << 8) | byte
        bits += 8
        while bits >= 6:
            bits -= 6
            out.append(ALPHABET[(buffer >> bits) & 0x3F])
    if bits:
        out.append(ALPHABET[(buffer << (6 - bits)) & 0x3F])

    text = "".join(out)
    if len(text) != TEXT_LENGTH:  # pragma: no cover - defensive invariant
        raise Gid128Error(f"Internal encoding error: expected 22 chars, got {len(text)}")
    return text


def decode_base64sort(text: str) -> bytes:
    if len(text) != TEXT_LENGTH:
        raise Gid128Error(f"GID-128 text must be exactly 22 characters, got {len(text)}")

    out = bytearray()
    buffer = 0
    bits = 0
    for index, char in enumerate(text):
        value = _DECODE.get(char, -1)
        if value < 0:
            raise Gid128Error(f"Invalid GID-128 character at index {index}")
        if index == TEXT_LENGTH - 1 and value & 0x0F:
            raise Gid128Error("GID-128 text is not canonical")
        buffer = (buffer << 6) | value
        bits += 6
        while bits >= 8:
            bits -= 8
            if len(out) < BYTE_LENGTH:
                out.append((buffer >> bits) & 0xFF)

    if len(out) != BYTE_LENGTH:  # pragma: no cover - defensive invariant
        raise Gid128Error("Invalid GID-128 text payload")
    return bytes(out)
