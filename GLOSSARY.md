# Minesweeper-Endloswelt

Begriffe für das endlose, prozedural erzeugte Minesweeper-Spiel und seine Sektorregeln.

## Sprache

**Minenwelt**:
Das unendliche zweidimensionale Raster, in dem gespielt wird. Eine Minenwelt wird durch einen Seed reproduzierbar festgelegt.
_Avoid_: Spielfeld, Karte

**Zelle**:
Ein einzelnes Feld der Minenwelt, das entweder sicher ist oder eine Mine enthält.
_Avoid_: Kachel

**Sektor**:
Ein Bereich aus 10×10 Zellen innerhalb der Minenwelt.
_Avoid_: Chunk, Region

**Seed**:
Ein Wert, der die prozedurale Minenverteilung einer Minenwelt reproduzierbar festlegt.
_Avoid_: Weltcode

**Minendichte**:
Die Wahrscheinlichkeit, mit der eine Zelle eine Mine enthält. Sie steigt mit der Entfernung vom Startsektor.
_Avoid_: Schwierigkeitsstufe

**Nachbarsektor**:
Einer der acht Sektoren, die einen Sektor kanten- oder diagonalseitig berühren.
_Avoid_: angrenzender Sektor (wenn Diagonalen nicht mitgemeint sind)

**Gelöster Sektor**:
Ein Sektor, in dem alle sicheren Zellen aufgedeckt sind. Flaggen sind dafür nicht erforderlich.
_Avoid_: abgeschlossener Sektor

**Minentreffer**:
Das Aufdecken einer Mine. Der Minentreffer sperrt den Sektor, in dem die Mine liegt.
_Avoid_: Verlust, Game-over

**Gesperrter Sektor**:
Ein Sektor nach einem Minentreffer, in dem Zellen sichtbar bleiben, aber nicht mehr aufgedeckt oder markiert werden können. Er wird freigeschaltet, sobald mindestens sechs seiner acht Nachbarsektoren gelöst sind.
_Avoid_: verlorener Sektor

**Kaskadenaufdeckung**:
Das automatische Aufdecken zusammenhängender sicherer Zellen, das durch das Aufdecken eines leeren Feldes ausgelöst wird. Sie kann Sektorgrenzen überschreiten, deckt pro Klick lokal höchstens 100 zusammenhängende Null-Zellen synchron auf und zeigt direkt angrenzende Zahlenzellen einmalig mit auf.
_Avoid_: Flood-fill (in der UI)
