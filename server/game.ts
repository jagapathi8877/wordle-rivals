import { randomUUID, randomInt, words } from "./platform.ts";
import {
  animals,
  openIndex,
  type Player,
  type Room,
  type Grid,
  type Row,
} from "../src/model.ts";
const pool =
  `ABOUT ABOVE ACORN ACTOR ACUTE ADAPT ADMIT ADOPT AFTER AGAIN AGENT AGREE ALARM ALBUM ALERT ALIEN ALIVE ALLOW ALONE ALONG AMBER ANGEL ANGER ANGLE APPLE APRIL ARENA ARGUE ARROW ASIDE AUDIO AVOID AWAKE AWARD BEACH BEARD BEAST BEGIN BELOW BENCH BERRY BIRTH BLACK BLADE BLAME BLEND BLIND BLOCK BLOOM BOARD BRAIN BRAVE BREAD BREAK BRICK BRING BROWN BRUSH BUILD CABLE CAMEL CANDY CARRY CATCH CHAIR CHASE CHEAP CHECK CHEST CHIEF CHILD CHOSE CIVIL CLAIM CLASS CLEAN CLEAR CLIMB CLOCK CLOSE CLOUD COACH COAST COLOR CORAL COUNT COURT COVER CRANE CRASH CREAM CRISP CROWD CROWN DANCE DAILY DREAM DRIVE EARLY EARTH EIGHT EMPTY ENJOY ENTER EQUAL EVENT EVERY EXTRA FAITH FALSE FAULT FIELD FINAL FIRST FLAME FLOOR FLOUR FOCUS FORCE FRAME FRESH FRONT FRUIT GHOST GIANT GLASS GRACE GRAPE GRASS GREEN GROUP GUARD GUESS HAPPY HEART HEAVY HORSE HOTEL HOUSE HUMAN HONEY IMAGE INDEX JUICE KNIFE KNOWN LARGE LAUGH LEARN LEMON LEVEL LIGHT LUCKY MAGIC MANGO MATCH METAL MONEY MONTH MOUSE MUSIC NIGHT NORTH OCEAN OLIVE ORDER OTHER PAINT PANEL PAPER PARTY PEACH PEARL PHONE PIANO PILOT PIZZA PLACE PLANT PLATE POINT POWER PRIDE PRINT PROUD QUEEN QUICK QUIET RADIO RAISE REACH RIGHT RIVER ROUND SCALE SCORE SHARE SHINE SHIRT SHORT SIGHT SMILE SOLAR SOUND SPACE SPEAK SPORT STAGE STAND START STONE STORY SUGAR SUNNY SWEET TABLE TEACH THANK THEIR THERE THING THINK TIGER TODAY TRAIN TRAIL TRUTH UNDER VALUE VIDEO VOICE WATER WHITE WORLD WRITE YOUNG ZEBRA`.split(
    " ",
  );
