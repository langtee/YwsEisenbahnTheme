# Live-Gang Redesign Eisenbahn-Shop (YwsEisenbahnTheme 1.0.0)

Für mStudio: Shopware 6.7.17.1, PHP 8.4, ohne DDEV. Shop-Ordner: `~/html/puppen-kunterbunt`
(dort liegen alle drei Verkaufskanäle). Nur das Theme, **nicht** die Lagerplatz-App.

**So gehst du vor:** immer nur einen Block einfügen, Ausgabe mit „Erwartet“ vergleichen.
Passt etwas nicht: **STOPP**, nichts weiter ausführen, Ausgabe in den Chat.
Jeder Block setzt seine Variablen selbst, eine neue SSH-Sitzung schadet also nicht.
Ruhige Uhrzeit wählen; ab Schritt 7 sehen Kunden das neue Aussehen.

## 0. Paket hochladen (auf dem Mac)

`<ssh-ziel>` ist der SSH-Zugang aus mStudio.

```bash
cd ~/projekte/YwsEisenbahnTheme/paket && ssh <ssh-ziel> 'mkdir -p ~/yws-livegang && test ! -e ~/yws-livegang/1.0.0' && scp -r 1.0.0 <ssh-ziel>:yws-livegang/
```

Erwartet: sechs Dateien werden übertragen. Abbruch: Ordner gibt es schon oder Übertragung bricht ab.

## 1. Vorprüfung (liest nur)

<!-- probe:1 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0
(cd $A && sha256sum -c SHA256SUMS)
php $A/werkzeug.php pruefen
(cd custom/plugins && sha256sum -c --quiet $A/alte-themes.sha256 && echo "Alte Themes: Inhalt unverändert")
echo "Dateien in den alten Themes: $(find custom/plugins/Eisenbahn custom/plugins/Kunterbunt custom/plugins/Modellautos -type f | wc -l) (erwartet: $(wc -l < $A/alte-themes.sha256))"
```

Erwartet:
- viermal `OK` bei den Prüfsummen,
- `Shopware 6.7.17.1 | PHP 8.4.…`,
- beim Kanal Eisenbahn das Theme `Eisenbahn`, `Kanal Eisenbahn eindeutig: ja`,
- alle acht Kategorien `ja | ja | ja`, alle festen Eigenschaften vorhanden,
- mindestens 2 GB frei,
- `custom/plugins/YwsEisenbahnTheme: noch nicht vorhanden`,
- `Alte Themes: Inhalt unverändert` und gleiche Dateizahl.

Notieren: ob `SwagPayPal` aktiv ist, welche Sortierungen „Verfügbar“ noch nicht haben, ob die drei
Filter-Eigenschaften filterbar sind.

**STOPP**, wenn: andere Versionen, eine Kategorie `FEHLT` oder `NEIN`, weniger als 2 GB frei oder die
alten Themes abweichen (dann wurde live seit dem 24.12. etwas geändert, das zuerst angesehen werden muss).

## 2. Sicherung

Zusätzlich vorher in mStudio eine Projektsicherung anlegen.

<!-- probe:2 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0 && S=~/yws-livegang/sicherung-$(date +%Y%m%d-%H%M)
mkdir "$S" && chmod 700 "$S" \
 && php $A/werkzeug.php sichern "$S/datenbank.sql.gz" \
 && tar -czf "$S/plugins.tar.gz" custom/plugins && echo "Plugin-Ordner gesichert: $(tar -tzf "$S/plugins.tar.gz" | wc -l) Einträge" \
 && php $A/werkzeug.php stand | tee "$S/themes-vorher.txt" && echo "Sicherung liegt in $S"
```

Erwartet: `Datenbank gesichert: … vollständig.`, die Zahl der Einträge, je Kanal eine Zeile, am Ende
der Ordnername. **STOPP** bei jeder Abbruch- oder Fehlermeldung. Die Sicherung enthält Kundendaten:
nicht herunterladen und weitergeben, nach erfolgreichem Live-Gang löschen.

## 3. Dateien

<!-- probe:3 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0
test ! -e custom/plugins/YwsEisenbahnTheme && unzip -n -q $A/YwsEisenbahnTheme-1.0.0.zip -d custom/plugins \
 && echo "Entpackt: $(find custom/plugins/YwsEisenbahnTheme -type f | wc -l) Dateien" || echo "STOPP"
```

Erwartet: `Entpackt: 61 Dateien`. **STOPP** bei `STOPP`.

## 4. Plugin installieren und aktivieren

Die Shops sehen dabei noch gleich aus (siehe „Was schon beim Aktivieren wirkt“).

<!-- probe:4 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0
bin/console plugin:refresh && bin/console plugin:install --activate YwsEisenbahnTheme && bin/console cache:clear \
 && php $A/werkzeug.php stand
```

