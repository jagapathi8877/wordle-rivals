import { newSolo, soloAction, publicSolo } from "../server/solo";
import type { SoloState } from "./model";

export function solo(type: string, version: number | undefined, word: string) {
  const now = Date.now();
  const state: SoloState =
    JSON.parse(localStorage.rivalsSolo || "null") ?? newSolo(now);
  try {
    if (type !== "resume" && version === state.version)
      soloAction(state, type, word, now);
  } catch (e) {
    return { error: (e as Error).message };
  }
  localStorage.rivalsSolo = JSON.stringify(state);
  return { state: publicSolo(state), now };
}
