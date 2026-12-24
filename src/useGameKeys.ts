import { useLayoutEffect } from "react";

export function useGameKeys(
  type: (key: string) => void,
  word: string,
  blocked: boolean,
) {
  useLayoutEffect(() => {
    if (blocked) return;
    function press(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        document.querySelector('[role="dialog"]')
      )
        return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"))
      )
        return;

      let key = e.key;
      if (key === "Enter") {
        if (
          word.length !== 5 &&
          target instanceof HTMLButtonElement &&
          target.matches(":focus-visible") &&
          !target.closest(".keyboard,.boards")
        )
          return;
      } else if (key !== "Backspace" && !/^[a-z]$/i.test(key)) {
        // Prefer the typed letter on alternate layouts. Use the physical key
        // only when the browser gives us no usable English letter.
        if (
          !/^Key[A-Z]$/.test(e.code) ||
          !(key === "Unidentified" || key === "" || /^\p{L}$/u.test(key))
        )
          return;
        key = e.code.slice(3);
      }
      e.preventDefault();
      if (target instanceof HTMLButtonElement) target.blur();
      type(key);
    }
    // Read gameplay keys before document-level shortcuts stop propagation.
    window.addEventListener("keydown", press, true);
    return () => window.removeEventListener("keydown", press, true);
  }, [blocked, type, word]);
}
