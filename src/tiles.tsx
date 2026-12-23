import { Delete } from "lucide-react";
import type { Grid } from "./model";
const keys = ["QWERTYUIOP", "ASDFGHJKL", "↵ZXCVBNM⌫"];
const colors = ["Absent", "Misplaced", "Correct"];
function Mark({ m, symbols }: { m: number | undefined; symbols: boolean }) {
  return symbols && m !== undefined ? <sup>{["×", "•", "✓"][m]}</sup> : null;
}

export function Rows({
  g,
  chosen,
  word,
  symbols,
}: {
  g: Grid;
  chosen: boolean;
  word: string;
  symbols: boolean;
}) {
  return (
    <>
      {Array.from({ length: 6 }, (_, j) => {
        const row = g.rows[j],
          focus = chosen && j === g.rows.length;
        return (
          <div className={"row " + (focus ? "focusRow" : "")} key={j}>
            {Array.from({ length: 5 }, (_, k) => {
              const m = row?.marks[k],
                ch = row ? (row.word[k] ?? "–") : focus ? word[k] : "";
              return (
                <span
                  key={k + "-" + (row?.turn ?? "")}
                  aria-label={
                    m !== undefined ? ch + " " + colors[m] : undefined
                  }
                  className={"tile " + (m !== undefined ? "m" + m : "")}
                  style={{ animationDelay: k * 55 + "ms" }}
                >
                  {ch}
                  <Mark m={m} symbols={symbols} />
                </span>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
export function Keyboard({
  grid,
  type,
  symbols,
}: {
  grid: Grid;
  type: (key: string) => void;
  symbols: boolean;
}) {
  const known: Record<string, number> = {};
  for (const row of grid.rows)
    row.marks.forEach(
      (v, i) => (known[row.word[i]] = Math.max(v, known[row.word[i]] ?? 0)),
    );

  return (
    <div className="keyboard">
      {keys.map((line) => (
        <div key={line}>
          {[...line].map((k) => (
            <button
              key={k}
              aria-label={k === "⌫" ? "Backspace" : k === "↵" ? "Enter" : k}
              className={
                "clay key " +
                (known[k] !== undefined ? "m" + known[k] : "") +
                (k === "⌫" || k === "↵" ? " wide" : "")
              }
              onClick={(e) => {
                e.currentTarget.blur();
                type(k);
              }}
            >
              {k === "⌫" ? <Delete /> : k === "↵" ? "Enter" : k}
              <Mark m={known[k]} symbols={symbols} />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
