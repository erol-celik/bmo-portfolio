<div align="center">

# Erol Çelik · Portfolio

**A cozy, hand-drawn retro room where every project is a cassette tape.**

[**▶ Open the room**](https://erol-celik.github.io/bmo-portfolio/) · [Türkçe](README.tr.md)

<img src="docs/images/room.png" alt="The room: a cork board, a TV on a dresser, a radio, a small console character and a pile of cassette tapes on the rug" width="860">

</div>

## What it is

My portfolio, built as a small interactive scene instead of a page of cards. Pick a tape from the
rug and a hologram shows a one-line summary. Press **PLAY** and the little console character stands
up, slots the tape in and the camera zooms into the TV, where the full project plays: what it
does, how I built it, the stack, my role and the links. The cork board on the wall holds my photo, an
about note, contacts and the CVs (academic and general, in both languages). The
dresser under the TV has two drawers: one with my certificates, one with an internship logbook.

| Pick a tape | Watch it on the TV | On a phone |
|---|---|---|
| <img src="docs/images/hologram.png" alt="Hologram preview of a tape" width="280"> | <img src="docs/images/tv.png" alt="A project shown on the CRT screen" width="280"> | <img src="docs/images/phone.png" alt="The same room in portrait" width="120"> |

- **Two languages.** Turkish and English, picked from the browser and switchable from the wall.
- **Drawers.** Certificates in a folder and a stitched internship logbook with tabs, photos and links to the related tapes.
- **Tape crate.** The rug holds at most twelve tapes; the rest wait in the crate under the radio and play from there.
- **Playable tape.** The PortGame tape runs the actual game inside the TV on desktop.
- **Phone layout.** The same room re-arranged in portrait; the phone's back button steps back one layer.
- **Quiet by default.** The room's sounds are synthesised with Web Audio and nothing plays until you say yes on the radio.
- **Accessible.** Keyboard and screen-reader friendly, and it respects reduced-motion settings.

## How it's built

| | |
|---|---|
| Site | [Astro](https://astro.build) static site, TypeScript, deployed to GitHub Pages |
| Art | Hand-written inline SVG: one scene, two layouts (landscape and portrait) |
| Motion | GSAP timelines that only move transform and opacity, plus a small scene state machine with browser history and `?tape=` deep links |
| Content | One JSON file per tape, certificate and logbook page, validated by Zod schemas; a missing translation fails the build |
| Sound | Web Audio synthesis; only the embedded game uses audio files |
| Tests | Vitest (schema, state machine, layout, content rules) and Playwright on desktop and a phone profile |
| CI | GitHub Actions: tests, type check, build and browser tests on every push, then deploy |

```
src/content/cassettes/<slug>.json   one tape = one file (text in TR + EN, tech, links, media)
src/content/profile/profile.json    the cork board papers
src/components/scene/               the room, drawn in SVG
src/scripts/                        state machine, animations, audio
tests/                              unit and end-to-end tests
```

## Run it locally

You need Node.js 22.23.4 or newer.

```bash
git clone https://github.com/erol-celik/bmo-portfolio.git
cd bmo-portfolio
npm ci
npm run dev        # http://localhost:4321/bmo-portfolio/
npm test           # unit tests
npm run test:e2e   # build + browser tests (first time: npx playwright install chromium)
```

## Adding a project

A new project is a new JSON file in `src/content/cassettes/`; the room lays out any number of tapes on
its own and never needs scene code changes. The fields are defined in
[`src/content/schema.ts`](src/content/schema.ts), and `tests/unit/content-rules.test.ts` checks the content rules.

## Credits

Fan-made, not affiliated with Cartoon Network. Every drawing and sound in this repo is original.

Code is MIT licensed, except the game in `public/games/portgame/`. The game, the project texts and the CV belong to Erol Çelik; all rights reserved.
