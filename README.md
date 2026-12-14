# Sweepless

Eine lokal startbare Minesweeper-Endloswelt mit einem garantiert sicheren ersten Zug. Minentreffer sperren nur den betroffenen Sektor: Sobald sechs seiner acht Nachbarsektoren gelöst sind, wird er automatisch freigeschaltet.

Die Minenwelt füllt den Bildschirm. Die Kamera startet in der Mitte von Sektor 0,0 und rendert sichtbare Zellen mit kleinem Randpuffer dynamisch; dezente Linien markieren 10×10-Sektorgrenzen.

## Steuerung

- Zellen per Klick oder Tippen aufdecken; der erste Zug bleibt sicher.
- Mit Rechtsklick oder langem Drücken eine verdeckte Zelle markieren oder die Markierung entfernen.
- Ein gelöster Sektor hat alle sicheren Zellen aufgedeckt; Markierungen sind nicht erforderlich. Gesperrte Sektoren bleiben sichtbar und navigierbar, ihre Zellaktionen sind deaktiviert.
- Die Erkundungsstatistik zählt gelöste Sektoren, aufgedeckte Zellen und Minentreffer. Der Freischaltstatus markiert alle acht Kanten- und Diagonalnachbarn.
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
