import json
import platform
import statistics
import time
import uuid
from collections.abc import Callable
from pathlib import Path
from typing import Any, Optional

from gid128 import gid, parse, public_decode, public_encode

MIN_SECONDS = 0.35
WARMUP_SECONDS = 0.08
SAMPLES = 7


def main() -> None:
    id = gid()
    text = id.text
    key = bytes([1]) * 32
    public_id = public_encode(id, key)

    generation_tasks = [
        task("gid128/generate", "time-sortable", lambda: gid()),
        task("uuid/v7", "time-sortable", uuid7),
        task("ulid-py", "time-sortable", optional_ulid()),
        task("ksuid", "time-sortable", optional_ksuid()),
        task("uuid/v4", "random-baseline", lambda: uuid.uuid4()),
        task("nanoid", "random-baseline", optional_nanoid()),
    ]
    generation_tasks = [item for item in generation_tasks if item["fn"] is not None]

    utility_tasks = [
        task("gid128/parse", "utility", lambda: parse(text)),
        task("gid128/format", "utility", lambda: id.text),
        task("gid128/timestamp", "utility", lambda: id.timestamp_ms),
        task("gid128/publicEncode", "utility", lambda: public_encode(id, key)),
        task("gid128/publicDecode", "utility", lambda: public_decode(public_id, key)),
    ]

    all_results = {item["name"]: run_bench(item["fn"]) for item in generation_tasks + utility_tasks}
    hz_by_name = {name: result["opsPerSec"] for name, result in all_results.items()}
    gid_hz = hz_by_name["gid128/generate"]

    rows = sorted(
        [
            {
                "name": item["name"],
                "category": item["category"],
                "ops/sec": round(hz_by_name[item["name"]]),
                "GID speed": "1.000x"
                if item["name"] == "gid128/generate"
                else f"{gid_hz / hz_by_name[item['name']]:.3f}x",
                "result": "GID"
                if item["name"] == "gid128/generate"
                else "GID faster"
                if gid_hz >= hz_by_name[item["name"]]
                else "other faster",
            }
            for item in generation_tasks
        ],
        key=lambda item: item["ops/sec"],
        reverse=True,
    )

    utility_rows = [
        {
            "name": item["name"],
            "ops/sec": round(hz_by_name[item["name"]]),
            "relativeStdDev": all_results[item["name"]]["relativeStdDev"],
            "samples": all_results[item["name"]]["samples"],
        }
        for item in utility_tasks
    ]

    fastest_comparable = max(
        (
            item
            for item in generation_tasks
            if item["name"] != "gid128/generate" and "sortable" in item["category"]
        ),
        key=lambda item: hz_by_name[item["name"]],
    )
    fastest_overall = max(generation_tasks, key=lambda item: hz_by_name[item["name"]])
    uuid4_hz = hz_by_name.get("uuid/v4", 0)
    uuid7_hz = hz_by_name.get("uuid/v7", 0)

    print("\nPython generation benchmark: bigger ops/sec = faster")
    print_table(rows)
    print("\nPython GID-128 utility benchmark")
    print_table(utility_rows)

    relative_to_fastest_comparable = gid_hz / hz_by_name[fastest_comparable["name"]]
    relative_to_fastest_overall = gid_hz / hz_by_name[fastest_overall["name"]]
    print("\nPython summary")
    print(
        "Comparable time-sortable gate: "
        f"{'PASS' if gid_hz > hz_by_name[fastest_comparable['name']] else 'FAIL'} - "
        f"GID is {relative_to_fastest_comparable:.3f}x vs fastest comparable "
        f"({fastest_comparable['name']})."
    )
    fastest_label = (
        "GID fastest"
        if fastest_overall["name"] == "gid128/generate"
        else f"{fastest_overall['name']} fastest"
    )
    print(
        f"Overall generation rank: {fastest_label} - "
        f"GID is {relative_to_fastest_overall:.3f}x vs overall fastest."
    )
    if uuid4_hz:
        print(f"UUIDv4 baseline: GID is {gid_hz / uuid4_hz:.3f}x vs UUIDv4.")

    summary = {
        "date": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "runtime": f"python {platform.python_version()}",
        "platform": f"{platform.system().lower()} {platform.machine()}",
        "cpu": platform.processor() or "unknown",
        "gidOpsPerSec": round(gid_hz),
        "uuid7OpsPerSec": round(uuid7_hz),
        "uuid4OpsPerSec": round(uuid4_hz),
        "relativeToUuid7": round(gid_hz / uuid7_hz, 3) if uuid7_hz else None,
        "relativeToUuid4": round(gid_hz / uuid4_hz, 3) if uuid4_hz else None,
        "fastestComparableName": fastest_comparable["name"],
        "fastestComparableOpsPerSec": round(hz_by_name[fastest_comparable["name"]]),
        "relativeToFastestComparable": round(relative_to_fastest_comparable, 3),
        "fastestOverallName": fastest_overall["name"],
        "fastestOverallOpsPerSec": round(hz_by_name[fastest_overall["name"]]),
        "relativeToFastestOverall": round(relative_to_fastest_overall, 3),
        "generationRows": rows,
        "utilityRows": utility_rows,
    }

    results_dir = Path.cwd().parents[1] / "bench-results"
    results_dir.mkdir(parents=True, exist_ok=True)
    result_path = results_dir / "latest-python.json"
    result_path.write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2))
    print(f"Benchmark JSON saved to {result_path}")

    if fastest_overall["name"] != "gid128/generate":
        raise SystemExit(
            f"Release blocker: gid128/generate is not fastest overall. "
            f"Fastest: {fastest_overall['name']}"
        )


