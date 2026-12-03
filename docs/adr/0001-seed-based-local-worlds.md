# Seed-basierte lokale Spielwelten

Die erste Version erzeugt jede Minenwelt reproduzierbar aus einem Seed und speichert genau einen aktiven Spielstand lokal im Browser; Konten und Serverfunktionen bleiben außerhalb des Umfangs. Next.js und TypeScript werden als Framework gewählt, ohne die Spielmechanik an einen Server zu binden: Das hält das Spiel ohne Backend nutzbar und lässt spätere Serverfunktionen offen. Ein geteilter Seed reproduziert die Minenwelt, nicht den lokalen Spielfortschritt.
