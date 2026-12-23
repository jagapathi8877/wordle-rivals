export const animals = [
  "Fox",
  "Bunny",
  "Otter",
  "Koala",
  "Penguin",
  "Corgi",
  "Red panda",
  "Capybara",
  "Panda",
  "Raccoon",
  "Seal",
  "Tiger",
];
export type Player = {
  id: string;
  name: string;
  pet: number;
  ready: boolean;
  offline: number;
  points: number;
  solves: number;
  greens: number;
  penalty: number;
  forfeit: boolean;
  selected: number;
};
export type Row = {
  word: string;
  marks: number[];
  by: string;
  delta: number;
  turn: number;
};
export type Grid = {
  answer: string;
  rows: Row[];
  state: "open" | "solved" | "exhausted" | "given up";
  cooldown: number;
};
export type SoloState = {
  grid: Grid;
  started: number;
  ended: number;
  version: number;
  stats: { played: number; wins: number; streak: number; best: number };
};
export type Room = {
  code: string;
  players: Player[];
  host: string;
  phase: "lobby" | "playing" | "results";
  turn: number;
  active: string;
  starter: string;
  deadline: number;
  grids: Grid[];
  vote: null | { grid: number; yes: string[]; end: number };
  version: number;
  match: number;
};
export function clues(g: Grid) {
  return Array.from(
    { length: 5 },
    (_, i) => g.rows.find((r) => r.marks[i] === 2)?.word[i] ?? "–",
  );
}
export function rank(a: Player, b: Player) {
  return (
    Number(a.forfeit) - Number(b.forfeit) ||
    b.points - a.points ||
    b.solves - a.solves ||
    b.greens - a.greens
  );
}
export function leaders(r: Room) {
  const ps = [...r.players].sort(rank);
  return ps.filter((p) => !p.forfeit && !rank(ps[0], p));
}
export function openIndex(r: Room, i: number) {
  return r.grids[i]?.state === "open"
    ? i
    : r.grids.findIndex((g) => g.state === "open");
}
