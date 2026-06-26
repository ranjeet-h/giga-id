import { performance } from "node:perf_hooks";
import { gid, backendInfo } from "../packages/js/dist/index.js";

const count = readCount();
const mode = readMode();
const progressEvery = count / 10n > 0n ? count / 10n : 1n;
const seen = mode === "exact" ? new Set() : undefined;
const started = performance.now();
let previous;
const estimatedIdsPerSecond = mode === "exact" ? 100_000 : 250_000;
const estimatedSeconds = Number(count > 10_000_000_000_000n ? 10_000_000_000_000n : count) / estimatedIdsPerSecond;
const isEstimateCapped = count > 10_000_000_000_000n;

console.log(
  JSON.stringify({
    runtime: "node",
    backend: backendInfo(),
    mode,
    count: count.toString(),
    estimatedSeconds: isEstimateCapped ? `>${Math.round(estimatedSeconds)}` : Math.round(estimatedSeconds)
  })
);

if (estimatedSeconds > 24 * 60 * 60 && process.env.GID128_COLLISION_FORCE !== "1") {
  throw new Error(
    `Requested count is estimated to take more than 24 hours. ` +
      `Use a proof/invariant test for assurance, or set GID128_COLLISION_FORCE=1 to run anyway.`
  );
}

for (let index = 0n; index < count; index += 1n) {
  const text = gid().toString();
  if (mode === "exact") {
    if (seen.has(text)) {
      throw new Error(`Duplicate GID-128 value at index ${index}: ${text}`);
    }
    seen.add(text);
  } else if (previous !== undefined && text <= previous) {
    throw new Error(
      `Non-monotonic or duplicate GID-128 value at index ${index}: previous=${previous} current=${text}`
    );
  }
  previous = text;

  const completed = index + 1n;
  if (completed % progressEvery === 0n || completed === count) {
    console.log(`js ${mode} collision check: ${completed.toString()}/${count.toString()}`);
  }
}

const elapsedSeconds = (performance.now() - started) / 1000;
console.log(
  JSON.stringify({
    ok: true,
    runtime: "node",
    mode,
    checked: count.toString(),
    unique: seen?.size ?? count.toString(),
    seconds: Number(elapsedSeconds.toFixed(3)),
    idsPerSecond: Math.round(Number(count <= BigInt(Number.MAX_SAFE_INTEGER) ? count : 0n) / elapsedSeconds) || null
  })
);

function readCount() {
  const raw = process.env.GID128_COLLISION_COUNT ?? "1000000";
  if (!/^[1-9][0-9]*$/.test(raw)) {
    throw new Error(`GID128_COLLISION_COUNT must be a positive integer, got ${raw}`);
  }
  const value = BigInt(raw);
  if (readMode() === "exact" && value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error(
      `GID128_COLLISION_MODE=exact requires count <= ${Number.MAX_SAFE_INTEGER}; use monotonic for huge runs`
    );
  }
  return value;
}

function readMode() {
  const mode = process.env.GID128_COLLISION_MODE ?? "monotonic";
  if (mode !== "monotonic" && mode !== "exact") {
    throw new Error(`GID128_COLLISION_MODE must be "monotonic" or "exact", got ${mode}`);
  }
  return mode;
}
