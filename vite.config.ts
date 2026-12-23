import { createRequire } from "node:module";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/wordle-rivals/" : "/",
  define:
    mode === "pages"
      ? {
          __WORDS__: JSON.stringify(
            (
              createRequire(import.meta.url)(
                "an-array-of-english-words",
              ) as string[]
            ).filter((w) => w.length === 5),
          ),
        }
      : {},
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      ...(mode === "pages"
        ? { "./platform.ts": resolve("src/webPlatform.ts") }
        : {}),
      "@": resolve("src"),
    },
  },
  server: {
    fs: {
      deny: [".env", ".env.*", "**/server/**", "**/.data/**", "**/.git/**"],
    },
  },
}));
