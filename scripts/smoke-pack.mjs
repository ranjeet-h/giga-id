import { mkdtempSync, cpSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const packDir = join(root, "dist-pack");
const tarball = readdirSync(packDir).find((name) => name.startsWith("gid128-core-") && name.endsWith(".tgz"));

if (tarball === undefined) {
  throw new Error("No @gid128/core tarball found. Run npm run pack:check first.");
}

const temp = mkdtempSync(join(tmpdir(), "gid128-pack-smoke-"));

try {
  writeFileSync(join(temp, "package.json"), "{\"type\":\"module\",\"dependencies\":{}}\n");
  cpSync(join(packDir, tarball), join(temp, tarball));
  execFileSync("npm", ["install", `./${tarball}`], { cwd: temp, stdio: "inherit" });
  writeFileSync(
    join(temp, "smoke.mjs"),
    [
      "import { gid, parse, publicEncode, publicDecode, withPrefix } from '@gid128/core';",
      "const id = gid();",
      "const text = id.toString();",
      "if (text.length !== 22) throw new Error('bad length');",
      "if (!parse(text).equals(id)) throw new Error('parse mismatch');",
      "const key = new Uint8Array(32).fill(1);",
      "const token = publicEncode(id, key);",
      "if (!publicDecode(token, key).equals(id)) throw new Error('public mismatch');",
      "if (!withPrefix('order', id).endsWith(text)) throw new Error('prefix mismatch');",
      "console.log('package smoke ok');"
    ].join("\n")
  );
  execFileSync("node", ["smoke.mjs"], { cwd: temp, stdio: "inherit" });
} finally {
  rmSync(temp, { recursive: true, force: true });
}
