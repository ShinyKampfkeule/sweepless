# Sweepless

Eine lokal startbare Minesweeper-Endloswelt mit einem garantiert sicheren ersten Zug.

## Entwicklung

Voraussetzung ist Node.js 20.9 oder neuer.

```sh
npm ci
npm run dev
```

Die App ist anschließend unter http://localhost:3000 erreichbar.

## Browser-E2E

Playwright testet den ersten Aufdeckzug im Desktop- und Mobil-Viewport:

```sh
npx playwright install chromium
npm run test:e2e
```
