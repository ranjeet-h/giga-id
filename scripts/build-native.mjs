import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { extname, join } from "node:path";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;

execFileSync("cargo", ["build", "--release", "-p", "gid128-node", "-p", "gid128-python"], {
  cwd: root,
  stdio: "inherit"
});

const releaseDir = join(root, "target", "release");
const jsNativeDir = join(root, "packages", "js", "native");
mkdirSync(jsNativeDir, { recursive: true });

const nodeLib = findFirst(releaseDir, [
  "libgid128_node.dylib",
  "libgid128_node.so",
  "gid128_node.dll"
]);
copyFileSync(join(releaseDir, nodeLib), join(jsNativeDir, "gid128-node.node"));

const pythonLib = findFirst(releaseDir, [
  "libgid128_python.dylib",
  "libgid128_python.so",
  "gid128_python.dll"
]);
const pythonPackageDir = join(root, "packages", "python", "src", "gid128");
const pythonExt = pythonExtensionSuffix();
rmSync(join(pythonPackageDir, "_native.so"), { force: true });
copyFileSync(join(releaseDir, pythonLib), join(pythonPackageDir, `_native${pythonExt}`));

function findFirst(dir, names) {
  const files = new Set(readdirSync(dir));
  const found = names.find((name) => files.has(name));
  if (found === undefined) throw new Error(`Could not find any of: ${names.join(", ")}`);
  return found;
}

function pythonExtensionSuffix() {
  const candidates = [["uv", "run", "python"], ["python3"], ["python"]];
  for (const [command, ...args] of candidates) {
    try {
      const output = execFileSync(
        command,
        [...args, "-c", "import sysconfig; print(sysconfig.get_config_var('EXT_SUFFIX') or '.so')"],
        { cwd: join(root, "packages", "python"), encoding: "utf8" }
      ).trim();
      if (output.length > 0) return output;
    } catch {
      // Try the next interpreter candidate.
    }
  }
  return process.platform === "win32" ? extname(pythonLib) : ".so";
}
