# WORDLE RIVALS

Choose **Play Solo** for one five-letter word and six guesses, or play multiplayer with two players and four independent words. Both players can use every board. The rules, scoring examples and original mockups are in [the design guide](WORD_RIVALS.md).

## [Play on GitHub Pages](https://jagapathi8877.github.io/wordle-rivals/)

Solo runs locally in the browser. For multiplayer, share the six-character code or invitation link. Both browsers connect to the same Render service via Socket.IO with HTTP polling available when WebSockets are blocked. The service controls turns, answers and scores. Supabase stores room snapshots in a private schema. Allow about a minute for the first connection after inactivity.

Build the static site with `npm run build:pages`. Publish the contents of `pages-dist` to the root of the `gh-pages` branch.

## Play locally

Use Node 24 or 26 and npm. In this folder run the following commands on a fresh checkout.

```sh
npm ci
npm run build
npm start
```

Open [the game](http://127.0.0.1:5173). In Solo, the clock shows elapsed time with no deadline. Submitted guesses and streaks resume in this browser on the same server using a local browser key. Clearing site data loses access to that progress. Confirming **Give up** reveals the answer and ends the streak. Select **Play again** to start another word.

The default theme follows the system immediately and tracks changes. Settings lets you override it or return to **System**.

For multiplayer, create a room, pick a name and animal, and copy the invitation. For two people on one PC, use a second browser or private window. Pick another name and animal, press **Ready** in the guest window and **Start match** in the host window. The starter is chosen at random.

### Play on a phone and computer

Use a trusted private network. After building, run **npm run lan**. This listens on all interfaces on port 5174. Open the printed Wi-Fi address on the host computer before creating the room. Copy the invitation or show its QR code to the other player. Both devices must reach that same address. A loopback link works only on its own device. Guest Wi-Fi isolation or a firewall can prevent connections. Stop the LAN process with Ctrl+C.

The LAN server uses a separate local room database. Both players must join the same server. Refresh in the same tab to reclaim a disconnected seat within 60 seconds.

## Runtime

- One Node process serves the built React app and Socket.IO on the same origin. Keep one instance per database. The browser holds private drafts and a per-tab guest credential. The server owns the words and clock.
- By default the local server writes SQLite snapshots to `.data/rivals.db`. LAN mode uses `.data/lan.db`. Keep these files private. Active sessions are temporary, not a permanent match history.
- For a dedicated Supabase PostgreSQL database, provide its server-side connection string through `DATABASE_URL` in the process environment or a local `.env`. Use the database connection URI with TLS and a role allowed to create the private schema. The startup adapter creates `rivals_private.wordle_rivals_rooms`. Never include the URI in frontend variables. No hosted project is configured by default.
- Render runs a single instance on Node 24 with `npm ci --omit=dev` and `npm start`. Set `FRONTEND_ORIGIN` to the Pages origin, `NODE_EXTRA_CA_CERTS=server/supabase-ca.crt` and `DATABASE_URL` to a server-only session pooler URI with `sslmode=verify-full`. On Render the schema must already exist. The restricted login needs schema usage and table CRUD privileges only. Override the public backend URL with `VITE_GAME_SERVER` when building Pages for a different deployment.

## Development and checks

- `npm run dev` runs the server with Vite middleware. Stop the local production server first or use a different PORT and ROOM_DB.
- `npm test` exercises the scoring and timing rules.
- `npm run test:live` launches a separate temporary SQLite match on port 15773, restarts it and verifies recovery and retry behaviour.
- `node tests/solo-browser.mjs` checks Solo on desktop and mobile, saved progress, replay and theme changes against the running app.
- `npm run test:browser` drives two headless Chrome sessions against the running app. Requires installed Chrome. Use TEST_URL to change the address. Screenshots go into test-results.

## Design notes

The app uses **WORDLE RIVALS** throughout. The design reference images retain their original lettering. Original clay illustrations, CSS animation and individual character parts provide selectable animal reactions. Tap the home artwork to cycle the cast. Reduce motion turns off decorative movement. Multiplayer supports two players. Three- and four-player rooms remain future work.
