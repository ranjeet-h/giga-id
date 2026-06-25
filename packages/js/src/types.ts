export type Bytes16 = Uint8Array;
export type Key32 = Uint8Array;
export type AnyBytes = Uint8Array<ArrayBufferLike>;

export interface GeneratorHooks {
  nowMs?: () => number;
  randomBytes?: (length: number) => Uint8Array;
  randomIncrement?: () => number;
  waitNextMs?: (lastMs: number) => number;
}

export type RandomSource = (length: number) => Uint8Array;