const dictionary = new Set<string>(
  words
    .filter((w) => w.length === 5)
    .map((w) => w.toUpperCase())
    .concat(pool),
);
export function nextAnswer(previous?: string) {
  const choices = pool.filter((w) => w !== previous);
  return choices[randomInt(choices.length)];
}
export function validateWord(word: unknown): asserts word is string {
  check(
    typeof word === "string" && /^[A-Z]{5}$/.test(word),
    "Enter five letters.",
  );
  check(dictionary.has(word), "Word not in dictionary.");
}
export function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
export function player(name: string, pet: number): Player {
  check(
    typeof name === "string" &&
      name.trim().length >= 1 &&
      name.trim().length <= 16,
    "Enter a name up to 16 characters.",
  );
  check(Number.isInteger(pet) && animals[pet], "Choose an animal.");
  return {
    name: name.trim(),
    id: randomUUID(),
    pet,
    ready: false,
    offline: 0,
    points: 0,
    solves: 0,
    greens: 0,
    penalty: 0,
    forfeit: false,
    selected: 0,
  };
}
export function create(code: string, p: Player): Room {
  return {
    code,
    players: [p],
    host: p.id,
    phase: "lobby",
    turn: 0,
    active: "",
    starter: "",
    deadline: 0,
    grids: [],
    vote: null,
    version: 0,
    match: 0,
  };
}
export function start(r: Room, now: number) {
  const choices = pool.filter((w) => !r.grids.some((g) => g.answer === w));
  r.grids = Array.from({ length: 4 }, () => ({
    answer: choices.splice(randomInt(choices.length), 1)[0],
    rows: [],
    state: "open",
    cooldown: 0,
  }));
  const first = r.starter
    ? (r.players.findIndex((p) => p.id === r.starter) + 1) % r.players.length
    : randomInt(r.players.length);
  r.starter = r.active = r.players[first].id;
  r.phase = "playing";
  r.vote = null;
  r.match++;
  r.turn++;
  r.deadline = now + 63000;
  for (const p of r.players)
    Object.assign(p, {
      ready: false,
      points: 0,
      solves: 0,
      greens: 0,
      penalty: 0,
      selected: 0,
    });
}
export function grade(word: string, answer: string) {
  const left = answer.split("");
  const marks: number[] = left.map((c, i) => {
    if (c === word[i]) {
      left[i] = "";
      return 2;
    }
    return 0;
  });
  for (let i = 0; i < 5; i++) {
    const j = left.indexOf(word[i]);
    if (!marks[i] && j >= 0) {
      marks[i] = 1;
      left[j] = "";
    }
  }
  return marks;
}
// A copy pays once for its existence and once for its location.
export function credit(rows: Row[]) {
  const counts = new Map<string, number>(),
    positions = new Map<string, Set<number>>();
  for (const { word, marks } of rows) {
    const seen = new Map<string, number>();
    marks.forEach((m, i) => {
      if (!m) return;
      const c = word[i];
      seen.set(c, (seen.get(c) ?? 0) + 1);
      if (m === 2) {
        if (!positions.has(c)) positions.set(c, new Set());
        positions.get(c)!.add(i);
      }
      counts.set(
        c,
        Math.max(counts.get(c) ?? 0, seen.get(c)!, positions.get(c)?.size ?? 0),
      );
    });
  }
  const greens = [...positions.values()].reduce((n, s) => n + s.size, 0);
  return {
    greens,
    points: 10 * ([...counts.values()].reduce((a, b) => a + b, 0) + greens),
  };
}
function finish(r: Room) {
  r.phase = "results";
  r.vote = null;
  r.deadline = 0;
  r.players.forEach((p) => (p.ready = false));
}
function next(r: Room, now: number) {
  if (!r.grids.some((g) => g.state === "open")) return finish(r);
  const ps = r.players.filter((p) => !p.forfeit);
  r.active = ps[(ps.findIndex((p) => p.id === r.active) + 1) % ps.length].id;
  r.deadline = now + 60000;
  r.turn++;
}
function move(r: Room, p: Player, i: number, word: string, now: number) {
  const g = r.grids[i];
  const before = credit(g.rows);
  const row: Row = {
    word,
    marks: word ? grade(word, g.answer) : [],
    by: p.id,
    delta: 0,
    turn: r.turn,
  };
  g.rows.push(row);
  p.selected = i;
  const after = credit(g.rows);
  row.delta = after.points - before.points;
  p.greens += after.greens - before.greens;
  if (!word) {
    row.delta = -10;
    p.penalty += 10;
  }
  if (word === g.answer) {
    g.state = "solved";
    p.solves++;
    row.delta += 40;
  } else if (g.rows.length === 6) g.state = "exhausted";
  if (g.state !== "open" && r.vote?.grid === i) r.vote = null;
  p.points += row.delta;
  next(r, now);
}
function reject(r: Room, now: number) {
  if (r.vote) r.grids[r.vote.grid].cooldown = now + 60000;
  r.vote = null;
}
export function leave(r: Room, p: Player, now: number) {
  r.vote = null;
  if (r.phase === "lobby") r.players = r.players.filter((x) => x.id !== p.id);
  else {
    p.forfeit = true;
    p.ready = false;
  }
  const remaining = r.players.filter((x) => !x.forfeit);
  if (r.host === p.id)
    r.host = (remaining.find((x) => !x.offline) ?? remaining[0])?.id ?? "";
  if (r.phase === "playing") {
    if (remaining.length <= 1) finish(r);
    else if (r.active === p.id) {
      p.forfeit = false;
      next(r, now);
      p.forfeit = true;
    }
  }
}
export function tick(r: Room, now: number) {
  if (r.vote && now >= r.vote.end) reject(r, now);
  for (const p of [...r.players])
    if (p.offline && !p.forfeit && now - p.offline >= 60000) leave(r, p, now);
  if (r.phase === "playing" && now >= r.deadline) {
    const p = r.players.find((x) => x.id === r.active)!;
    move(r, p, openIndex(r, p.selected), "", now);
  }
}
export type Command = {
  type: string;
  turn?: number;
  grid?: number;
  word?: string;
  yes?: boolean;
  voteEnd?: number;
};
export function act(r: Room, p: Player, a: Command, now: number) {
  check(!p.forfeit, "Seat closed.");
  if (a.type === "leave") return leave(r, p, now);
  if (r.phase === "lobby") {
    if (a.type === "ready" && p.id !== r.host) {
      p.ready = !!a.yes;
      return;
    }
    check(
      a.type === "start" &&
        p.id === r.host &&
        r.players.length >= 2 &&
        r.players.every((x) => !x.offline && (x.ready || x.id === r.host)),
      "Waiting for everyone to be ready.",
    );
    return start(r, now);
  }
  if (r.phase === "results") {
    check(
      a.type === "rematch" && !r.players.some((x) => x.forfeit),
      "Create a fresh room to play again.",
    );
    p.ready = !!a.yes;
    if (r.players.every((x) => x.ready && !x.offline)) start(r, now);
    return;
  }
  check(now >= r.deadline - 60000, "Wait for the countdown.");
  const i = a.grid!;
  check(
    Number.isInteger(i) && r.grids[i]?.state === "open",
    "Choose an open grid.",
  );
  const g = r.grids[i];
  if (a.type === "vote") {
    if (!r.vote) {
      check(
        !a.voteEnd && a.yes && now >= g.cooldown,
        "Vote unavailable. Try again later.",
      );
      r.vote = { grid: i, yes: [p.id], end: now + 20000 };
      return;
    }
    check(r.vote.grid === i && r.vote.end === a.voteEnd, "The vote changed.");
    if (!a.yes) return reject(r, now);
    if (!r.vote.yes.includes(p.id)) r.vote.yes.push(p.id);
    if (r.players.every((x) => x.forfeit || r.vote!.yes.includes(x.id))) {
      g.state = "given up";
      r.vote = null;
      if (r.grids.every((x) => x.state !== "open")) finish(r);
    }
    return;
  }
  check(
    a.turn === r.turn && p.id === r.active && now < r.deadline,
    "Wait for your turn.",
  );
  if (a.type === "select") {
    p.selected = i;
    return;
  }
  check(
    a.type === "guess" &&
      typeof a.word === "string" &&
      /^[A-Z]{5}$/.test(a.word),
    "Enter five letters.",
  );
  check(dictionary.has(a.word), "Word not in dictionary.");
  check(
    !g.rows.some((x) => x.word === a.word),
    "Already guessed on this grid.",
  );
  move(r, p, i, a.word, now);
}
export function visible(r: Room) {
  return {
    ...r,
    grids: r.grids.map((g) => ({
      ...g,
      answer: g.state === "open" ? "" : g.answer,
    })),
  };
}
