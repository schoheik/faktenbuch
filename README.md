# Faktenbuch

Ein wachsendes HTML-Faktenbuch zu aktuellen politischen Themen: Klimaschutz, Umweltschutz, Gesellschaft (z. B. Geschlechtergerechtigkeit) und Gesundheit (Gesundheitssysteme im internationalen Vergleich). Die Texte sind in einfacher Sprache gehalten; Zahlen und Zusammenhänge werden nach Möglichkeit mit Schaubildern und Grafiken erklärt.

## Aufbau

```
index.html                        Startseite: durchsuchbare Liste aller Fragen mit Hashtags
assets/style.css                  Gemeinsames Layout
assets/question-search.js         Suche und Hashtag-Filter für die Fragenliste
assets/sort-table.js              Sortierbare Datentabelle (Spalte rückt an Position 2)
assets/scatter-plot.js            Interaktive Diagramme mit Spalten-Dropdowns (Punkte und Balken)
assets/health-compare.js          Sortierbare 20-Länder-Tabelle, Gruppenfilter und zwei interaktive Diagramme (Gesundheit)
themen/                           Themenseiten (Zusammenfassung für Leser*innen)
  klimaschutz/                    Klimaschutz-Übersicht mit zwei gleichrangigen Unterseiten
    index.html                    Übersicht
    landwirtschaft.html           Agrarfläche und Tierhaltung
    lebensmittel-vergleich.html   Sortierbare Tabelle + Punkte- und Balkendiagramm
  umweltschutz.html
  geschlechtergerechtigkeit.html
  gesundheit.html                 Gesundheitssysteme im Vergleich: Ranking, Versorgung, Selbstzahlungen
recherche/                        Recherche-Notizen und Belege
  index.html                      Übersicht und Arbeitsregeln
  klimaschutz.html                Fragen, Studien, Auswertung
  umweltschutz.html
  geschlechtergerechtigkeit.html
  gesundheit.html                 Frage, Quellen, Datenaufbereitung, Grenzen, Quelleneinordnung
  artikel/                        Gespeicherte wissenschaftliche Artikel, PDFs und Datendateien + Liste
```

Die Gesundheitsseite vergleicht 20 Länder – zwölf Industrienationen (die zehn Länder von Mirror, Mirror 2024 plus Japan und Südkorea) und acht Schwellen- und Entwicklungsländer – anhand von UHC-Index 2023, Selbstzahlungsanteil (Out-of-Pocket in Prozent der Gesundheitsausgaben, Jahr 2023 oder 2024) und Mirror-Mirror-Gesamtrang 2024. Wichtig: „Selbst zahlen“ ist dort als Ausgabenanteil definiert, nicht als Anteil der Behandlungen mit Zuzahlung.

## Ablauf einer Rechercheaufgabe (Anleitung für die KI)

Eine Rechercheaufgabe nennt Thema, konkrete Frage und gewünschten Umfang (z. B. „Klimaschutz: Wie groß ist der Anteil der Landwirtschaft an den Emissionen in Deutschland? Mit zwei Studien und einem Balkendiagramm.“). Die Recherche folgt diesen Schritten:

1. **Frage klären:** Prüfen, ob die Fragestellung unklar oder nicht eindeutig definiert ist. Fehlende Zusammenhänge nachfragen – zum Beispiel nach dem geografischen, kulturellen oder historischen Kontext, falls er nicht aus der Frage hervorgeht. Die geklärte Frage samt kurzem Kontext (räumlich, zeitlich, sachlich) auf der Startseite (`.question-context`), der Themenseite (`.scope-note`) und der Recherche-Seite festhalten.
2. **Quellen suchen:** Vor allem wissenschaftliche Artikel und Berichte von Fachstellen nutzen; Autor*innen, Jahr, Methode und Grenzen prüfen. Die Quellen nach ihrem Kontext ordnen (z. B. Art, Region, Zeitraum) und bewerten, wie relevant sie zur Beantwortung der Frage sind. Diese Einordnung am Ende der Rechercheergebnisse als Tabelle „Quelleneinordnung“ dokumentieren (Quelle, Kontext, Relevanz, Rolle in der Antwort).
3. **Ergebnisse festhalten:** Quellendaten ablegen. Artikel unter `recherche/artikel/` speichern (Dateiname `JAHR_Kurzthema_Autor.pdf`) und in `recherche/artikel/index.html` mit Zitation und Kernaussage eintragen; bei kostenpflichtigen Quellen DOI/Link und Zitation statt PDF. In `recherche/<thema>.html` Frage, Quellen, Kernaussagen, Zahlen, Methodengrenzen und die Quelleneinordnung festhalten.
4. **Ergebnisse zusammenfassen:** Die Antwort auf die Frage in einfacher, klar verständlicher Sprache zusammenfassen (kurze Sätze, bekannte Wörter, Fachbegriffe kurz erklären). Bei Zahlenwerten, Statistiken oder besonders relevanten Sätzen und Fakten die Quelle **inklusive der Position des Fakts in der Quelle** verlinken (z. B. Seite, Abschnitt oder Tabelle; bei lokalen PDFs als `datei.pdf#page=N`). Grafiken und Schaubilder nutzen, um das Ergebnis verständlich darzustellen; jede Grafik bekommt Beschreibung und Quellenangabe. Die Zusammenfassung steht auf der Themenseite in `themen/` und verlinkt auf die Recherche-Seite und die Quellen.
5. **Frage auf der Startseite eintragen:** Die Frage in der Liste in `index.html` ergänzen – mit Hashtags (`data-tag`), einem Suchtext (`data-tags`), einem kurzen Kontext und dem Link zur Themenseite. Die Suche funktioniert ohne Server direkt im Browser.

## Gestaltungsregeln

- Einfache Sprache: kurze Sätze, bekannte Wörter, Fachbegriffe kurz erklären.
- Keine Zahlen ohne Quelle, Jahr und Fundstelle (Seite, Abschnitt oder Tabelle); Unsicherheiten benennen.
- Jede Recherche endet mit einer Quelleneinordnung nach Kontext und Relevanz.
- Grafiken nur dort, wo sie wirklich etwas klarer machen; jede Grafik bekommt Beschreibung und Quellenangabe.
- Medienbruchfrei: Die Seiten funktionieren direkt im Browser, ohne Server oder Build-Schritt.
