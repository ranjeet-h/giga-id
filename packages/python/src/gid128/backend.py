from dataclasses import dataclass

from .native import native_gid


@dataclass(frozen=True)
class BackendInfo:
    kind: str
    name: str
    fallback: bool


backend = BackendInfo(kind="native", name="rust-pyo3", fallback=False)


def backend_info() -> BackendInfo:
    native_gid()
    return backend
