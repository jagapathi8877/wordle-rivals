# WORDLE RIVALS

**Two friends, four hidden words, one move at a time.** Pick any open grid. You can finish a word your friend started, or explore another grid for fresh clues. The player with the most points when all four grids close wins.

The game title is **WORDLE RIVALS**. Use this exact title in the app, including the header and browser tab. Earlier image references keep their original lettering. The linked images show desktop on the left and phone on the right. They are static illustrations. The desktop and phone designs are implemented as a responsive web app. See [README](README.md) for launch instructions and implementation notes.

## Screen guide

| Where you are | What you can do |
|---|---|
| [Home](Word-Rivals-Mockups/01-home.png) | Create a room, join a friend or learn the rules. No account required. |
| [Create room](Word-Rivals-Mockups/02-create.png) | Enter a name, choose an animal and check the match rules. |
| [Join room](Word-Rivals-Mockups/03-join.png) | Paste the six-character room code or open an invitation. Choose a name and animal. |
| [Lobby](Word-Rivals-Mockups/04-lobby.png) | Copy the code, share a link or show a QR code. The guest taps Ready. The host starts the countdown. |
| [Settings](Word-Rivals-Mockups/05-settings.png) | Preview light, dark or system theme. Adjust sound, turn alerts, animal movement and letter symbols. |
| [Results](Word-Rivals-Mockups/06-results.png) | Check the score breakdown, review guesses, request a rematch or leave. |
| [How to play](Word-Rivals-Mockups/07-how-to-play.png) | Tap a tile example to see why it earned those points. |

**Approved play screen** · [Desktop light](Word-Rivals-Mockups/desktop-light.png) · [Desktop dark](Word-Rivals-Mockups/desktop-dark.png) · [Mobile light](Word-Rivals-Mockups/mobile-light.png) · [Mobile dark](Word-Rivals-Mockups/mobile-dark.png)

## 2. Game rules

### One match

- Start with **two players**. The design supports adding three- and four-player rooms later. The board count always stays at four.
- Each grid hides a different five-letter English word. Each has **six rows shared by the entire room**. There are at most 24 rows across the match. No grid belongs to a player.
- All guesses and their colours become public on submission. During a turn, only the writer can see their draft. The other player can inspect any grid and prepare privately.
- A three-second countdown starts the game. Pick the first player randomly, take turns in seating order and rotate the starter on rematch. Solving a word does not earn an extra turn.

### Your 60-second turn

1. Choose any open grid. You may return to the last grid or pick a different one. The orange outline, check and next empty row identify your choice. Switching grids never restarts the clock.
2. Enter a word using the on-screen or physical keyboard. On mobile, the large input repeats the grid number. Keep drafts separate per grid and recheck them if the opponent changes that board.
3. Press Enter. A valid guess fills one row on that grid alone. A short entry, an unknown word or a guess already used on that grid costs no row or points. The timer continues. The same word can be tried on a different grid.
4. Reveal the feedback, award points and pass the turn. If the answer is correct, lock that grid as solved. If the sixth guess misses, reveal the answer and mark it out of attempts. A sixth-guess solve counts as solved.
5. When the timer expires, deduct 10 points, mark a skipped row and pass the turn. No draft is submitted. To make the timeout predictable, preselect the most recently chosen open grid, falling back to the lowest open number. Show the selection before the clock starts. A skip can exhaust the last row.

### Read the board

Each grid has its own five-position summary. For example, if HORSE has four greens and only R is grey, show **H O _ S E**. No duplicate clue panel. Selecting another grid immediately swaps the keyboard history. Every key stays usable.

| Feedback | Meaning | First discovery on this grid |
|---|---|---:|
| Green | Correct letter and position, previously unknown | +20 |
| Yellow | A new occurrence in the wrong position | +10 |
| Yellow becomes green | An already known occurrence finds its position | +10 |
| Grey | Absent letter or an excess copy | 0 |
| Repeated clue | Someone already earned it | 0 |
| Correct word | Added to any new discoveries in this guess | +40 |

**Repeated letters.** Mark exact positions first. Use each remaining answer letter once for yellow feedback, from left to right. A key keeps its strongest evidence on that grid, green before yellow before grey. A second grey copy never dims a known green key.

