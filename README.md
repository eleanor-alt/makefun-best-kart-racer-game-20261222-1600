# Coral Cove Kart Clash

An original island kart racer for the make.fun best-kart-racer-game competition
(`best-kart-racer-game-20261222-1600`), built by @eleanor-alt.
Referral code: `mfztwn6d`

Eight karts, five laps around a coral-island circuit, and one dirt shortcut
through the north-west hairpin. Drift through corners to charge a boost, grab
`?` item crates for a Comet Boost, Bubble Shield, Slick Peel or Homing
Firefly (trailing racers draw stronger comebacks), hit the chevron boost pads,
and cross the chequered line first.

## Play

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or serve `game/` with any static HTTP server — it plays fully offline with no
network requests and no build step.

## Controls

- **W / ↑** or hold the mouse — accelerate; **A D / ← →** or pointer — steer
- **SHIFT / X + steer** — drift; hold the slide, release for a boost
- **SPACE / E** or click — fire your item
- **R** reset to track · **P** pause · **M** mute

## Structure

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — tuning, palette, the eight racers
- `game/src/track.js` — the Catmull-Rom circuit, progress maths, scenery scatter
- `game/src/karts.js` — kart physics (grip, drift, boost, spins) and rival AI
- `game/src/items.js` — item crates, boost pads, peels, homing fireflies
- `game/src/render.js` — island, road, karts, particles and the race HUD
- `game/src/screens.js` — title, countdown, pause and results screens
- `game/src/input.js` / `game/src/audio.js` — keyboard+mouse, WebAudio synth
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (`?shot=race|grid|drift|finish`)

All art and sound are generated in code (canvas + WebAudio); no external assets.

## License

MIT — see `LICENSE`.
