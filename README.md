# Emberfall Banner — a turn-based tactics tale in three battles

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xylo182/turn-based-tactics-13dec/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xylo182/turn-based-tactics-13dec/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
It plays offline in a desktop browser from static files — no build step, no network,
all art and sound drawn and synthesized in code.

## The game

Five heroes — Banner Knight, Ember Lancer, Thorn Archer, Cinder Mage and Dawn Cleric —
carry a stolen banner home through three battles, each with its own palette, terrain
and objective: the Cinderwood Crossing, the Hills of the Fallen Bell, and the
Emberfall Gate, where Warlord Vess waits.

- **Grid tactics with real terrain** — Cinderwood grants cover (+1 def, 20% evade),
  Ashen Hills extend weapon range, Glasswater is impassable, the Banner Keep heals
  and fortifies whoever holds it, and movement pays terrain costs.
- **Enemy intents on the board** — a dashed red arrow names exactly who each foe will
  strike next phase. Move out of the way, bait the blow, or strike first.
- **Forecast before you commit** — hovering a foe shows damage, hit %, crit %,
  the defender's terrain, and the counterattack you would eat. No blind swings.
- **Turn-order ribbon** — every unit by speed, acted units dimmed, round counter.
- **Classes that combine** — the lancer's reach, the archer's 2–3 range (4 from a
  hill), the mage's heavy bolts, the cleric's Mend, the knight's wall of defense.
- **Enemy AI that plays to win** — foes pick the tile and target with the best
  expected damage, chase kills, avoid bad counters, and advance through cover.
- Battle log, floating damage, crit bursts, drifting embers, synthesized sound,
  win/lose screens with a full campaign tally. Mouse + keyboard (E end turn,
  Tab next hero, Esc cancel).

## Run it

Serve `game/` with any static server and open `index.html`, or from the repo root:

```
node serve.ts   # then open http://localhost:8080
```

`main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library.