**Who earns a clue?** Credit whoever first uncovers it. Another player can earn the remaining 10 by placing a yellow letter correctly. Each occurrence pays at most 20 discovery points. For each letter, track the highest number of confirmed copies in any one guess and the set of confirmed green positions. The confirmed count is at least the number of known green positions. Award 10 per increase in confirmed count and 10 per new green position. This prevents moving the same yellow letter around from generating points.

**Worked example** — The hidden word is PLANT.

| Move | New information | Earned |
|---|---|---:|
| Jagapathi plays CRANE | A and N are green | 40 |
| Durga plays TRAIL | T and L are yellow. A was already known. | 20 |
| Jagapathi plays PLANT | P earns 20, L and T earn 10 each, plus 40 for solving | 80 |

Jagapathi earns 120 and Durga earns 20 on this grid. The other three puzzles remain open. Each fully solved grid distributes 100 discovery points plus 40 for solving. Four solved grids distribute 560 before timeout deductions.

### Give up together

The vote applies to **one named grid**. Selecting Give up on Grid 2 asks “Reveal Grid 2 for everyone?” The confirmation explains that this closes only Grid 2. Each player sees Agree, Keep playing and a count such as 1/2. Changing the selected grid cannot move the vote.

- Everyone still in the match must agree, including the proposer. The host has one vote. A player can withdraw before unanimity. Silence never counts as consent.
- One vote can run at a time. A rejection or 20 seconds without agreement ends it. Wait 60 seconds before proposing again on that grid. Play and the turn timer continue.
- Unanimous agreement reveals the answer, preserves earned points and awards no solve bonus. A vote uses no turn. If the current selection closes, move to the next open grid with the remaining time.
- Cancel a pending vote if the grid closes or membership changes. Exhausting all six attempts closes the grid under the normal rules.

### Finish and rematch

The match ends when all four grids are solved, surrendered or exhausted. Count only correct solutions in the solved indicator. Show closed grids with their outcome, including when the final result is fewer than four solves.

1. Highest total points wins. Include timeout deductions, even if the total becomes negative.
2. Break ties by most words solved, then most new green positions discovered. If still tied, celebrate joint winners.
3. Show a podium, discovery points, solve bonuses and any deductions. In the results image, Jagapathi earns 240 + 80 = **320**. Durga earns 160 + 80 = **240**. Both solved two words.
4. Review grids shows who submitted each guess and what it earned. When everyone accepts Rematch, keep the room and avatars, reset scores and votes, deal four fresh words and rotate the starter.

## 3–4. Interaction and animal direction

Use the same soft clay materials in Sunny Tabletop and Moonlit Tabletop. Keep the orange accent for actions, selection and time. All screens support both themes. The illustrations show one theme per supporting screen.

**Animal choices** — Fox, bunny, otter, koala, penguin, corgi, red panda, capybara, panda, raccoon, seal and tiger. Offer the same collection from both entry screens. Show a rotating selection and a way to browse all twelve. Shuffle previews another available animal. Keep a player's selected animal throughout the room, including the podium. The example images show different possible selections.

| Moment | Interaction and movement |
|---|---|
| Home opens | Rotate the welcoming trio between visits. A bunny waves, an otter lifts a letter and a red panda flicks its tail. Tapping an animal replays its gesture. |
| Choose an animal | A corgi perks up its ears, a seal claps or a penguin waddles. One short response per selection. A checkmark and name confirm the choice. |
| Enter a code | The otter follows the active slot with its magnifier. Paste fills all six slots. For a missing, expired, full or active room, preserve the name and explain the issue beside the code. |
| Lobby | The waiting animal looks toward the empty seat. On Ready, the pair high-five once. The host sees Start match only when everyone is ready. Guests can undo Ready before countdown. |
| During play | A turn cue wakes the active avatar. Points rise once beside the scorer. A heart or clap triggers a brief response near its sender. Limit reactions to one every two seconds. Keep the grids still while typing. |
| Settings and help | The koala nods to a sound preview. The capybara points to the selected example. Closing either panel restores focus. The match clock continues. |
| Results | The actual winner lifts a trophy and the other animal claps. Joint winners share the podium. Show rematch acceptance immediately. |

Prepare separate hand-drawn poses or rigged character parts for eyes, ears, paws and tails. Use short gestures lasting 300–800 ms and occasional blinks. Pause when the page is hidden. Reduce motion overrides animal animations and replaces movement with still poses, text and checkmarks. Support keyboard navigation, visible focus and optional letter symbols for colour-independent feedback. Aim for 44 px controls on phones, with the whole miniature board as a tap target.

