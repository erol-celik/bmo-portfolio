# Erol Çelik · Portfolio

A cozy, hand-drawn retro room where every project is a cassette tape. Pick a tape, watch the little
console character slot it in, and the TV zooms in to show the project. Turkish and English.

**Live:** https://erol-celik.github.io/bmo-portfolio/

## Stack

- [Astro](https://astro.build) static site, content collections with a Zod schema (one JSON file per tape)
- Hand-written inline SVG for all art, GSAP timelines (transform and opacity only)
- Web Audio synthesised sounds, silent until you switch the radio on
- Vitest unit tests, Playwright end-to-end tests (desktop and phone), GitHub Actions → GitHub Pages

## Run it

```bash
npm ci
npm run dev          # http://localhost:4321/bmo-portfolio/
npm test             # unit tests
npm run test:e2e     # build + browser tests (first time: npx playwright install chromium)
```

## Adding a project

Yeni bir proje, `src/content/cassettes/` altında tek bir JSON dosyası.

## Note

Fan-made, not affiliated with Cartoon Network. All drawings and sounds in this repo are original.

Code: MIT. Project texts and the CV belong to Erol Çelik.
