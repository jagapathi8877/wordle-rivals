import test from "node:test";
import assert from "node:assert/strict";
import {
  player,
  create,
  start,
  grade,
  act,
  tick,
  credit,
  visible,
  leave,
} from "../server/game.ts";
import { clues, leaders } from "../src/model.ts";
function game() {
  const r = create("ABC123", player("Jagapathi", 0));
  r.players.push(player("Durga", 4));
  start(r, 0);
  const [a, b] = r.players;
  r.active = a.id;
  r.grids.forEach(
    (g, i) => (g.answer = ["HOUSE", "PLANT", "TIGER", "APPLE"][i]),
  );
  function guess(grid: number, word: string) {
    act(
      r,
      r.players.find((p) => p.id === r.active)!,
      { type: "guess", grid, word, turn: r.turn },
      4000,
    );
  }
  return { r, a, b, guess };
}
test("answers stay private across four independent puzzles", () => {
  const { r, guess } = game();
  guess(0, "HORSE");
  guess(1, "HORSE");
  assert.equal(clues(r.grids[0]).join(""), "HO–SE");
  assert.notDeepEqual(r.grids[0].rows[0].marks, r.grids[1].rows[0].marks);
  assert.ok(visible(r).grids.every((g) => !g.answer));
  guess(0, "HOUSE");
  assert.equal(visible(r).grids[0].answer, "HOUSE");
  assert.equal(r.phase, "playing");
  assert.throws(() => guess(0, "PLANT"));
});
test("shared discovery points and solution credit", () => {
  const { r, a, b, guess } = game();
  guess(1, "CRANE");
  guess(1, "TRAIL");
  guess(1, "PLANT");
  assert.equal(a.points, 120);
  assert.equal(b.points, 20);
  assert.equal(a.solves, 1);
  assert.equal(r.active, b.id);
});
test("repeated letters cannot earn repeated points", () => {
  assert.deepEqual(grade("ALLEY", "APPLE"), [2, 1, 0, 1, 0]);
  const rows = ["ALLEY", "LEMON", "HELLO", "EAGER", "PAPER", "APPLE"].map(
    (word, turn) => ({
      word,
      marks: grade(word, "APPLE"),
      by: "a",
      delta: 0,
      turn,
    }),
  );
  assert.equal(credit(rows.slice(0, 1)).points, 40);
  assert.equal(credit(rows.slice(0, 2)).points, 40);
  assert.equal(credit(rows.slice(0, 3)).points, 50);
  assert.equal(credit(rows).points, 100);
});
test("wrong player, countdown, invalid, duplicate and stale turn are rejected", () => {
  const { r, a, b, guess } = game();
  const command = { type: "guess", word: "CRANE", turn: r.turn, grid: 0 };
  assert.throws(() => act(r, b, command, 4000));
  assert.throws(() => act(r, a, command, 500));
  assert.throws(() => guess(0, "XXXXX"));
  guess(0, "CRANE");
  assert.throws(() => guess(0, "CRANE"));
  guess(2, "PLANT");
  assert.throws(() => act(r, a, command, 4500));
  assert.equal(r.grids[0].rows.length, 1);
});
test("skip consumes selected row exactly once and deducts ten", () => {
  const { r, a, b } = game();
  act(r, a, { type: "select", turn: r.turn, grid: 2 }, 4000);
  tick(r, 63000);
  tick(r, 63001);
  assert.equal(a.points, -10);
  assert.equal(r.active, b.id);
  assert.equal(r.grids[2].rows.length, 1);
});
test("sixth guess can solve, six misses close just that grid", () => {
  for (const solve of [true, false]) {
    const { r, guess } = game();
    for (const w of [
      "STEAM",
      "LIGHT",
      "TRAIL",
      "GRAPE",
      "BLINK",
      solve ? "HOUSE" : "PLANT",
    ])
      guess(0, w);
    assert.equal(r.grids[0].state, solve ? "solved" : "exhausted");
    assert.equal(r.phase, "playing");
  }
});
test("vote needs everyone, can be rejected, expires, observes cooldown", () => {
  const { a, b, r } = game();
  const propose = { type: "vote", grid: 1, yes: true };
  act(r, a, propose, 4000);
  act(r, b, { ...propose, voteEnd: r.vote!.end, yes: false }, 4100);
  assert.equal(r.vote, null);
  assert.throws(() => act(r, a, propose, 5000));
  tick(r, 63000);
  act(r, a, propose, 66000);
  tick(r, 86000);
  assert.equal(r.vote, null);
  assert.equal(visible(r).grids[1].answer, "");
});
test("unanimous reveal only closes the targeted word, no solve bonus", () => {
  const { a, b, r } = game();
  for (let grid = 0; grid < 4; grid++) {
    act(r, a, { type: "vote", grid, yes: true }, 4000);
    assert.equal(visible(r).grids[grid].answer, "");
    act(r, b, { type: "vote", grid, yes: true, voteEnd: r.vote!.end }, 4200);
    assert.equal(r.grids[grid].state, "given up");
  }
  assert.equal(r.phase, "results");
  assert.equal(a.points + b.points, 0);
  assert.equal(leaders(r).length, 2);
});
test("rematch rotates starter and replaces four words", () => {
  const { a, b, r, guess } = game();
  const starter = r.starter,
    answers = r.grids.map((g) => g.answer);
  answers.forEach((w, i) => guess(i, w));
  assert.equal(r.phase, "results");
  assert.equal(a.points + b.points, 560);
  for (const p of [a, b]) act(r, p, { type: "rematch", yes: true }, 5000);
  assert.notEqual(r.starter, starter);
  assert.ok(r.grids.every((g) => !answers.includes(g.answer)));
  assert.equal(a.points + b.points, 0);
});
test("tie breaks by solves then green positions, forfeit overrides score", () => {
  const { r, a, b } = game();
  a.solves = 1;
  assert.equal(leaders(r)[0], a);
  b.solves = 1;
  b.greens = 4;
  assert.equal(leaders(r)[0], b);
  b.points = 500;
  leave(r, b, 6000);
  assert.equal(leaders(r)[0], a);
});
test("disconnected seats get 60s", () => {
  const { r, a } = game();
  a.offline = 5000;
  tick(r, 64000);
  assert.equal(r.phase, "playing");
  tick(r, 65000);
  assert.equal(r.phase, "results");
});
