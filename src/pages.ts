import Peer, { type DataConnection } from "peerjs";
import { create, act, player, check, tick, visible } from "../server/game";
import { newSolo, soloAction, publicSolo } from "../server/solo";
import type { Room, SoloState } from "./model";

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

type Reply = (err: unknown, data?: any) => void;
type Action = {
  type: string;
  actionId: string;
  name: string;
  pet: number;
  code: string;
  token: string;
  index: number;
};
type Host = { room: Room; token: string; guestToken?: string; guest?: string };
let peer: Peer | undefined,
  link: DataConnection | undefined,
  host: Host | undefined;
let joining = false;
const listeners = new Map<string, (...args: any[]) => void>();
const fire = (name: string, ...args: any[]) => listeners.get(name)?.(...args);
const pending = new Map<string, Reply>();
const prefix = "wr-j8877-v1-";
function cleanup() {
  const old = peer;
  peer = undefined;
  link = undefined;
  host = undefined;
  joining = false;
  old?.destroy();
  for (const cb of pending.values()) cb(true);
  pending.clear();
}
function publish() {
  if (!host) return;
  const r = host.room;
  r.version++;
  sessionStorage.rivalsHost = JSON.stringify(host);
  const state = structuredClone(visible(r)),
    now = Date.now();
  fire("state", state, now);
  if (link?.open) link.send({ state, now });
}
function advance() {
  if (!host) return;
  const r = host.room,
    now = Date.now();
  if (
    (r.phase === "playing" && now >= r.deadline) ||
    (r.vote && now >= r.vote.end) ||
    r.players.some((p) => p.offline && !p.forfeit && now - p.offline >= 60000)
  ) {
    tick(r, now);
    publish();
  }
}
setInterval(advance, 250);
const reactions = new Map<string, number>();
function processAction(a: Action, remote: boolean) {
  const h = host!,
    r = h.room;
  advance();
  const now = Date.now();
  const id = remote ? h.guest : r.host;
  const p = r.players.find((x) => x.id === id && !x.forfeit);
  check(p, "Seat expired.");
  if (a.type === "react") {
    check(
      Number.isInteger(a.index) &&
        a.index >= 0 &&
        a.index <= 2 &&
        now - (reactions.get(p.id) ?? 0) >= 2000,
      "Wait a moment.",
    );
    reactions.set(p.id, now);
    fire("reaction", p.id, a.index);
    link?.send({ reaction: [p.id, a.index] });
  } else {
    act(r, p, a, now);
    publish();
  }
  if (a.type === "leave") {
    if (remote) {
      h.guestToken = undefined;
      h.guest = undefined;
      link = undefined;
      sessionStorage.rivalsHost = JSON.stringify(h);
    } else {
      delete sessionStorage.rivalsHost;
      host = undefined;
      const old = peer;
      peer = undefined;
      link = undefined;
      setTimeout(() => old?.destroy(), 500);
    }
  }
  return {};
}
function accept(c: DataConnection) {
  let last = 0,
    budget = 35;
  c.on("data", (raw) => {
    const a = raw as Action;
    if (!a || typeof a.actionId !== "string" || !host || !c.open) return;
    const now = Date.now();
    budget = Math.min(35, budget + (now - last) / 100) - 1;
    last = now;
    if (budget < 0) return;
    try {
      if (c === link) {
        const result = processAction(a, true);
        c.send({ reply: a.actionId, result });
        return;
      }
      advance();
      const h = host,
        r = h.room;
      let p = r.players.find((x) => x.id === h.guest && !x.forfeit);
      if (a.type === "resume") {
        check(p && h.guestToken && a.token === h.guestToken, "Seat expired.");
        p.offline = 0;
      } else {
        check(
          a.type === "join" && r.phase === "lobby" && r.players.length === 1,
          "Room full or match started.",
        );
        p = player(a.name, a.pet);
        check(r.players[0].pet !== p.pet, "Animal taken. Pick another.");
        check(
          r.players[0].name.toLowerCase() !== p.name.toLowerCase(),
          "Pick a different name.",
        );
        h.guestToken = crypto.randomUUID();
        h.guest = p.id;
        r.players.push(p);
      }
      const old = link;
      link = c;
      old?.close();
      c.send({
        reply: a.actionId,
        result: { code: r.code, id: p.id, token: h.guestToken },
      });
      publish();
    } catch (e) {
      c.send({ reply: a.actionId, result: { error: (e as Error).message } });
    }
  });
  const gone = () => {
    if (c !== link || !host) return;
    link = undefined;
    const p = host.room.players.find((x) => x.id === host?.guest);
    if (p) {
      p.offline = Date.now();
      publish();
    }
  };
  c.on("close", gone);
  c.on("error", gone);
}
function openRoom(a: Action, reply: Reply) {
  if (joining) return reply(null, { error: "Connecting…" });
  cleanup();
  joining = true;
  const saved: Host | undefined =
    a.type === "resume" && JSON.parse(sessionStorage.rivalsHost || "null");
  const restore =
    saved && saved.token === a.token && saved.room.code === a.code;
  const hosting = a.type === "create" || restore;
  const code =
    a.type === "create"
      ? Array.from(
          crypto.getRandomValues(new Uint8Array(6)),
          (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
        ).join("")
      : a.code;
  const current = (peer = hosting ? new Peer(prefix + code) : new Peer());
  const fail = (error = "Room unavailable. Check the code or connection.") => {
    if (current !== peer || !joining) return;
    pending.delete(a.actionId);
    cleanup();
    reply(null, { error });
  };
  setTimeout(() => fail(), 16000);
  current.on("error", (e) => {
    if (joining && peer === current) fail();
    else console.warn(e.type);
  });
  current.on("disconnected", () => {
    if (current === peer && !current.destroyed)
      setTimeout(() => {
        if (peer === current && current.disconnected) current.reconnect();
      }, 1500);
  });
  current.on("open", () => {
    if (current !== peer || !joining) return;
    if (hosting) {
      try {
        host = restore
          ? saved
          : {
              room: create(code, player(a.name, a.pet)),
              token: crypto.randomUUID(),
            };
        const guest = host.room.players.find((p) => p.id === host?.guest);
        if (guest) guest.offline ||= Date.now();
        current.on("connection", accept);
        joining = false;
        reply(null, { code, id: host.room.host, token: host.token });
        publish();
      } catch (e) {
        fail((e as Error).message);
      }
      return;
    }
    const c = (link = current.connect(prefix + code, {
      reliable: true,
      serialization: "json",
    }));
    c.on("open", () => {
      pending.set(a.actionId, reply);
      c.send(a);
    });
    c.on("data", (raw) => {
      if (link !== c) return;
      const msg = raw as any;
      if (msg.reply) {
        const cb = pending.get(msg.reply);
        pending.delete(msg.reply);
        joining = false;
        cb?.(null, msg.result);
        if (msg.reply === a.actionId && msg.result.error) cleanup();
      } else if (msg.state) fire("state", msg.state, msg.now);
      else if (msg.reaction) fire("reaction", ...msg.reaction);
    });
    const gone = () => {
      if (c !== link) return;
      if (joining) return fail();
      cleanup();
      if (sessionStorage.seat) {
        fire("disconnect");
        setTimeout(() => fire("connect"), 1000);
      }
    };
    c.on("close", gone);
    c.on("error", gone);
  });
}
export const transport = {
  connected: true,
  on: (name: string, fn: (...args: any[]) => void) => listeners.set(name, fn),
  connect: () => fire("connect"),
  disconnect: cleanup,
  removeAllListeners: () => listeners.clear(),
  timeout: () => transport,
  emit(_: string, a: Action, cb: Reply) {
    try {
      if (["create", "join", "resume"].includes(a.type)) return openRoom(a, cb);
      if (host) return cb(null, processAction(a, false));
      if (!link?.open) return cb(true);
      pending.set(a.actionId, (err, res) => {
        cb(err, res);
        if (a.type === "leave" && !res?.error) cleanup();
      });
      setTimeout(() => {
        const fn = pending.get(a.actionId);
        pending.delete(a.actionId);
        fn?.(true);
      }, 10000);
      link.send(a);
    } catch (e) {
      cb(null, { error: (e as Error).message });
    }
  },
};
