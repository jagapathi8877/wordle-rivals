import express from "express";
import { createServer } from "node:http";
import { randomBytes, randomInt } from "node:crypto";
import { resolve } from "node:path";
import { networkInterfaces } from "node:os";

import { Server, type Socket } from "socket.io";
import { act, create, player, tick, visible, check } from "./game.ts";
import { load, save, getSolo, saveSolo, type RecordData } from "./storage.ts";
import { newSolo, soloAction, publicSolo } from "./solo.ts";
import type { Room } from "../src/model.ts";
const app = express(),
  http = createServer(app);
const site = process.env.FRONTEND_ORIGIN;
if (process.env.RENDER && (!site || !process.env.DATABASE_URL))
  throw new Error("Render requires FRONTEND_ORIGIN and DATABASE_URL.");
const io = new Server(http, {
  cors: site ? { origin: site, methods: ["GET", "POST"] } : undefined,
  maxHttpBufferSize: 4096,
  allowRequest: (req, cb) => {
    const origin = req.headers.origin;
    cb(
      null,
      !origin ||
        origin === site ||
        origin === "http://" + req.headers.host ||
        origin === "https://" + req.headers.host,
    );
  },
});
const rooms = new Map<string, RecordData>();
for (const x of await load()) {
  for (const p of x.room.players) p.offline ||= Date.now();
  rooms.set(x.room.code, x);
}
const prod = process.argv.includes("--production");
app.get("/health", (_req, res) => res.json({ ok: true }));
app.post("/api/solo", express.json({ limit: "1kb" }), (req, res) => {
  const { token, type, word, version } = req.body ?? {};
  res.set("Cache-Control", "no-store");
  if (typeof token !== "string" || !/^[a-f0-9]{48}$/.test(token))
    return res.status(400).json({ error: "Invalid solo session." });
  serial("solo:" + token, async () => {
    try {
      const existing = await getSolo(token);
      const now = Date.now();
      const state = existing ?? newSolo(now);
      if (!existing || type !== "resume") {
        if (existing && version === state.version) {
          try {
            soloAction(state, type, word, now);
          } catch (e) {
            res.json({ error: (e as Error).message });
            return;
          }
        }
        await saveSolo(token, state);
      }
      res.json({ state: publicSolo(state), now });
    } catch {
      res
        .status(503)
        .json({ error: "Could not load the puzzle. Please retry." });
    }
  });
});
if (process.env.RENDER) {
  app.get("/", (_req, res) =>
    res.redirect("https://jagapathi8877.github.io/wordle-rivals/"),
  );
} else if (prod) {
  app.use(express.static(resolve("dist")));
  app.get("/room/:code", (_, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const { createServer: createVite } = await import("vite");
  app.use(
    (
      await createVite({
        server: { middlewareMode: true, hmr: { server: http } },
        appType: "spa",
      })
    ).middlewares,
  );
}
const lan = process.argv.includes("--lan");
const port = Number(process.env.PORT || (lan ? 5174 : 5173));
http.listen(
  port,
  lan || process.env.RENDER ? "0.0.0.0" : process.env.HOST || "127.0.0.1",
  () => {
    console.log("WORDLE RIVALS http://127.0.0.1:" + port);
    if (lan)
      for (const entry of Object.values(networkInterfaces()).flat())
        if (
          entry &&
          entry.family === "IPv4" &&
          !entry.internal &&
          !entry.address.startsWith("169.254.")
        )
          console.log(
            "Open on your network: http://" + entry.address + ":" + port,
          );
  },
);
function issueCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c;
  do {
    c = Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join(
      "",
    );
  } while (rooms.has(c));
  return c;
}
const pending = new Map<string, Promise<void>>();
function serial(key: string, fn: () => Promise<void>) {
  const job = (pending.get(key) ?? Promise.resolve())
    .then(fn)
    .catch((err) => console.error(err.message))
    .finally(() => {
      if (pending.get(key) === job) pending.delete(key);
    });
  pending.set(key, job);
}
async function commit(x: RecordData) {
  const r = x.room;
  r.version++;
  x.saved = Date.now();
  if (!r.players.some((p) => !p.forfeit)) {
    await save(r.code);
    rooms.delete(r.code);
    return;
  }
  await save(r.code, x);
  rooms.set(r.code, x);
  io.to(r.code).emit("state", visible(r), Date.now());
}
function due(r: Room, now: number) {
  return (
    (r.phase === "playing" && r.deadline <= now) ||
    (r.vote && r.vote.end <= now) ||
    r.players.some((p) => !p.forfeit && p.offline && p.offline + 60000 <= now)
  );
}
setInterval(() => {
  for (const [key, x] of rooms)
    if (!pending.has(key) && due(x.room, Date.now()))
      serial(key, async () => {
        const data = structuredClone(rooms.get(key)!);
        tick(data.room, Date.now());
        await commit(data);
      });
}, 200).unref();
function attached(s: Socket) {
  return s.data.code as string | undefined;
}
io.on("connection", (s) => {
  let budget = 40,
    last = Date.now(),
    reactAt = 0;
  s.on("action", (a, reply) => {
    if (typeof reply !== "function" || !a || typeof a !== "object") return;
    budget = Math.min(40, budget + (Date.now() - last) / 100);
    last = Date.now();
    if (--budget < 0) return reply({ error: "Slow down for a moment." });
    const code =
      attached(s) ??
      (a.type === "create" ? issueCode() : String(a.code ?? "").toUpperCase());
    serial(code, async () => {
      try {
        check(s.connected, "Disconnected.");
        const now = Date.now();
        if (!attached(s)) {
          check(
            ["create", "join", "resume"].includes(a.type),
            "Join a room first.",
          );
          let x: RecordData, id: string;
          if (a.type === "create") {
            check(!rooms.has(code) && rooms.size < 500, "Please try again.");
            const p = player(a.name, a.pet);
            id = p.id;
            x = { room: create(code, p), tokens: {}, saved: now };
          } else {
            const found = rooms.get(code);
            check(found, "Room not found or expired.");
            x = structuredClone(found);
            if (a.type === "resume") {
              const p = x.room.players.find(
                (v) =>
                  !v.forfeit &&
                  (!v.offline || now - v.offline < 60000) &&
                  x.tokens[v.id] === a.token &&
                  a.token,
              );
              check(p, "Seat expired.");
              p.offline = 0;
              id = p.id;
            } else {
              check(x.room.phase === "lobby", "Match already started.");
              check(x.room.players.length < 2, "Room full.");
              const p = player(a.name, a.pet);
              id = p.id;
              check(
                !x.room.players.some(
                  (q) => q.name.toLowerCase() === p.name.toLowerCase(),
                ),
                "Pick a different name.",
              );
              check(
                !x.room.players.some((q) => q.pet === p.pet),
                "Animal taken. Pick another.",
              );
              x.room.players.push(p);
            }
          }
          x.tokens[id] ||= randomBytes(32).toString("hex");
          s.data = { code, id };
          await s.join(code);
          await commit(x);
          return reply({ code, id, token: x.tokens[id] });
        }
        check(code === s.data.code, "Already in a room.");
        const data = structuredClone(rooms.get(code));
        check(data, "Room closed.");
        const r = data.room;
        if (due(r, now)) {
          tick(r, now);
          await commit(data);
          return reply({ error: "Room updated. Try again." });
        }
        const p = r.players.find((v) => v.id === s.data.id && !v.forfeit);
        check(p, "Seat expired.");
        check(
          typeof a.actionId === "string" && a.actionId.length <= 80,
          "Invalid action.",
        );
        const uid = p.id + ":" + a.actionId;
        if (data.actions?.includes(uid)) return reply({});
        data.actions = [...(data.actions ?? []).slice(-127), uid];
        if (a.type === "react") {
          check(
            Number.isInteger(a.index) &&
              a.index >= 0 &&
              a.index <= 2 &&
              now - reactAt >= 2000,
            "Wait a moment.",
          );
          reactAt = now;
          io.to(code).emit("reaction", p.id, a.index);
          return reply({});
        }
        act(r, p, a, now);
        if (a.type === "leave") delete data.tokens[p.id];
        await commit(data);
        if (a.type === "leave") {
          await s.leave(code);
          s.data = {};
        }
        reply({});
      } catch (e) {
        reply({
          error:
            e instanceof Error && !("code" in e)
              ? e.message
              : "Could not save the room.",
        });
      }
    });
  });
  s.on("disconnect", () => {
    const key = attached(s),
      id = s.data.id;
    if (!key) return;
    serial(key, async () => {
      if ([...io.sockets.sockets.values()].some((t) => t.data.id === id))
        return;
      const x = structuredClone(rooms.get(key));
      const p = x?.room.players.find((v) => v.id === id);
      if (x && p && !p.forfeit) {
        p.offline = Date.now();
        await commit(x);
      }
    });
  });
});
