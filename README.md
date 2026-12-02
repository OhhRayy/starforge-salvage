# STARFORGE SALVAGE — best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/OhhRayy/starforge-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/OhhRayy/starforge-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original 2D canvas arcade game: fly the salvage skiff **Kestrel** through an endless
void swarm. One rule, learned in ten seconds — salvage the cores, don't get touched —
and a hundred waves to master: five enemy kinds with different behaviours, a combo
multiplier that pays for risk, graze bonuses, close-kill doubles, power-up drops, and a
forge between waves where scrap buys damage, multishot, hull and dash upgrades.

- **5 enemy kinds** — Drifter (chaser), Weaver (sine), Splitter (splits in two),
  Lancer (ranged sniper), Bulwark (boss every 5th wave, radial bullet rings)
- **Progression** — score + combo multiplier (up to x8) + scrap + forge upgrades +
  power-ups (shield, rapid fire, magnet, repair, overdrive) + 3 hull lives
- **Feel** — phase dash with i-frames, particles, screen shake, floating score text,
  synthesized WebAudio sound and a bass pulse; instant restart with **R**
- **Complete HUD** — score on top, hull hearts top-left, wave number top-right,
  wave progress bar, combo meter, power-up timers, and a game-over screen with the
  final score and the reason the hull was lost

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome
(no network requests, everything is local):

```
WASD / arrows — fly      MOUSE — aim      HOLD CLICK / SPACE — fire
SHIFT / RIGHT-CLICK — phase dash      P — pause      M — mute      R — restart
```

Screenshot scenes (deterministic, same seed → same frame): `?shot=title`,
`?shot=cover`, `?shot=wave`, `?shot=over`.

## Layout

```
main.ts            hands game/ + screenshots/ to /output with a dossier.json
vendor/            makefun-game.ts (kit copy, unchanged)
game/
  index.html       page shell
  style.css        page around the canvas
  src/config.js    tuning, enemy roster, waves, upgrades
  src/audio.js     synthesized WebAudio sounds + bass pulse
  src/particles.js sparks, floating text, screen shake
  src/enemies.js   the five enemy kinds: movement, shooting, splitting
  src/player.js    the skiff: movement, dash, firing, power-up timers
  src/waves.js     wave composition, spawn queue, forge upgrades
  src/world.js     one fixed step: combat, scoring, pickups, death
  src/render.js    parallax void, entities, HUD, title/forge/game-over
  src/shots.js     screenshot staging via a real autopilot
  src/main.js      canvas, input, frame loop, ?shot= mode
screenshots/      4 real renders of the game's own code
```
