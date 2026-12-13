# BRACKISH — what the day was worth

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Junior-Coding-ID/brackish/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Junior-Coding-ID/brackish/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

One brackish creek, one evening: **17:00 to 19:00**, compressed into three
minutes. You fish from a dock into three strata — Surface, the golden
**Salt Line** where creek meets sea, and Deep Mud — and every fish you land
is written into the ledger on the right. Close the book at a gross
**DAY VALUE of 350** or better.

Spending cash on gear never lowers the worth of the day. That is the whole
game: the ledger judges what the day was worth, not what is left in your
pocket.

## Play

Open `game/index.html` in a desktop browser. No build, no network, no
dependencies — it runs from `file://`. Add `?seed=N` for a deterministic
evening.

| Input | Action |
|---|---|
| Mouse | Aim the cast (460–1120px of creek) |
| Hold LMB / Space, release | Charge and cast |
| W / S (or ↑ / ↓) | Work the jig shallower / deeper while it sinks |
| Click / Space on **HOOK NOW!** | Set the hook (0.75s window) |
| Hold LMB / Space | Reel — tension climbs |
| Release | Ease off — mandatory through a **SURGE** |
| Tab / B / L | Ledger LOG / SHOP tabs |
| 1 / 2 | Buy Braided Line (60) / Glow Jig (90) |
| R | Fish another evening |

## The evening

- **Six species, priced by stratum.** Mullet 20 and Drum 32 cruise the
  Surface; Catfish 40 and Flounder 52 root in the Deep Mud; Amber Jack 68
  and the great Tarpon 96 run the Salt Line. Where your jig hangs decides
  what can bite.
- **The fight is a tension budget.** Hold to reel and tension climbs;
  the safe zone (35–72, or 26–78 on braided line) reels at full rate.
  Pin it at 100 and the line snaps; let it go slack at 0 and the hook
  slips. Every few seconds the fish **SURGE**s — holding through one is
  how lines die.
- **Two shop decisions.** *Braided Line* (60) widens the safe zone, reels
  22% faster, and turns your line gold. *Glow Jig* (90) stretches the
  hook window to 1.05s and pulls Salt Line fish to your jig 1.8× as often.
- **LAST FISH grace.** If 19:00 falls while a fish is on, the clock waits.
  Land it or lose it, then the ledger closes: **WHAT THE DAY WAS WORTH**.

A clean evening — Mullet, Drum, Catfish, Amber Jack, Tarpon, Flounder,
Drum, Amber Jack — closes at **408**, with both upgrades bought and 258
cash still in hand. The headless tests replay exactly that book.

## Screenshots

Four real renders of the game engine (`?scene=1..4` poses each moment
through the same sim and renderer): the Tarpon fight on the Salt Line at
17:56, the +96 landing card at 18:02, HOOK NOW over the shop at 18:32,
and the closed ledger at 19:00.

## Build / verify

```sh
node tests/sim.test.js                       # headless sim + economy tests
mkdir -p out-test
MAKEFUN_OUTPUT_DIR=out-test node main.ts     # writes out-test/dossier.json
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` via the vendored `vendor/makefun-game.ts` under the
scorer's caps.

## Layout

```
game/index.html     page shell
game/style.css      letterbox
game/src/config.js  species, strata, shop, fight tuning, palette
game/src/sim.js     state machine: IDLE→CASTING→SINKING→BITE→FIGHT→LANDING→MODAL
game/src/render.js  one-canvas painter: sky, strata, fish, ledger, modal
game/src/main.js    boot + keyboard/mouse input
tests/sim.test.js   headless tests driving the real sim
main.ts             entry builder (dossier)
vendor/             make.fun game library, unchanged
screenshots/        4 renders, 1600×900
```

MIT licensed — see `LICENSE`.
