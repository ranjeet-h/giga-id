import { Gid128 } from "./gid128.js";
import { Gid128Error } from "./errors.js";

export interface NativeNodeBinding {
  gid(): string;
  gidBytes(): Uint8Array;
  gidBytesBatch(count: number): Uint8Array[];
  parse(text: string): Uint8Array;
  fromBytes(bytes: Uint8Array): string;
  fromHex(hex: string): string;
  timestampMs(text: string): number;
  validate(text: string): boolean;
  publicEncode(text: string, key: Uint8Array): string;
  publicDecode(text: string, key: Uint8Array): string;
}

let binding: NativeNodeBinding | undefined;
const GID_BATCH_SIZE = 4096;
let gidByteBatch: Uint8Array[] = [];
let gidByteBatchIndex = 0;

export function nativeNodeBinding(): NativeNodeBinding {
  if (binding !== undefined) return binding;

  const processLike = globalThis as typeof globalThis & {
    process?: { getBuiltinModule?(name: string): { createRequire(url: string): (id: string) => unknown } };
  };
  const createRequire = processLike.process?.getBuiltinModule?.("module")?.createRequire;
  if (createRequire === undefined) {
    throw new Error("GID-128 Rust native backend is required. Browser WASM binding is not built yet.");
  }

  try {
    const require = createRequire(import.meta.url);
    binding = require("../native/gid128-node.node") as NativeNodeBinding;
    return binding;
  } catch (error) {
    throw new Error(
      `GID-128 Rust native backend is required. Run npm run native:build before using @gid128/core. ${String(error)}`
    );
  }
}

export function nativeGid(): Gid128 {
  if (gidByteBatchIndex >= gidByteBatch.length) {
    gidByteBatch = nativeCall((native) => native.gidBytesBatch(GID_BATCH_SIZE));
    gidByteBatchIndex = 0;
  }
  const bytes = gidByteBatch[gidByteBatchIndex];
  gidByteBatchIndex += 1;
  if (bytes === undefined) {
    throw new Gid128Error("GID-128 native batch refill failed");
  }
  return new Gid128(bytes, true);
}

export function nativeCall<T>(fn: (binding: NativeNodeBinding) => T): T {
  try {
    return fn(nativeNodeBinding());
  } catch (error) {
    if (error instanceof Gid128Error) throw error;
    if (error instanceof Error) {
      throw new Gid128Error(error.message);
    }
    throw new Gid128Error(String(error));
  }
}
