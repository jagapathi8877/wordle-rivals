import type { SoloState } from "../src/model.ts";
import { check, grade, nextAnswer, validateWord } from "./game.ts";
export function newSolo(now: number, previous?: SoloState): SoloState {
  return {
    grid: {
      answer: nextAnswer(previous?.grid.answer),
      rows: [],
      state: "open",
      cooldown: 0,
    },
    started: now,
    ended: 0,
    version: (previous?.version ?? 0) + 1,
    stats: previous?.stats ?? { played: 0, wins: 0, streak: 0, best: 0 },
  };
}
export function publicSolo(state: SoloState) {
  return {
    ...state,
    grid: { ...state.grid, answer: state.ended ? state.grid.answer : "" },
  };
}
export function soloAction(
  state: SoloState,
  type: string,
  word: unknown,
  now: number,
) {
  const { grid, stats } = state;
  if (type === "again") {
    check(grid.state !== "open", "Finish the current word first.");
    Object.assign(state, newSolo(now, state));
    return;
  }
  check(grid.state === "open", "This puzzle is over.");
  if (type === "giveup") grid.state = "given up";
  else {
    check(type === "guess", "Unknown action.");
    validateWord(word);
    check(!grid.rows.some((row) => row.word === word), "Already guessed.");
    grid.rows.push({
      word,
      marks: grade(word, grid.answer),
      by: "solo",
      delta: 0,
      turn: grid.rows.length + 1,
    });
    if (word === grid.answer) grid.state = "solved";
    else if (grid.rows.length === 6) grid.state = "exhausted";
  }
  state.version++;
  if (grid.state === "open") return;
  state.ended = now;
  stats.played++;
  if (grid.state === "solved") {
    stats.wins++;
    stats.streak++;
    stats.best = Math.max(stats.best, stats.streak);
  } else stats.streak = 0;
}