Erwartet: `[OK] … installed 1 plugin(s).` oder ähnlich, `Cache … successfully cleared`, und die
Theme-Zeilen **genau wie vorher** (Eisenbahn weiter `Eisenbahn`).
**STOPP** bei Fehlermeldung oder geänderter Zuweisung. Danach die drei Shops kurz aufrufen: unverändert.

## 5. Logo

<!-- probe:5 -->
```bash
cd ~/html/puppen-kunterbunt && bin/console yws-eisenbahn:logo && bin/console cache:clear
```

Erwartet: `[OK] Logo und Favicon sind beim Theme eingetragen.` und `Cache … cleared`.
**STOPP** bei Fehlermeldung.

## 6. Einstellungen (in der Verwaltung, nicht per Befehl)

1. **Inhalte > Themes > Theme Eisenbahn (neu):** Adressen der Schwestershops prüfen, Urlaubshinweis
   **aus**, Kachelbilder und Ladenfoto leer lassen (eingebaute Bilder). Nur speichern, **nicht** zuweisen.
2. **Einstellungen > Produkte > Sortier-Optionen:** bei jeder aktiven Option das Kriterium „Verfügbar“,
   absteigend, Priorität 100 ergänzen. Vorher die bisherigen Kriterien abfotografieren.
3. **Kataloge > Eigenschaften:** bei „Karton“, „Orginalkarton“, „Analog / Digital“ den Haken
   „Filterbar“ entfernen.

Punkt 2 und 3 wirken **sofort und in allen drei Shops**. Abbruch: Lässt sich eine Sortierung nicht
bearbeiten, so lassen und notieren; das hält den Live-Gang nicht auf.

## 7. Zuweisen – nur an den Eisenbahn-Kanal

<!-- probe:7 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0
KANAL=$(php $A/werkzeug.php kanal) && bin/console theme:change YwsEisenbahnTheme --sales-channel="$KANAL" --sync \
 && bin/console cache:clear && php $A/werkzeug.php stand
```

Erwartet: Meldung, dass das Theme für den Kanal gesetzt und übersetzt wird, `Cache … cleared`, und in
der Liste **nur** beim Kanal Eisenbahn `YwsEisenbahnTheme`; die beiden anderen wie vorher.
**STOPP und Rückweg A**, wenn eine Fehlermeldung kommt oder ein anderer Kanal betroffen ist.

Nie `--all` und nie `theme:change` ohne `--sales-channel` verwenden.

## 8. Prüfen (ohne Bestellung)

Jeweils am **PC** und am **Handy**, im privaten Fenster. Nichts bestellen.

| Prüfen | Gut, wenn |
| --- | --- |
| Startseite | Bild, drei Spuren, vier Bereiche, „Frisch eingetroffen“ mit Fotos, Logo oben |
| Kategorie und Filter | Karten mit Foto und Preis, Filter wirkt, „Verkauft“ steht hinten |
| Suche | Vorschläge beim Tippen, Treffer |
| Artikelseite | Fotos, Preis, Zustandsangaben, Warenkorb-Knopf, PayPal-Knopf (falls bisher da) |
| Warenkorb | hineinlegen, Menge ändern, entfernen; Steuer wie bisher; PayPal-Knopf |
| Kasse | als Gast bis **vor** „Zahlungspflichtig bestellen“; Zahlarten wie bisher, dann schließen |
| Englisch und Spanisch | Umschalten geht, Flaggen sichtbar |
| Unten | Impressum, AGB, Widerrufsknopf, Kontakt |
| Die zwei anderen Shops | Startseite, ein Artikel: **genau wie vorher** |
| Schwebende Kacheln | im Eisenbahn-Shop weg (die Links stehen jetzt oben in der Leiste) |

Zum Schluss 1–2 Tage beobachten: erster echter Verkauf verschwindet von der Startseite; Mail des
Wächters über das neue Plugin ist erwartet.

## 9. Rückweg

### A. Altes Aussehen zurück (wenige Minuten, reicht fast immer)

<!-- probe:9a -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.0
KANAL=$(php $A/werkzeug.php kanal) && bin/console theme:change Eisenbahn --sales-channel="$KANAL" --sync \
 && bin/console cache:clear && php $A/werkzeug.php stand
```

Erwartet: beim Kanal Eisenbahn wieder `Eisenbahn`. Das neue Plugin bleibt installiert, ohne Wirkung
auf das Aussehen.

### B. Plugin ganz entfernen (nur nach A)