def task(name: str, category: str, fn: Optional[Callable[[], Any]]) -> dict[str, Any]:
    return {"name": name, "category": category, "fn": fn}


def run_bench(fn: Callable[[], Any]) -> dict[str, Any]:
    run_for(fn, WARMUP_SECONDS)
    samples = [run_for(fn, MIN_SECONDS) for _ in range(SAMPLES)]
    mean = statistics.mean(samples)
    stdev = statistics.stdev(samples) if len(samples) > 1 else 0.0
    return {
        "opsPerSec": mean,
        "relativeStdDev": round((stdev / mean) * 100, 2) if mean else 0.0,
        "samples": len(samples),
    }


def run_for(fn: Callable[[], Any], seconds: float) -> float:
    count = 0
    start = time.perf_counter()
    end = start + seconds
    while time.perf_counter() < end:
        fn()
        count += 1
    elapsed = time.perf_counter() - start
    return count / elapsed


def uuid7() -> uuid.UUID:
    if hasattr(uuid, "uuid7"):
        return uuid.uuid7()
    from uuid6 import uuid7 as uuid6_uuid7

    return uuid6_uuid7()


def optional_ulid() -> Optional[Callable[[], Any]]:
    try:
        import ulid
    except ImportError:
        return None
    return lambda: ulid.new()


def optional_ksuid() -> Optional[Callable[[], Any]]:
    try:
        import ksuid
    except ImportError:
        return None
    return lambda: ksuid.ksuid()


def optional_nanoid() -> Optional[Callable[[], Any]]:
    try:
        from nanoid import generate
    except ImportError:
        return None
    return generate


def print_table(rows: list[dict[str, Any]]) -> None:
    if not rows:
        return
    columns = list(rows[0].keys())
    widths = {
        column: max(len(column), *(len(str(row.get(column, ""))) for row in rows))
        for column in columns
    }
    header = " | ".join(column.ljust(widths[column]) for column in columns)
    print(header)
    print("-+-".join("-" * widths[column] for column in columns))
    for row in rows:
        print(" | ".join(str(row.get(column, "")).ljust(widths[column]) for column in columns))


if __name__ == "__main__":
    main()
