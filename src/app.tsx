import { useLayoutEffect, useEffect, useState, type ReactNode } from "react";
import { io } from "socket.io-client";
import {
  ArrowLeft,
  BookOpen,
  Copy,
  DoorOpen,
  Link2,
  LogOut,
  Moon,
  Plus,
  QrCode,
  Settings,
  Shuffle,
  Sun,
  Volume2,
  VolumeX,
  UserRound,
  Trophy,
  RotateCcw,
  Check,
  Heart,
  ThumbsUp,
  Hand,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "./components/ui/button";
import { Switch } from "./components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "./components/ui/dialog";
import { animals, leaders, rank, type Room, type Player } from "./model";
import { Solo } from "./solo";
import { Play } from "./play";
const pages = import.meta.env.MODE === "pages";
const gameServer =
  import.meta.env.VITE_GAME_SERVER || "https://wordle-rivals-8877.onrender.com";
const socket = io(pages ? gameServer : undefined, {
  autoConnect: false,
  timeout: 65000,
});
const base = import.meta.env.BASE_URL;
const roomLink = base + (pages ? "#/room/" : "room/");
let invite: string | undefined = (pages ? location.hash : location.pathname)
  .split("/room/")[1]
  ?.slice(0, 6)
  .toUpperCase();
const defaults = {
  theme: "system",
  sound: true,
  alerts: true,
  motion: true,
  reduce: false,
  symbols: false,
};
export type Prefs = typeof defaults;
export const reactions = [ThumbsUp, Heart, Hand];
let audio: AudioContext | undefined;
export function tone(frequency = 460) {
  if (!audio || audio.state !== "running") return;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.07, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.14);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.15);
}
export function Pet({ n, kind = "" }: { n: number; kind?: string }) {
  return (
    <span
      role="img"
      aria-label={animals[n]}
      className={"pet " + kind}
      style={{
        backgroundPosition:
          ((n % 4) * 100) / 3 + "% " + Math.floor(n / 4) * 50 + "%",
        animationDelay: -(n * 0.25) + "s",
      }}
    />
  );
}
export function Btn({
  children,
  onClick,
  primary = false,
  disabled = false,
  title,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <Button
      variant="ghost"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={(event) => {
        if (event.detail > 0) event.currentTarget.blur();
        onClick?.();
      }}
      className={"clay " + (primary ? "hot " : "") + className}
    >
      {children}
    </Button>
  );
}
export type Send = (
  a: Record<string, unknown>,
  ok?: (res: any) => void,
) => void;
function Wordmark() {
  return (
    <strong className="wordmark">
      WORDLE R<span>I</span>VALS
    </strong>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  return (
    <Dialog open onOpenChange={(v) => !v && close()}>
      <DialogContent aria-describedby={undefined} className="popup panel">
        <DialogTitle>{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
function Help({ close }: { close: () => void }) {
  const [tip, set] = useState("Tap a clue to see an example.");
  return (
    <Modal title="How to play" close={close}>
      <Pet n={7} />
      <p>
        Solo gives you six tries at one word, with no time limit. In
        multiplayer, take turns. Pick any open grid. Each of the four words has
        six shared guesses. You have 60 seconds per turn.
      </p>
      {[
        [
          "A",
          "New position",
          "+20",
          "A is correct here. This copy was unknown.",
        ],
        ["T", "New letter", "+10", "T belongs somewhere else."],
        ["L", "Placed later", "+10", "A previously yellow L is now in place."],
        [
          "C",
          "Absent",
          "0",
          "Grey letters stay playable. An extra copy can also be grey.",
        ],
        ["★", "Solve a word", "+40", "Solve bonuses stack with new clues."],
      ].map(([c, label, points, desc], i) => (
        <button className="helpRow" key={c} onClick={() => set(desc)}>
          <b className={"mark m" + [2, 1, 2, 0, 1][i]}>{c}</b>
          {label}
          <strong>{points}</strong>
        </button>
      ))}
      <p aria-live="polite">{tip}</p>
      <small>
        Repeated clues earn zero. Timeouts cost a row and 10 points. Give up
        reveals only the chosen grid by unanimous vote. Highest score wins after
        all grids close.
      </small>
      <Btn primary onClick={close}>
        Got it
      </Btn>
    </Modal>
  );
}
function Options({
  prefs,
  update,
  close,
}: {
  prefs: Prefs;
  update: (p: Partial<Prefs>) => void;
  close: () => void;
}) {
  return (
    <Modal title="Settings" close={close}>
      <Pet n={3} />
      <div className="line themes">
        {["light", "dark", "system"].map((t, i) => (
          <Btn
            key={t}
            primary={prefs.theme === t}
            onClick={() => update({ theme: t })}
          >
            <Pet n={[0, 8, 9][i]} />
            {t}
          </Btn>
        ))}
      </div>
      {(
        [
          ["sound", "Sound effects"],
          ["alerts", "Turn alerts"],
          ["motion", "Animal animations"],
          ["reduce", "Reduce motion"],
          ["symbols", "Letter symbols"],
        ] as const
      ).map(([k, label]) => (
        <label className="line setting" key={k}>
          {label}
          <Switch
            aria-label={label}
            checked={prefs[k]}
            onCheckedChange={(v) => {
              update({ [k]: v });
              if (v) tone();
            }}
          />
        </label>
      ))}
      <Btn primary onClick={close}>
        Done
      </Btn>
    </Modal>
  );
}
function Access({
  join,
  send,
  connected,
}: {
  join: boolean;
  send: Send;
  connected: boolean;
}) {
  const [name, setName] = useState(localStorage.nickname || ""),
    [pet, setPet] = useState(join ? 4 : 0),
    [code, setCode] = useState(invite || ""),
    [busy, setBusy] = useState(false);
  function submit() {
    if (busy || !connected) return;
    setBusy(true);
    setTimeout(() => setBusy(false), 1000);
    localStorage.nickname = name.trim();
    send({ type: join ? "join" : "create", name, pet, code });
  }
  return (
    <form
      className="panel access"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="peeker">
        <Pet n={join ? 2 : 5} />
        <i />
        <i />
      </div>
      <h1>{join ? "Join" : "Create"} room</h1>
      {join && (
        <label>
          Room code
          <input
            className="code"
            required
            autoComplete="off"
            placeholder="ABC123"
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 6),
              )
            }
          />
        </label>
      )}
      <label>
        Your name
        <input
          required
          placeholder="Nickname"
          value={name}
          maxLength={16}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="line">
        <span>Choose your animal</span>
        <button
          type="button"
          aria-label="Shuffle animal"
          onClick={() =>
            setPet((pet + 1 + Math.floor(Math.random() * 11)) % 12)
          }
        >
          <Shuffle />
        </button>
      </div>
      <div className="animals">
        {animals.map((label, n) => (
          <button
            type="button"
            key={n}
            title={label}
            aria-label={label}
            aria-pressed={n === pet}
            className="clay"
            onClick={() => setPet(n)}
          >
            <Pet n={n} />
            {pet === n && <Check />}
          </button>
        ))}
      </div>
      {!join && (
        <div className="line info">
          <span>2 players</span>
          <span>4 words</span>
          <span>60s turns</span>
        </div>
      )}
      <Btn
        primary
        disabled={
          !connected || busy || !name.trim() || (join && code.length !== 6)
        }
      >
        {join ? "Join" : "Create"} room
      </Btn>
    </form>
  );
}
const pelts = [
  "#ef7623",
  "#fff3dc",
  "#ad6232",
  "#958e91",
  "#1c2336",
  "#e87b27",
  "#bb4416",
  "#bc723c",
  "#282331",
  "#92857e",
  "#e0dcd0",
  "#ef8f1c",
];
function Mascot({
  pet,
  champion = false,
}: {
  pet: number;
  champion?: boolean;
}) {
  return (
    <div
      className={"actor " + (champion ? "champion" : "")}
      style={{ "--fur": pelts[pet] } as React.CSSProperties}
    >
      <div className="torso" />
      <i className="foot left" />
      <i className="foot right" />
      <Pet n={pet} />
      <i className="paw left" />
      <i className="paw right" />
      {champion && <Trophy className="trophy" />}
    </div>
  );
}
function Lobby({
  r,
  me,
  send,
  leave,
  notice,
}: {
  r: Room;
  me: Player;
  send: Send;
  leave: () => void;
  notice: (msg: string) => void;
}) {
  const [qr, setQR] = useState(false);
  const url = location.origin + roomLink + r.code;
  const host = r.host === me.id,
    ready =
      r.players.length === 2 &&
      r.players.every((p) => !p.offline && (p.ready || p.id === r.host));
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notice("Copied!");
    } catch {
      window.prompt("Copy this invitation", value);
    }
  }
  return (
    <section className="lobby stack">
      <h1>Room lobby</h1>
      <Btn className="roomCode" onClick={() => copy(r.code)}>
        {r.code} <Copy />
      </Btn>
      <div className="line">
        <Btn primary onClick={() => copy(url)}>
          <Link2 /> Copy invite link
        </Btn>
        <Btn onClick={() => setQR(true)}>
          <QrCode /> Show QR
        </Btn>
      </div>
      {qr && (
        <Modal title="Scan to join" close={() => setQR(false)}>
          <QRCodeSVG
            className="inviteQR"
            value={url}
            size={440}
            marginSize={4}
            level="M"
          />
        </Modal>
      )}
      <div className={"line friends " + (ready ? "cheer" : "")}>
        {r.players.map((p) => (
          <div key={p.id}>
            <Mascot pet={p.pet} />
            <div className="panel">
              {p.name}
              <small>
                {p.offline
                  ? "Reconnecting…"
                  : p.id === r.host
                    ? "👑 Host"
                    : p.ready
                      ? "Ready ✓"
                      : "Waiting"}
              </small>
            </div>
          </div>
        ))}
        {r.players.length < 2 && (
          <div>
            <div className="empty">?</div>
            <span>Waiting for a friend</span>
          </div>
        )}
      </div>
      <div className="panel info">
        {r.players.length}/2 players　·　4 words　·　60s turns
      </div>
      {host ? (
        <Btn primary disabled={!ready} onClick={() => send({ type: "start" })}>
          Start match
        </Btn>
      ) : (
        <Btn primary onClick={() => send({ type: "ready", yes: !me.ready })}>
          {me.ready ? "Undo ready" : "Ready"}
        </Btn>
      )}
      <button onClick={leave}>Leave room</button>
    </section>
  );
}
function Results({
  r,
  me,
  leave,
  send,
}: {
  r: Room;
  me: Player;
  leave: () => void;
  send: Send;
}) {
  const winners = leaders(r),
    ps = [...r.players].sort(rank),
    [review, setReview] = useState(false);
  return (
    <section className="stack results">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 28 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 37) % 100) + "%",
              animationDelay: (i % 7) * 0.09 + "s",
            }}
          />
        ))}
      </div>
      <h1>
        {winners.length > 1 ? "Shared victory!" : winners[0]?.name + " wins!"}
      </h1>
      <div className="line friends cheer">
        {ps.map((p) => (
          <div key={p.id}>
            <Mascot pet={p.pet} champion={winners.includes(p)} />
            <div className="panel">
              {p.name}
              <small>{p.forfeit ? "Forfeit" : p.points + " pts"}</small>
            </div>
          </div>
        ))}
      </div>
      <p>{r.grids.filter((g) => g.state === "solved").length}/4 solved</p>
      <table className="panel">
        <thead>
          <tr>
            <th></th>
            {ps.map((p) => (
              <th key={p.id}>{p.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {["Discoveries", "Solve bonuses", "Timeouts"].map((l, i) => (
            <tr key={l}>
              <th>{l}</th>
              {ps.map((p) => (
                <td key={p.id}>
                  {
                    [
                      p.points + p.penalty - p.solves * 40,
                      p.solves * 40,
                      -p.penalty,
                    ][i]
                  }
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="line">
        {!ps.some((p) => p.forfeit) && (
          <Btn
            primary
            onClick={() => send({ type: "rematch", yes: !me.ready })}
          >
            <RotateCcw />
            {me.ready ? "Cancel" : "Rematch"} {ps.filter((p) => p.ready).length}
            /{ps.length}
          </Btn>
        )}
        <Btn onClick={() => setReview(true)}>Review grids</Btn>
      </div>
      <button onClick={leave}>Leave room</button>
      {review && (
        <Modal title="Match review" close={() => setReview(false)}>
          {r.grids.map((g, i) => (
            <div key={i}>
              <h3>
                Grid {i + 1} · {g.answer || "Unfinished"} · {g.state}
              </h3>
              {g.rows.map((row) => (
                <p key={row.turn}>
                  {ps.find((p) => p.id === row.by)?.name} ·{" "}
                  {row.word || "Skipped"} · {row.delta} pts
                </p>
              ))}
            </div>
          ))}
        </Modal>
      )}
    </section>
  );
}
export default function App() {
  const [page, navigate] = useState(
      invite ? "join" : location.hash === "#solo" ? "solo" : "home",
    ),
    [panel, setPanel] = useState(""),
    [prefs, setPrefs] = useState<Prefs>(() => ({
      ...defaults,
      ...JSON.parse(localStorage.options || "{}"),
    }));
  const [r, setRoom] = useState<Room>(),
    [id, setId] = useState(""),
    [connected, setConnected] = useState(false),
    [msg, notice] = useState(""),
    [offset, setOffset] = useState(0);
  const [greeting, setGreeting] = useState(0);
  const [reaction, react] = useState({ id: "", index: 0, stamp: 0 }),
    [system, setSystem] = useState(
      matchMedia("(prefers-color-scheme: dark)").matches,
    );
  const dark = prefs.theme === "system" ? system : prefs.theme === "dark";
  const me = r?.players.find((p) => p.id === id);
  function reset() {
    invite = undefined;
    delete sessionStorage.seat;
    setRoom(undefined);
    setId("");
    navigate("home");
    setPanel("");
    history.replaceState(null, "", base);
  }
  function update(p: Partial<Prefs>) {
    const v = { ...prefs, ...p };
    localStorage.options = JSON.stringify(v);
    setPrefs(v);
  }
  const send: Send = (a, ok) => {
    if (!socket.connected) return notice("Reconnecting…");
    socket.timeout(pages ? 18000 : 7000).emit(
      "action",
      {
        ...a,
        actionId: Array.from(crypto.getRandomValues(new Uint32Array(4))).join(
          "-",
        ),
      },
      (err: unknown, res: any) => {
        if (err) return notice("No reply. Please reconnect.");
        if (res.error) {
          if (a.type === "resume") {
            reset();
          }
          notice(res.error);
          return;
        }
        if (res.token) {
          invite = res.code;
          setId(res.id);
          sessionStorage.seat = JSON.stringify(res);
          history.replaceState(null, "", roomLink + res.code);
        }
        ok?.(res);
      },
    );
  };
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.onchange = () => setSystem(media.matches);
    socket.on("connect", () => {
      setConnected(true);
      const seat = JSON.parse(sessionStorage.seat || "null");
      if (seat && (!invite || seat.code === invite))
        send({ ...seat, type: "resume" });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("state", (x: Room, now: number) => {
      setRoom(x);
      setOffset(now - Date.now());
    });
    socket.on("reaction", (id: string, index: number) =>
      react({ id, index, stamp: Date.now() }),
    );
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);
  const multiplayer = !!r || page === "join" || page === "create";
  useEffect(() => {
    if (multiplayer || sessionStorage.seat) socket.connect();
    else socket.disconnect();
  }, [multiplayer]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    document.documentElement.dataset.motion = prefs.reduce
      ? "none"
      : prefs.motion
        ? "full"
        : "still";
  }, [dark, prefs]);
  useEffect(() => {
    if (msg) {
      const t = setTimeout(() => notice(""), 2600);
      return () => clearTimeout(t);
    }
  }, [msg]);
  useEffect(() => {
    if (me?.forfeit || (r && id && !me)) reset();
  }, [r, id]);
  const leave = () => setPanel("leave");
  useEffect(() => {
    function route() {
      if (pages && !me)
        invite = location.hash.split("/room/")[1]?.slice(0, 6).toUpperCase();
      if (!me)
        navigate(location.hash === "#solo" ? "solo" : invite ? "join" : "home");
    }
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, [me]);
  const solo = !me && page === "solo";
  const home = !me && page === "home";
  return (
    <main
      className={
        solo
          ? "solo"
          : home
            ? "home"
            : r?.phase === "playing"
              ? "game"
              : "other"
      }
      onPointerDown={() => {
        if (prefs.sound) {
          audio ??= new AudioContext();
          if (audio.state === "suspended") void audio.resume();
        }
      }}
      onClick={(e) => {
        if (prefs.sound && (e.target as Element).closest("button")) tone(330);
      }}
    >
      <header>
        {!home && (
          <>
            {!me && (
              <Btn title="Back" onClick={reset}>
                <ArrowLeft />
              </Btn>
            )}
            <div className="brand">
              <span>
                <b>W</b>
                <b>R</b>
              </span>{" "}
              <Wordmark />
            </div>
          </>
        )}
        {solo && <div className="clay hot soloBadge">Solo</div>}
        {r?.phase === "playing" && (
          <div className="panel solved">
            {r.grids.filter((g) => g.state === "solved").length}/4 solved
          </div>
        )}
        <nav>
          <Btn title="Sound" onClick={() => update({ sound: !prefs.sound })}>
            {prefs.sound ? <Volume2 /> : <VolumeX />}
          </Btn>
          <Btn
            title="Switch theme"
            onClick={() => update({ theme: dark ? "light" : "dark" })}
          >
            {dark ? <Sun /> : <Moon />}
          </Btn>
          <Btn title="Settings" onClick={() => setPanel("settings")}>
            <Settings />
          </Btn>
        </nav>
      </header>
      {home ? (
        <section className="stack hero">
          <button
            aria-label="Say hello"
            onClick={(e) => {
              setGreeting((g) => g + 1);
              if (
                prefs.motion &&
                !prefs.reduce &&
                !matchMedia("(prefers-reduced-motion: reduce)").matches
              )
                e.currentTarget.animate(
                  [
                    { rotate: "0deg" },
                    { rotate: "-5deg" },
                    { rotate: "4deg" },
                    { rotate: "0deg" },
                  ],
                  { duration: 460 },
                );
            }}
          >
            {greeting % 4 === 0 ? (
              <img src={base + "home.png"} alt="Bunny, otter and red panda" />
            ) : (
              <span className="greeting" key={greeting}>
                {[0, 1, 2].map((offset) => (
                  <Pet
                    key={offset}
                    n={(greeting * 3 + offset) % animals.length}
                  />
                ))}
              </span>
            )}
          </button>
          <h1>
            <Wordmark />
          </h1>
          <p>Play solo or challenge a friend.</p>
          <Btn
            primary
            onClick={() => {
              location.hash = "solo";
              navigate("solo");
            }}
          >
            <UserRound /> Play Solo
          </Btn>
          <Btn onClick={() => navigate("create")}>
            <Plus /> Create room
          </Btn>
          <Btn onClick={() => navigate("join")}>
            <DoorOpen /> Join room
          </Btn>
          <Btn onClick={() => setPanel("help")}>
            <BookOpen /> How to play
          </Btn>
          {["A", "T", "S", "L"].map((x) => (
            <span aria-hidden className="scatter clay" key={x}>
              {x}
            </span>
          ))}
        </section>
      ) : solo ? (
        <Solo prefs={prefs} blocked={!!panel} home={reset} notice={notice} />
      ) : !r || !me ? (
        <Access join={page === "join"} send={send} connected={connected} />
      ) : r.phase === "lobby" ? (
        <Lobby {...{ r, me, leave, send, notice }} />
      ) : r.phase === "playing" ? (
        <Play
          key={r.match}
          {...{ r, me, send, offset, reaction, prefs, notice }}
          blocked={!!panel}
        />
      ) : (
        <Results {...{ r, me, send, leave }} />
      )}
      {panel === "help" && <Help close={() => setPanel("")} />}
      {panel === "settings" && (
        <Options prefs={prefs} update={update} close={() => setPanel("")} />
      )}
      {panel === "leave" && (
        <Modal title="Leave room?" close={() => setPanel("")}>
          <p>
            {r?.phase === "playing"
              ? "Leaving now forfeits this match."
              : "You’ll return to the home screen."}
          </p>
          <Btn primary onClick={() => send({ type: "leave" }, reset)}>
            Leave room
          </Btn>
          <Btn onClick={() => setPanel("")}>Stay</Btn>
        </Modal>
      )}
      {r?.phase === "playing" && (
        <button className="exit" onClick={leave}>
          <LogOut /> Leave room
        </button>
      )}
      {(msg || (multiplayer && !connected)) && (
        <div role="status" className="toast">
          {msg ||
            (r
              ? "Reconnecting…"
              : "Connecting to multiplayer… This can take a minute.")}
        </div>
      )}
    </main>
  );
}
