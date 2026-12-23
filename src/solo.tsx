import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Flag,
  Timer,
  RotateCcw,
  ChartNoAxesColumn,
} from "lucide-react";
import { Pet, Btn, Modal, tone, type Prefs } from "./app";
import type { SoloState } from "./model";
import { Rows, Keyboard } from "./tiles";

function identity() {
  if (!localStorage.soloKey)
    localStorage.soloKey = Array.from(
      crypto.getRandomValues(new Uint8Array(24)),
      (n) => n.toString(16).padStart(2, "0"),
    ).join("");
  return localStorage.soloKey;
}
function elapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
type Props = {
  prefs: Prefs;
  blocked: boolean;
  home: () => void;
  notice: (msg: string) => void;
};
export function Solo({ prefs, blocked, home, notice }: Props) {
  const [state, set] = useState<SoloState>(),
    [word, draft] = useState(""),
    [panel, show] = useState(""),
    [failed, fail] = useState(false);
  const [clock, tick] = useState(Date.now);
  const offset = useRef(0),
    busy = useRef(false);
  async function request(type: string) {
    if (busy.current) return;
    busy.current = true;
    try {
      const data =
        import.meta.env.MODE === "pages"
          ? (await import("./pages")).solo(type, state?.version, word)
          : await (async () => {
              const res = await fetch("/api/solo", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  type,
                  token: identity(),
                  version: state?.version,
                  word,
                }),
                signal: AbortSignal.timeout(8000),
              });
              if (!res.ok) throw Error();
              return res.json();
            })();
      if (data.error) {
        notice(data.error);
        return;
      }
      const next: SoloState = data.state;
      offset.current = data.now - Date.now();
      if (next.version !== state?.version) draft("");
      set(next);
      tick(Date.now());
      fail(false);
      show(next.ended ? "result" : "");
      if (prefs.sound && type === "guess")
        tone(next.grid.state === "solved" ? 880 : 530);
    } catch {
      fail(true);
      notice("Connection lost. Retry to recover your puzzle.");
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    void request("resume");
  }, []);
  useEffect(() => {
    if (!state || state.ended) return;
    const t = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(t);
  }, [state?.ended, state?.started]);
  function type(k: string) {
    if (!state || state.ended || blocked || panel || busy.current || failed)
      return;
    if (k === "↵" || k === "Enter") {
      if (word.length !== 5) return notice("Enter five letters.");
      void request("guess");
    } else if (k === "⌫" || k === "Backspace") draft((w) => w.slice(0, -1));
    else if (/^[a-z]$/i.test(k))
      draft((w) => (w + k.toUpperCase()).slice(0, 5));
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        blocked ||
        panel ||
        state?.ended
      )
        return;
      if (
        e.key === "Enter" &&
        e.target instanceof HTMLButtonElement &&
        e.target.matches(":focus-visible")
      )
        return;
      if (
        /^[a-z]$/i.test(e.key) ||
        e.key === "Enter" ||
        e.key === "Backspace"
      ) {
        e.preventDefault();
        type(e.key);
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  if (failed)
    return (
      <section className="stack">
        <p>Couldn’t reach your puzzle.</p>
        <Btn primary onClick={() => request("resume")}>
          Retry
        </Btn>
        <Btn onClick={home}>Home</Btn>
      </section>
    );
  if (!state)
    return (
      <p className="stack" role="status">
        Finding a word…
      </p>
    );
  const { grid, stats, ended } = state;
  const time = elapsed((ended || clock + offset.current) - state.started);
  const title =
    grid.state === "solved"
      ? "You solved it!"
      : grid.state === "given up"
        ? "Word revealed"
        : "Out of guesses";
  const last = grid.rows.at(-1);
  const statsView = (
    <div className="soloStats">
      {Object.entries(stats).map(([key, n]) => (
        <div key={key} className="panel">
          <b>{n}</b>
          <small>{key === "best" ? "Best streak" : key}</small>
        </div>
      ))}
    </div>
  );
  return (
    <section className="soloLayout">
      <div className="matrix panel" aria-label="Solo board">
        <Rows g={grid} chosen={!ended} word={word} symbols={prefs.symbols} />
      </div>
      <div className="soloStatus panel">
        <div className="bunny" key={state.version}>
          <Pet n={1} />
          <i />
          <i />
        </div>
        <span>Attempts　{grid.rows.length}/6</span>
        <span>
          <Timer />
          {time}
        </span>
      </div>
      <div className="soloInput">
        <h1>{ended ? title : "Guess the word"}</h1>
        <span role="status" className="sr-only">
          {last &&
            last.word
              .split("")
              .map(
                (c, i) =>
                  c + " " + ["absent", "misplaced", "correct"][last.marks[i]],
              )
              .join(", ")}
        </span>
        {ended ? (
          <div className="stack">
            <p>
              The word was <strong>{grid.answer}</strong>
            </p>
            <Btn primary onClick={() => request("again")}>
              <RotateCcw />
              Play again
            </Btn>
          </div>
        ) : (
          <Keyboard grid={grid} type={type} symbols={prefs.symbols} />
        )}
      </div>
      <div className="soloActions line">
        <Btn onClick={() => show("help")}>
          <BookOpen />
          How to play
        </Btn>
        <Btn title="Statistics" onClick={() => show("stats")}>
          <ChartNoAxesColumn />
        </Btn>
        {ended ? (
          <Btn onClick={home}>Home</Btn>
        ) : (
          <Btn className="surrender" onClick={() => show("giveup")}>
            <Flag />
            Give up
          </Btn>
        )}
      </div>
      {panel === "help" && (
        <Modal title="Solo rules" close={() => show("")}>
          <Pet n={1} />
          <p>
            Find the five-letter word in six guesses. There’s no time limit.
          </p>
          <div className="helpRow">
            <b className="mark m2">A</b>Right letter, right place
          </div>
          <div className="helpRow">
            <b className="mark m1">T</b>Right letter, different place
          </div>
          <div className="helpRow">
            <b className="mark m0">C</b>Absent or extra copy
          </div>
          <small>
            Every key stays available. Repeated guesses and unknown words use no
            attempts. Giving up ends your streak.
          </small>
          <Btn primary onClick={() => show("")}>
            Got it
          </Btn>
        </Modal>
      )}
      {panel === "giveup" && (
        <Modal title="Give up?" close={() => show("")}>
          <p>Reveal the answer and end your current streak?</p>
          <Btn primary onClick={() => show("")}>
            Keep playing
          </Btn>
          <Btn onClick={() => request("giveup")}>Reveal word</Btn>
        </Modal>
      )}
      {panel === "stats" && (
        <Modal title="Solo statistics" close={() => show("")}>
          {statsView}
          <Btn onClick={() => show("")}>Done</Btn>
        </Modal>
      )}
      {panel === "result" && !blocked && (
        <Modal title={title} close={() => show("")}>
          <Pet n={1} />
          <p>
            The word was <strong>{grid.answer}</strong>
          </p>
          <p>
            {grid.rows.length}/6 guesses · {time}
          </p>
          {statsView}
          <Btn primary onClick={() => request("again")}>
            <RotateCcw />
            Play again
          </Btn>
          <div className="line">
            <Btn onClick={() => show("")}>View board</Btn>
            <Btn onClick={home}>Home</Btn>
          </div>
        </Modal>
      )}
    </section>
  );
}
