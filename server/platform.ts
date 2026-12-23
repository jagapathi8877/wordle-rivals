import { createRequire } from "node:module";
export { randomUUID, randomInt } from "node:crypto";
export const words = createRequire(import.meta.url)(
  "an-array-of-english-words",
) as string[];