<!-- probe:9b -->
```bash
cd ~/html/puppen-kunterbunt && S=$(ls -d ~/yws-livegang/sicherung-* | tail -1)
bin/console plugin:uninstall YwsEisenbahnTheme --clearCache \
 && test ! -e "$S/YwsEisenbahnTheme-entfernt" && mv custom/plugins/YwsEisenbahnTheme "$S/YwsEisenbahnTheme-entfernt" \
 && bin/console plugin:refresh && bin/console cache:clear && php ~/yws-livegang/1.0.0/werkzeug.php stand
```

Erwartet: `[OK]`, je Kanal das alte Theme. Die Logo-Dateien bleiben in der Medienverwaltung (harmlos).
Sortierung und Filter aus Schritt 6 bei Bedarf in der Verwaltung zurückstellen.

**Datenbank-Sicherung nicht einfach zurückspielen:** alle Bestellungen seit der Sicherung wären weg.
Das ist nur für den Notfall, dann vorher besprechen.

---

## Paket

`bin/paket.sh` baut aus dem committeten Stand `paket/<Version>/` (nicht im Git): ZIP (nur `composer.json`
und `src/`), `SHA256SUMS`, `werkzeug.php`, `eigenschaften.txt`, `alte-themes.sha256`.
Version 1.0.0: `YwsEisenbahnTheme-1.0.0.zip`,
SHA256 `ff2425ef0cc3cb36a61f55232a9ce04b72ab9f3a2302c2af6273b2267ac74335`.

## Was schon beim Aktivieren wirkt (Schritt 4, vor dem Zuweisen)

In der Generalprobe waren Startseite, Kategorie, Artikel, Kasse und Stildatei **aller drei Shops** mit
und ohne aktiviertes Plugin gleich (bis auf die Zufallsnummern der Filter), und jeder Kanal nahm weiter
seine bisherige Rechnungsvorlage.

| Baustein | Vor dem Zuweisen | Andere zwei Shops |
| --- | --- | --- |
| Vorlagen, Stile, Flaggen, Texte | ohne Wirkung | keine |
| Rechnungsvorlage | ohne Wirkung; erst nach dem Zuweisen beim Eisenbahn-Kanal, byte-gleich mit der heutigen | keine, sie behalten ihre eigene |
| Cache bei Verkauf (`VerkaufSubscriber`) | **wirkt sofort in allen Shops**: verkaufter oder wieder lieferbarer Artikel leert seine Seiten sofort | ja, unsichtbar; Anzeige wird aktueller |
| Zusatzdaten für Karten (`KategorieSubscriber`) | **wirkt sofort in allen Shops**: lädt Eigenschaften und Kategorien mit und baut auf Kategorieseiten eine Liste der Unterkategorien | ja, unsichtbar; etwas mehr Datenbankarbeit |
| Startseitendaten (`StartseiteSubscriber`) | ohne Wirkung (nur im Kanal mit der Wurzel Modelleisenbahn) | keine |

## PayPal (im Code geprüft, nicht getestet)

PayPal 10.10.1 hängt sich mit 17 Blöcken in Shop-Vorlagen ein. Drei Vorlagen ändert auch das Theme
(Kaufkasten, Preis, Knopf auf der Karte); dort bleibt der PayPal-Inhalt erhalten. Warenkorb, Kasse und
seitlichen Warenkorb überschreibt das Theme nicht. Stile und Skripte bindet das Theme wie das alte ein.
Erwartete Kleinigkeiten:
- Bei verkauften Artikeln entfällt der Raten-Hinweis (gewollt).
- Bei Einzelstücken gibt es kein Mengenfeld; der PayPal-Knopf kann schmaler sein als der Warenkorb-Knopf.

Ob die Knöpfe wirklich erscheinen, zeigt erst Schritt 8 (PayPal ist auf der Test-VM abgeschaltet).

## Generalprobe (24.12.2026)

Abgeschottete Kopie auf der Test-VM (eigene Container, Netz ohne Außenverbindung, keine offenen Ports,
kein Mailprogramm), Datenbank aus `yws-theme-vor-install-20261224`, alte Themes im Live-Stand, ohne
Lagerplatz-App. Die Blöcke 1–5, 7, 9a, 9b wurden aus diesem Dokument ausgeführt, danach 3–7 ein zweites
Mal. Alle wie erwartet; nach Rückweg A und B waren die drei Shops wie vorher. Kopie danach gelöscht.
Die laufende VM blieb unverändert.

Nicht geprobt: Schritt 0 (Hochladen), Schritt 6 (Verwaltung), Schritt 8 (Ansehen), die Umgebung von
mStudio selbst (Befehle `php`, `mysqldump`, `unzip`, Rechte) und Produktbilder in der Kopie.