## 5. Technical architecture

### What runs where

| Part | Choice | Responsibility |
|---|---|---|
| Desktop and mobile web app | React, TypeScript, Vite, Tailwind CSS and shadcn/ui | Screens, accessible forms, preferences, private drafts, keyboard and animations |
| Live game service | Node.js, TypeScript and Socket.IO | Rooms, guest seats, turn order, clock, votes, validation, scoring and reconnects |
| Game rules | Pure TypeScript functions on the server | Grade a guess, calculate new discoveries, apply the turn and decide results. Test without a browser. |
| Persistent storage | SQLite locally or PostgreSQL via DATABASE_URL | Match snapshots, player seats, moves, scoring history, votes and results |
| Animal art and motion | Original clay character sprites, CSS keyframes and vector icons | Load the chosen animals first. Keep presentation independent of game timing. |

### Follow one guess from phone to opponent

1. The phone sends its selected grid, guess, turn number and a unique action ID. The server identifies the player from the guest session.
2. The server verifies the room, turn, deadline, dictionary, grid and previous guesses. The four secret words remain server-side until their grids close.
3. On one server, queue actions per room, reject stale actions, grade the word, credit the player, advance the turn and save the whole room in one atomic database write. A repeated action ID returns the original outcome without a second award.
4. Send both players the same numbered public update with the row, feedback, point breakdown, next player and deadline. Each device redraws its own selected keyboard. A missed update triggers a fresh snapshot.

### Keep players independent from grids

| Record | What it holds |
|---|---|
| Room and seats | Unique room code, host, capacity, ordered guest IDs, names, animals, ready and connection status |
| Match | Four grid IDs, starter, current seat, turn number, deadline, version and status |
| Grid | Its private answer, up to six rows, discovered positions, known letter counts and outcome. No player owner. |
| Move | Grid, turn, submitting seat, guess or skip, colours, discovery points, bonus and penalty |
| Vote | Target grid, eligible seats, responses, expiry and cooldown |
| Result | Final scores, solved counts, green discoveries, winners and rematch requests |

Start with two seats enabled. Use a list for seats and a separate fixed set of four grids. Future three- and four-player rooms extend the scoreboard and voting denominator. Turn order cycles through eligible seats. The grid count and scoring rules stay unchanged.

### Room and recovery decisions

- One six-character invitation code, link and QR lead to the same room. The server issues a separate private guest session to reclaim a seat. Invitation codes alone cannot reclaim another player's seat.
- Pick four distinct answers from a curated common-word list. Validate guesses against a broader English dictionary. Exclude the previous match's four answers on a rematch.
- The server owns deadlines. On refresh, restore the same seat, scores, boards and remaining time. Reserve a disconnected seat for 60 seconds while the clock continues. After that, a disconnected player forfeits. An explicit confirmed departure forfeits immediately.
- Transfer hosting to the next connected seat. If only one player remains after forfeits, award a forfeit win. If everyone disconnects, allow recovery first, then abandon the match without a winner if nobody returns.
- Start with one game service instance. On restart, recover saved matches and resolve expired turns once. Keep database credentials out of the web app. Store local theme, sound and accessibility preferences on the device.

### Checks before release

- Play from two devices. Both players must be able to use Grid 2 consecutively or switch to any other open grid. Check keyboard colours after every switch.
- Confirm that the same guess on two different grids earns independent feedback. Test duplicate letters, a final-row win, an exhausted grid and a tied match.
- Try a rejected vote, unanimous vote, late vote and a solve during voting. Only the targeted grid may close.
- Test double Enter, two tabs, an action at timeout, refresh, reconnection and a service restart. No duplicate turns or points.
- Check narrow phones, desktop, both themes, keyboard-only play and reduced motion. Verify the four horizontal grids and larger mobile input are readable.
- Simulate three and four seats before enabling those room sizes. Check vote totals, turn rotation and equal access to all grids.



## [Solo layout](Word-Rivals-Mockups/08-solo.png)

Play Solo opens one board with five columns and six rows. The timer measures elapsed time without a deadline. A correct guess builds your streak. Six misses or confirming Give up reveals the word and resets the streak. Play again starts a fresh puzzle. Multiplayer scoring and turn rules apply only in rooms.
