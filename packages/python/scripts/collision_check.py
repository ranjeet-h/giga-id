from __future__ import annotations

import json
import os
import time

from gid128 import backend_info, gid


def main() -> None:
    count = read_count()
    mode = read_mode()
    progress_every = max(1, count // 10)
    seen: set[str] | None = set() if mode == "exact" else None
    previous: str | None = None
    started = time.perf_counter()
    estimated_ids_per_second = 100_000 if mode == "exact" else 250_000
    estimated_seconds = count / estimated_ids_per_second

    backend = backend_info()
    print(
        json.dumps(
            {
                "runtime": "python",
                "backend": {
                    "kind": backend.kind,
                    "name": backend.name,
                    "fallback": backend.fallback,
                },
                "mode": mode,
                "count": count,
                "estimatedSeconds": round(estimated_seconds),
            }
        )
    )

    if estimated_seconds > 24 * 60 * 60 and os.environ.get("GID128_COLLISION_FORCE") != "1":
        raise RuntimeError(
            "Requested count is estimated to take more than 24 hours. "
            "Use a proof/invariant test for assurance, or set "
            "GID128_COLLISION_FORCE=1 to run anyway."
        )

    for index in range(count):
        text = gid().text
        if mode == "exact":
            assert seen is not None
            if text in seen:
                raise RuntimeError(f"Duplicate GID-128 value at index {index}: {text}")
            seen.add(text)
        elif previous is not None and text <= previous:
            raise RuntimeError(
                "Non-monotonic or duplicate GID-128 value at "
                f"index {index}: previous={previous} current={text}"
            )
        previous = text

        if (index + 1) % progress_every == 0 or index + 1 == count:
            print(f"python {mode} collision check: {index + 1}/{count}")

    elapsed_seconds = time.perf_counter() - started
    print(
        json.dumps(
            {
                "ok": True,
                "runtime": "python",
                "mode": mode,
                "checked": count,
                "unique": len(seen) if seen is not None else count,
                "seconds": round(elapsed_seconds, 3),
                "idsPerSecond": round(count / elapsed_seconds),
            }
        )
    )


def read_count() -> int:
    raw = os.environ.get("GID128_COLLISION_COUNT", "1000000")
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError(f"GID128_COLLISION_COUNT must be a positive integer, got {raw}") from exc
    if value <= 0:
        raise ValueError(f"GID128_COLLISION_COUNT must be a positive integer, got {raw}")
    return value


def read_mode() -> str:
    mode = os.environ.get("GID128_COLLISION_MODE", "monotonic")
    if mode not in {"monotonic", "exact"}:
        raise ValueError(f'GID128_COLLISION_MODE must be "monotonic" or "exact", got {mode}')
    return mode


if __name__ == "__main__":
    main()
