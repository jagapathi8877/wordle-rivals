import { mkdirSync, existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import type { Room, SoloState } from "../src/model.ts";
export type RecordData = {
  room: Room;
  tokens: Record<string, string>;
  saved: number;
  actions?: string[];
};
const url = process.env.DATABASE_URL;
const pg = url
  ? new Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 10000 })
  : null;
pg?.on("error", (err) =>
  console.error("Idle database connection lost", err.name),
);
const db = pg
  ? null
  : (mkdirSync(".data", { recursive: true }),
    new DatabaseSync(
      process.env.ROOM_DB ||
        (process.argv.includes("--lan") ? ".data/lan.db" : ".data/rivals.db"),
    ));
const schema =
  "CREATE TABLE IF NOT EXISTS wordle_rivals_rooms (code text primary key, state text not null)";
export async function load() {
  if (pg && !process.env.RENDER) {
    await pg.query("CREATE SCHEMA IF NOT EXISTS rivals_private");
    await pg.query(
      schema.replace(
        "wordle_rivals_rooms",
        "rivals_private.wordle_rivals_rooms",
      ),
    );
  } else if (db) db.exec(schema);
  const soloSchema = schema.replace(
    "wordle_rivals_rooms",
    "wordle_rivals_solo",
  );
  if (pg && !process.env.RENDER)
    await pg.query(
      soloSchema.replace(
        "wordle_rivals_solo",
        "rivals_private.wordle_rivals_solo",
      ),
    );
  else if (db) db.exec(soloSchema);
  const rows = pg
    ? (await pg.query("SELECT state FROM rivals_private.wordle_rivals_rooms"))
        .rows
    : db!.prepare("SELECT state FROM wordle_rivals_rooms").all();
  return rows.map((x) => JSON.parse(x.state as string) as RecordData);
}
export async function getSolo(code: string): Promise<SoloState | undefined> {
  const row = pg
    ? (
        await pg.query(
          "SELECT state FROM rivals_private.wordle_rivals_solo WHERE code=$1",
          [code],
        )
      ).rows[0]
    : db!
        .prepare("SELECT state FROM wordle_rivals_solo WHERE code=?")
        .get(code);
  return row && JSON.parse(row.state as string);
}
export async function saveSolo(code: string, state: SoloState) {
  const sql =
    "INSERT INTO wordle_rivals_solo(code,state) VALUES ($1,$2) ON CONFLICT(code) DO UPDATE SET state=excluded.state";
  const data = JSON.stringify(state);
  if (pg)
    await pg.query(
      sql.replace("wordle_rivals_solo", "rivals_private.wordle_rivals_solo"),
      [code, data],
    );
  else db!.prepare(sql.replace(/\$\d/g, "?")).run(code, data);
}
export async function save(code: string, data?: RecordData) {
  const args = data ? [code, JSON.stringify(data)] : [code];
  const sql = data
    ? "INSERT INTO wordle_rivals_rooms(code,state) VALUES ($1,$2) ON CONFLICT(code) DO UPDATE SET state=excluded.state"
    : "DELETE FROM wordle_rivals_rooms WHERE code=$1";
  if (pg)
    await pg.query(
      sql.replace("wordle_rivals_rooms", "rivals_private.wordle_rivals_rooms"),
      args,
    );
  else db!.prepare(sql.replace(/\$\d/g, "?")).run(...args);
}
