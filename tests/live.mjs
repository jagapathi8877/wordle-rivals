import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { once } from "node:events";
const folder = mkdtempSync(join(tmpdir(), "wr-test-"));
const db = join(folder, "test.db"),
  port = "15773",
  url = "http://127.0.0.1:" + port;
let server;
async function boot() {
  server = spawn(
    process.execPath,
    ["--import", "tsx", "server/index.ts", "--production"],
    {
      env: {
        ...process.env,
        PORT: port,
        HOST: "127.0.0.1",
        ROOM_DB: db,
        DATABASE_URL: "",
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await once(server.stdout, "data");
}
async function stop() {
  if (server?.exitCode === null && !server.killed) {
    server.kill();
    await once(server, "exit");
  }
}
const clients = [];
async function connect() {
  const socket = io(url, { reconnection: false, forceNew: true });
  clients.push(socket);
  socket.on("state", (r) => (socket.room = r));
  await once(socket, "connect");
  socket.act = (type, a = {}) =>
    socket
      .timeout(4000)
      .emitWithAck("action", { type, actionId: randomUUID(), ...a });
  return socket;
}
try {
  await boot();
  let a = await connect(),
    b = await connect();
  const host = await a.act("create", { name: "Host", pet: 1 });
  const guest = await b.act("join", { name: "Guest", pet: 2, code: host.code });
  assert.ok(guest.token);
  await b.act("ready", { yes: true });
  await a.act("start");
  const fixture = new DatabaseSync(db, { readOnly: true });
  const words = JSON.parse(
    fixture
      .prepare("SELECT state FROM wordle_rivals_rooms WHERE code=?")
      .get(host.code).state,
  ).room.grids.map((g) => g.answer);
  fixture.close();
  assert.equal(new Set(words).size, 4);
  assert.ok(a.room.grids.every((g) => g.answer === ""));
  await stop();
  await boot();
  a = await connect();
  b = await connect();
  assert.equal((await a.act("resume", host)).id, host.id);
  assert.equal((await b.act("resume", guest)).id, guest.id);
  await wait(3200);
  for (const [grid, word] of words.entries()) {
    const p = a.room.active === host.id ? a : b;
    const action = { turn: a.room.turn, grid, word, actionId: randomUUID() };
    const q = p === a ? b : a;
    assert.ok((await q.act("guess", action)).error);
    assert.deepEqual(await p.act("guess", action), {});
    assert.deepEqual(await p.act("guess", action), {});
    await wait(100);
    assert.equal(q.room.grids[grid].rows.length, 1);
    assert.equal(q.room.grids[grid].answer, word);
  }
  assert.equal(a.room.phase, "results");
  assert.deepEqual(
    a.room.players.map((p) => p.points),
    [280, 280],
  );
  console.log(
    "Passed: server restart, secret answers, seat recovery, turn validation, retry safety, 4 solves, 280–280 tie.",
  );
} finally {
  clients.forEach((c) => c.disconnect());
  await stop();
  rmSync(db, { force: true });
}
