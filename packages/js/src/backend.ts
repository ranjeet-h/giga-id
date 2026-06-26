import { nativeNodeBinding } from "./native-node.js";

export type Gid128BackendKind = "native" | "wasm";

export interface Gid128BackendInfo {
  readonly kind: Gid128BackendKind;
  readonly name: string;
  readonly fallback: boolean;
}

export const backend: Gid128BackendInfo = {
  kind: "native",
  name: "rust-napi",
  fallback: false
};

export function backendInfo(): Gid128BackendInfo {
  nativeNodeBinding();
  return backend;
}
