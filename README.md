# Sweepless

Eine lokal startbare Minesweeper-Endloswelt mit einem garantiert sicheren ersten Zug.

## Steuerung

- Zellen per Klick oder Tippen aufdecken; der erste Zug bleibt sicher.
- Mit Rechtsklick oder langem Drücken eine verdeckte Zelle markieren oder die Markierung entfernen.
- Mit Mausziehen oder Wischen die Welt verschieben; Mausrad und Pinch-Gesten ändern den Zoom.
- Mit den Pfeiltasten zwischen Zellen navigieren, auch über Sektorgrenzen. Enter oder Leertaste deckt auf, `F` markiert.

## Entwicklung

Voraussetzung ist Node.js 20.9 oder neuer.

```sh
npm ci
npm run dev
```

Die App ist anschließend unter http://localhost:3000 erreichbar.

## Browser-E2E

Playwright prüft Zellaktionen und Navigation über die sichtbare Oberfläche in Desktop- und Mobil-Browsern:

```sh
npx playwright install chromium
npm run test:e2e
```
