# Minesweeper-Endloswelt

Begriffe für das endlose, prozedural erzeugte Minesweeper-Spiel und seine Sektorregeln.

## Sprache

**Minenwelt**:
Das unendliche zweidimensionale Raster, in dem gespielt wird. Eine Minenwelt wird durch einen Seed und eine unterstützte Welterzeugungs-Version reproduzierbar festgelegt.
_Avoid_: Spielfeld, Karte

**Zelle**:
Ein einzelnes Feld der Minenwelt, das entweder sicher ist oder eine Mine enthält.
_Avoid_: Kachel

**Sektor**:
Ein Bereich aus 10×10 Zellen innerhalb der Minenwelt.
_Avoid_: Chunk, Region

**Seed**:
Ein Wert, der zusammen mit der Welterzeugungs-Version die Minenverteilung einer Minenwelt reproduzierbar festlegt.
_Avoid_: Weltcode

**Welterzeugungs-Version**:
Die Version der Regeln, nach denen Minenpositionen aus einem Seed bestimmt werden; eine gespeicherte Minenwelt ist nur mit einer unterstützten Version spielbar.
_Avoid_: Spielstandversion

**Minendichte**:
Die Wahrscheinlichkeit, mit der eine Zelle eine Mine enthält. Sie steigt mit der Entfernung vom Startsektor.
_Avoid_: Schwierigkeitsstufe

**Nachbarsektor**:
Einer der acht Sektoren, die einen Sektor kanten- oder diagonalseitig berühren.
_Avoid_: angrenzender Sektor (wenn Diagonalen nicht mitgemeint sind)

**Gelöster Sektor**:
Ein Sektor, in dem alle sicheren Zellen aufgedeckt sind; Minenflaggen sind dafür nicht erforderlich. Ein gelöster Sektor kann nicht mehr bearbeitet werden.
_Avoid_: abgeschlossener Sektor

**Minentreffer**:
Das Aufdecken einer Mine. Der Minentreffer sperrt den Sektor, in dem die Mine liegt.
_Avoid_: Verlust, Game-over

**Gesperrter Sektor**:
Ein Sektor nach einem Minentreffer, in dem bereits aufgedeckte Zellen sichtbar bleiben und manuelle Aufdeck- und Markieraktionen gesperrt sind. Eine laufende Kaskadenaufdeckung darf dort weiterhin die zugehörigen Null-Zellen und angrenzenden sicheren Zahlen aufdecken; freigeschaltet wird der Sektor, sobald mindestens sechs seiner acht Nachbarsektoren gelöst sind.
_Avoid_: verlorener Sektor

**Null-Zellen-Cluster**:
Eine Gruppe aus höchstens 250 Null-Zellen, die über eine Kette von Zellen verbunden sind, welche sich horizontal, vertikal oder diagonal berühren; die Verbindung kann Sektorgrenzen überschreiten.
_Avoid_: Nullbereich

**Kaskadenaufdeckung**:
Das automatische Aufdecken eines vollständigen Null-Zellen-Clusters und der direkt angrenzenden sicheren Zahlenzellen, ausgelöst durch das Aufdecken einer Null-Zelle.
_Avoid_: Flood-fill (in der UI)
