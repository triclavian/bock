import { varint } from "../../src/server/protocol.js";

export const int = (k, n) => [...varint(k * 8), ...varint(n)];
export const dbl = (k, n) => {
  const b = Buffer.alloc(8);
  b.writeDoubleLE(n);
  return [...varint(k * 8 + 1), ...b];
};
