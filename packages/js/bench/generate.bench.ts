import { Bench } from "tinybench";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cpus } from "node:os";
import cuid from "cuid";
import { createId as cuid2 } from "@paralleldrive/cuid2";
import ksuid from "ksuid";
import { nanoid } from "nanoid";
import { v4 as uuidv4, v7 as uuidv7 } from "uuid";
import { ulid } from "ulid";
import xid from "xid-js";
import { gid, parse, publicDecode, publicEncode } from "../src/index.js";

const bench = new Bench({ time: 500, warmupTime: 150 });
const id = gid();
const text = id.toString();
const key = new Uint8Array(32).fill(1);
const publicId = publicEncode(id, key);
let sink = 0;

function consume(value: unknown): void {
  if (typeof value === "string") {
    sink ^= value.length;
    return;
  }
  if (value instanceof Uint8Array) {
    sink ^= value[0] ?? 0;
    return;
  }
  sink ^= 1;
}

const generationTasks = [
  { name: "gid128/generate", category: "time-sortable", fn: () => {
    consume(gid());
  } },
  { name: "uuid/v7", category: "time-sortable", fn: () => {
    consume(uuidv7());
  } },
  { name: "ulid", category: "time-sortable", fn: () => {
    consume(ulid());
  } },
  { name: "ksuid", category: "time-sortable", fn: () => {
    consume(ksuid.randomSync().string);
  } },
  { name: "cuid", category: "roughly-sortable", fn: () => {
    consume(cuid());
  } },
  { name: "xid-js", category: "roughly-sortable", fn: () => {
    consume(xid.next());
  } },
  { name: "uuid/v4", category: "random-baseline", fn: () => {
    consume(uuidv4());
  } },
  { name: "nanoid", category: "random-baseline", fn: () => {
    consume(nanoid());
  } },
  { name: "cuid2", category: "public-random-baseline", fn: () => {
    consume(cuid2());
  } }
] as const;

for (const task of generationTasks) {
  bench.add(task.name, task.fn);
}

bench
  .add("gid128/parse", () => {
    parse(text);
  })
  .add("gid128/format", () => {
    id.toString();
  })
  .add("gid128/timestamp", () => {
    id.timestampMs();
  })
  .add("gid128/publicEncode", () => {
    publicEncode(id, key);
  })
  .add("gid128/publicDecode", () => {
    publicDecode(publicId, key);
  });

await bench.run();

const hzByName = new Map(
  bench.tasks.map((task) => [task.name, task.result?.throughput?.mean ?? 0] as const)
);

const rows = generationTasks
  .map((task) => {
    const hz = hzByName.get(task.name) ?? 0;
    const ratio = (hzByName.get("gid128/generate") ?? 0) / hz;
    return {
      name: task.name,
      category: task.category,
      "ops/sec": Math.round(hz),
      "GID speed": task.name === "gid128/generate" ? "1.000x" : `${ratio.toFixed(3)}x`,
      result: task.name === "gid128/generate" ? "GID" : ratio >= 1 ? "GID faster" : "other faster"
    };
  })
  .sort((a, b) => b["ops/sec"] - a["ops/sec"]);

console.log("\nGeneration benchmark: bigger ops/sec = faster");
console.table(rows);

const utilityRows = bench.tasks
  .filter((task) => task.name.startsWith("gid128/") && task.name !== "gid128/generate")
  .map((task) => ({
    name: task.name,
    "ops/sec": Math.round(task.result?.throughput?.mean ?? 0),
    "margin +/-": `${task.result?.throughput?.rme.toFixed(2) ?? "0.00"}%`,
    samples: task.result?.throughput?.samplesCount ?? 0
  }));

console.log("\nGID-128 utility benchmark");
console.table(utilityRows);

const gidHz = hzByName.get("gid128/generate") ?? 0;
const uuid4Hz = hzByName.get("uuid/v4") ?? 0;
const uuid7Hz = hzByName.get("uuid/v7") ?? 0;
const timeSortableCompetitors = generationTasks.filter(
  (task) => task.name !== "gid128/generate" && task.category.includes("sortable")
);
const fastestComparable = timeSortableCompetitors.reduce(
  (best, task) => {
    const hz = hzByName.get(task.name) ?? 0;
    return hz > best.hz ? { name: task.name, hz } : best;
  },
  { name: "", hz: 0 }
);
const fastestOverall = generationTasks.reduce(
  (best, task) => {
    const hz = hzByName.get(task.name) ?? 0;
    return hz > best.hz ? { name: task.name, hz } : best;
  },
  { name: "", hz: 0 }
);
const ratioToUuid7 = gidHz / uuid7Hz;
const ratioToUuid4 = gidHz / uuid4Hz;
const ratioToFastestComparable = gidHz / fastestComparable.hz;
const ratioToFastestOverall = gidHz / fastestOverall.hz;

console.log("\nSummary");
console.log(
  `Comparable time-sortable gate: ${
    gidHz > fastestComparable.hz ? "PASS" : "FAIL"
  } - GID is ${ratioToFastestComparable.toFixed(3)}x vs fastest comparable (${fastestComparable.name}).`
);
console.log(
  `Overall generation rank: ${
    fastestOverall.name === "gid128/generate" ? "GID fastest" : `${fastestOverall.name} fastest`
  } - GID is ${ratioToFastestOverall.toFixed(3)}x vs overall fastest.`
);
console.log(`UUIDv4 baseline: GID is ${ratioToUuid4.toFixed(3)}x vs UUIDv4.`);

const summary = {
  date: new Date().toISOString(),
  runtime: `node ${process.version}`,
  platform: `${process.platform} ${process.arch}`,
  cpu: cpus()[0]?.model ?? "unknown",
  gidOpsPerSec: Math.round(gidHz),
  uuid7OpsPerSec: Math.round(uuid7Hz),
  uuid4OpsPerSec: Math.round(uuid4Hz),
  relativeToUuid7: Number(ratioToUuid7.toFixed(3)),
  relativeToUuid4: Number(ratioToUuid4.toFixed(3)),
  fastestComparableName: fastestComparable.name,
  fastestComparableOpsPerSec: Math.round(fastestComparable.hz),
  relativeToFastestComparable: Number(ratioToFastestComparable.toFixed(3)),
  fastestOverallName: fastestOverall.name,
  fastestOverallOpsPerSec: Math.round(fastestOverall.hz),
  relativeToFastestOverall: Number(ratioToFastestOverall.toFixed(3)),
  generationRows: rows,
  utilityRows
};

const resultsDir = join(process.cwd(), "../../bench-results");
mkdirSync(resultsDir, { recursive: true });
const resultPath = join(resultsDir, "latest-js-node.json");
writeFileSync(resultPath, `${JSON.stringify(summary, null, 2)}\n`);

console.log(JSON.stringify(summary, null, 2));
console.log(`Benchmark JSON saved to ${resultPath}`);

if (fastestOverall.name !== "gid128/generate") {
  throw new Error(
    `Release blocker: gid128/generate is not fastest overall. Fastest: ${fastestOverall.name}`
  );
}

(globalThis as typeof globalThis & { __gid128BenchSink?: number }).__gid128BenchSink = sink;
