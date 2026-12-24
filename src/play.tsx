import { useEffect, useRef, useState } from "react";
import { Check, Flag } from "lucide-react";
import { clues, openIndex, type Room, type Player } from "./model";
import { Pet, Btn, Modal, reactions, tone, type Prefs, type Send } from "./app";

import { Rows, Keyboard } from "./tiles";
type Props = {
  r: Room;
  me: Player;
  send: Send;
  offset: number;
  reaction: { id: string; index: number; stamp: number };
  prefs: Prefs;
  notice: (s: string) => void;
  blocked: boolean;
};
export function Play({
  r,
  me,
  send,
  offset,
  reaction,
  prefs,
  notice,
  blocked,
}: Props) {
  const [clock, setTime] = useState(Date.now),
    [choice, select] = useState(me.selected),
    [drafts, draft] = useState(["", "", "", ""]),
    [confirm, ask] = useState<number | null>(null);
  const [peek, inspect] = useState<number | null>(null);
  const active = r.active === me.id;
  const now = clock + offset;
  const remaining = Math.max(0, Math.ceil((r.deadline - now) / 1000));
  const countdown = remaining > 60;
  const selected = openIndex(r, choice);
  const grid = r.grids[selected],
    word = drafts[selected];
  const vote = r.vote;
  const previous = useRef(r.turn);
  useEffect(() => {
    const t = setInterval(() => setTime(Date.now()), 200);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (active && prefs.alerts && prefs.sound) tone(670);
    if (previous.current !== r.turn) {
      previous.current = r.turn;
      const last = r.grids
        .flatMap((g, i) => g.rows.map((row) => ({ ...row, i })))
        .find((row) => row.turn === r.turn - 1);
      if (last) {
        const p = r.players.find((v) => v.id === last.by)!;
        if (p.id === me.id)
          draft((ds) => ds.map((d, i) => (last.i === i ? "" : d)));
        notice(
          p.name +
            " · Grid " +
            (last.i + 1) +
            " · " +
            (last.word || "Time up") +
            " " +
            (last.delta > 0 ? "+" : "") +
            last.delta +
            " pts",
        );
      }
    }
  }, [r.turn]);
  useEffect(() => {
    if (active && !countdown)
      send({ type: "select", grid: selected, turn: r.turn });
  }, [selected, active, countdown, r.turn]);
  function type(key: string) {
    if (blocked || confirm !== null || peek !== null || countdown) return;
    if (key === "Enter" || key === "↵") {
      if (!active) return notice("Your draft is private until your turn.");
      if (word.length !== 5) return notice("Enter five letters.");
      send({ type: "guess", grid: selected, word, turn: r.turn });
    } else {
      const text =
        key === "Backspace" || key === "⌫"
          ? word.slice(0, -1)
          : (word + key.toUpperCase()).slice(0, 5);
      draft((ds) => ds.map((d, i) => (i === selected ? text : d)));
    }
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        blocked ||
        confirm !== null ||
        peek !== null ||
        document.querySelector("[role=dialog]")
      )
        return;
      if (
        e.key === "Enter" &&
        word.length !== 5 &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(":focus-visible") &&
        !e.target.closest(".keyboard,.boards")
      )
        return;
      if (/^[a-zA-Z]$/.test(e.key) || ["Enter", "Backspace"].includes(e.key)) {
        e.preventDefault();
        if (e.target instanceof HTMLButtonElement) e.target.blur();
        type(e.key);
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  const current = r.players.find((p) => p.id === r.active)!;
  const Reaction = reactions[reaction.index];
  return (
    <>
      <div className="score panel">
        {r.players.map((p) => (
          <div key={p.id} className={p === current ? "on" : ""}>
            <Pet n={p.pet} />
            <span>
              {p.name}
              <small>
                {p.offline
                  ? "Offline"
                  : p.id === me.id
                    ? "You"
                    : p === current
                      ? "Playing"
                      : ""}
              </small>
            </span>
            <b className="clay" key={p.points}>
              {p.points}
            </b>
            {p.id === reaction.id && (
              <i key={reaction.stamp} className="reaction">
                <Reaction />
              </i>
            )}
          </div>
        ))}
      </div>
      <div className={"timer panel " + (remaining <= 10 ? "urgent" : "")}>
        <span aria-live="polite">
          {countdown
            ? "Get ready"
            : active
              ? "Your turn"
              : current.name + "’s turn"}
        </span>
        <b>
          {countdown
            ? remaining - 60
            : remaining === 60
              ? "01:00"
              : "00:" + String(remaining).padStart(2, "0")}
        </b>
        <div>
          <i style={{ width: Math.min(100, (remaining / 60) * 100) + "%" }} />
        </div>
      </div>
      <h2 className="instruction">Four words · Choose any grid</h2>
      <div className="boards">
        {r.grids.map((g, i) => {
          const chosen = selected === i,
            done = g.state !== "open";
          return (
            <button
              key={i}
              className={
                "board " + (chosen ? "chosen " : "") + (done ? "locked" : "")
              }
              aria-label={"Grid " + (i + 1) + ", " + g.state}
              aria-pressed={chosen}
              onPointerDown={(e) => {
                if (!done && e.isPrimary && e.button === 0) select(i);
              }}
              onClick={() => (done ? inspect(i) : select(i))}
            >
              <span className={"clay tab " + (chosen ? "hot" : "")}>
                Grid {i + 1}
                {chosen && <Check />}
              </span>
              <span className="summary panel">
                {(done ? g.answer.split("") : clues(g)).map((c, j) => (
                  <b key={j}>{c}</b>
                ))}
              </span>
              <div className="matrix panel">
                <Rows
                  g={g}
                  chosen={chosen}
                  word={word}
                  symbols={prefs.symbols}
                />
                {done && <strong>{g.state}</strong>}
              </div>
            </button>
          );
        })}
      </div>
      <div className="entry">
        <h3>
          {active ? "Your guess" : "Your draft"} · Grid {selected + 1}
        </h3>
        <div className="line">
          {Array.from({ length: 5 }, (_, i) => (
            <b className="tile" key={i}>
              {word[i]}
            </b>
          ))}
        </div>
      </div>
      <div className="controls">
        <Keyboard grid={grid} type={type} symbols={prefs.symbols} />
        <Btn
          className="give"
          disabled={countdown || !!vote || grid.cooldown > now}
          onClick={() => ask(selected)}
        >
          <Flag />
          {grid.cooldown > now
            ? "Wait " + Math.ceil((grid.cooldown - now) / 1000) + "s"
            : "Give up " + (vote?.yes.length ?? 0) + "/" + r.players.length}
        </Btn>
        <div className="line reacts">
          {reactions.map((Icon, index) => (
            <Btn
              key={index}
              title={["Like", "Love", "Wave"][index]}
              onClick={() => send({ type: "react", index })}
            >
              <Icon />
            </Btn>
          ))}
        </div>
      </div>
      {vote && (
        <aside className="panel vote">
          <span>
            Reveal Grid {vote.grid + 1}? {vote.yes.length}/{r.players.length} ·{" "}
            {Math.max(0, Math.ceil((vote.end - now) / 1000))}s
          </span>
          {!vote.yes.includes(me.id) && (
            <Btn
              primary
              onClick={() =>
                send({
                  type: "vote",
                  grid: vote.grid,
                  voteEnd: vote.end,
                  yes: true,
                })
              }
            >
              Agree
            </Btn>
          )}
          <Btn
            onClick={() =>
              send({
                type: "vote",
                grid: vote.grid,
                voteEnd: vote.end,
                yes: false,
              })
            }
          >
            {vote.yes.includes(me.id) ? "Withdraw" : "Keep playing"}
          </Btn>
        </aside>
      )}
      {confirm !== null && (
        <Modal
          title={"Reveal Grid " + (confirm + 1) + "?"}
          close={() => ask(null)}
        >
          <p>
            Everyone must agree. This closes only Grid {confirm + 1}. You keep
            discovery points. Nobody earns a solve bonus.
          </p>
          <Btn
            primary
            onClick={() => {
              send({ type: "vote", grid: confirm, yes: true });
              ask(null);
            }}
          >
            Start vote
          </Btn>
          <Btn onClick={() => ask(null)}>Cancel</Btn>
        </Modal>
      )}
      {peek !== null && (
        <Modal
          title={"Grid " + (peek + 1) + " · " + r.grids[peek].answer}
          close={() => inspect(null)}
        >
          <p>{r.grids[peek].state}</p>
          {r.grids[peek].rows.map((row) => (
            <p key={row.turn}>
              {r.players.find((p) => p.id === row.by)?.name} ·{" "}
              {row.word || "Skipped"} · {row.delta} pts
            </p>
          ))}
          <Btn onClick={() => inspect(null)}>Done</Btn>
        </Modal>
      )}
    </>
  );
}
