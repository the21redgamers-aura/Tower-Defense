# Crown of the Astral Keep

A 2D fantasy tower defense game for the browser, built with TypeScript, Vite and HTML5 Canvas.
It ships zero image or audio files: every sprite is drawn procedurally and every sound is synthesized with Web Audio.

## Play

```bash
npm install
npm run dev
```

## Features

- 6 campaign maps in three modes: Road, Open-Field (enemies path around your towers; you can never fully block them) and Hybrid.
- Apprentice, Veteran and Archmage difficulties, plus Endless with stacking mutators.
- 4 starter towers with 5-tier paths and 4 advanced towers with dual A/B specializations (4-2 or 2-4, never 3-3).
- One Ascendant Champion per battle (350g, Tier 3+): levels 1-10 with two active abilities.
- 10 enemy archetypes and 3 named bosses, a Codex/Bestiary, and an Astral Skill Tree with free respec.
- Versioned, corruption-proof saves in localStorage.

## Controls

| Key | Action |
| --- | --- |
| Space | Pause / resume |
| 1 / 2 / 3 | Game speed |
| Q / W | Champion abilities |
| U | Upgrade selected tower |
| Backspace / Delete | Sell selected tower |
| N | Call next wave early (bonus gold) |
| Esc | Deselect, or open the pause menu |
| Shift+click | Keep building the same tower |

On touch screens, tap a tile once to preview a placement and tap it again to build.

## Development

```bash
npm run verify   # typecheck, lint, unit + headless tests, build
npm run e2e      # Playwright smoke test against the production build
```

The simulation in `src/engine` is deterministic (fixed 60 Hz timestep, seeded RNG) and has no DOM dependencies, so the tests play whole matches headlessly.
