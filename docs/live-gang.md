# Live-Gang Redesign Eisenbahn-Shop (YwsEisenbahnTheme 1.0.1)

Für mStudio: Shopware 6.7.17.1, PHP 8.4, ohne DDEV. Shop-Ordner: `~/html/puppen-kunterbunt`
(dort liegen alle drei Verkaufskanäle). Nur das Theme, **nicht** die Lagerplatz-App.

**So gehst du vor:** immer nur einen Block einfügen, Ausgabe mit „Erwartet“ vergleichen.
Passt etwas nicht: **STOPP**, nichts weiter ausführen, Ausgabe in den Chat.
Jeder Block setzt seine Variablen selbst, eine neue SSH-Sitzung schadet also nicht.
Ruhige Uhrzeit wählen; ab Schritt 7 sehen Kunden das neue Aussehen.
**Startet nach Schritt 4 oder später ein Shop oder `bin/console` nicht mehr: sofort Abschnitt 11 (Notfall).**

## 0. Paket hochladen (auf der Test-VM)

Der Schlüssel liegt auf der Test-VM, das Paket auch (`~/yws-livegang/1.0.1`). Zuerst auf dem Mac
anmelden (`ssh shopware-vm`), dann dort:

In die zwei Platzhalter gehören die Werte aus dem Block „Live-Themes kopieren“ vom 24.12.
(SSH-Ziel und Fingerabdruck `SHA256:…`). Der Block sucht damit die Schlüsseldatei; der Schlüssel
selbst wird nie angezeigt.

```bash
ZIEL='<ssh-ziel>'; FP='<fingerabdruck>'
(
KEY=''
for f in ~/.ssh/*; do
  case "$f" in *.pub) continue;; esac
  ssh-keygen -lf "$f" 2>/dev/null | grep -qF "$FP" && KEY="$f"
done
[ -n "$KEY" ] || { echo "Kein passender Schlüssel gefunden"; exit 1; }
cd ~/yws-livegang && ssh -i "$KEY" -o IdentitiesOnly=yes "$ZIEL" 'mkdir -p ~/yws-livegang && test ! -e ~/yws-livegang/1.0.1' \
 && scp -i "$KEY" -o IdentitiesOnly=yes -r 1.0.1 "$ZIEL:yws-livegang/"
)
```

Erwartet: sechs Dateien werden übertragen. **STOPP**, wenn kein Schlüssel gefunden wird, der Ordner
dort schon existiert oder die Übertragung abbricht. Ab Schritt 1 alles auf dem Live-Server (mStudio).

## 1. Vorprüfung (liest nur)

<!-- probe:1 -->
```bash
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1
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
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1 && S=~/yws-livegang/sicherung-$(date +%Y%m%d-%H%M)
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
umask 022
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1
test ! -e custom/plugins/YwsEisenbahnTheme && unzip -n -q $A/YwsEisenbahnTheme-1.0.1.zip -d custom/plugins \
 && echo "Entpackt: $(find custom/plugins/YwsEisenbahnTheme -type f | wc -l) Dateien" || echo "STOPP"
```

Erwartet: `Entpackt: 61 Dateien`. **STOPP** bei `STOPP`.

## 4. Plugin installieren und aktivieren

Die Shops sehen dabei noch gleich aus (siehe „Was schon beim Aktivieren wirkt“).

<!-- probe:4 -->
```bash
umask 022
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1
bin/console plugin:refresh && bin/console plugin:install --activate YwsEisenbahnTheme \
 && bin/console cache:clear && bin/console cache:clear:http && php $A/werkzeug.php stand
```

Erwartet: `[OK] … installed 1 plugin(s).` oder ähnlich, `Cache … successfully cleared`, und die
Theme-Zeilen **genau wie vorher** (Eisenbahn weiter `Eisenbahn`).
**STOPP** bei Fehlermeldung oder geänderter Zuweisung. Danach die drei Shops kurz aufrufen: unverändert.
Startet ein Shop oder `bin/console` nicht: **Abschnitt 11 (Notfall).** Bricht schon die Installation ab,
aktiviert Shopware das Plugin nicht und die Shops laufen weiter; trotzdem N1 und STOPP.

## 5. Logo

<!-- probe:5 -->
```bash
cd ~/html/puppen-kunterbunt && bin/console yws-eisenbahn:logo && bin/console cache:clear
```

Erwartet: `[OK] Logo und Favicon sind beim Theme eingetragen.` und `Cache … cleared`.
**STOPP** bei Fehlermeldung.

## 6. Theme-Einstellungen (in der Verwaltung, vor dem Zuweisen)

**Erweiterungen > Meine Erweiterungen > Theme Eisenbahn (neu) > „…“ > Konfigurieren**
(es sind Plugin-Einstellungen, nicht „Inhalte > Themes“): Adressen der Schwestershops prüfen, Urlaubshinweis
**aus**, Kachelbilder und Ladenfoto leer lassen (eingebaute Bilder). Nur speichern, **nicht** zuweisen.

## 7. Zuweisen – nur an den Eisenbahn-Kanal

<!-- probe:7 -->
```bash
umask 022
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1
KANAL=$(php $A/werkzeug.php kanal) && bin/console theme:change YwsEisenbahnTheme --sales-channel="$KANAL" --sync \
 && bin/console cache:clear && bin/console cache:clear:http && php $A/werkzeug.php stand
```

Erwartet: Meldung, dass das Theme für den Kanal gesetzt und übersetzt wird, `Cache … cleared`, und in
der Liste **nur** beim Kanal Eisenbahn `YwsEisenbahnTheme`; die beiden anderen wie vorher.
**STOPP und Rückweg A (Abschnitt 10)**, wenn eine Fehlermeldung kommt oder ein anderer Kanal betroffen ist.

Nie `--all` und nie `theme:change` ohne `--sales-channel` verwenden.

## 8. Prüfen (ohne Bestellung)

Jeweils am **PC** und am **Handy**, im privaten Fenster. Nichts bestellen.

| Prüfen | Gut, wenn |
| --- | --- |
| Startseite | Bild, drei Spuren, vier Bereiche, „Frisch eingetroffen“ mit Fotos, Logo oben |
| Kategorie und Filter | Karten mit Foto und Preis, Filter wirkt, Reiter der Unterkategorien |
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

## 9. Sortierung und Filter (erst nach bestandener Prüfung)

In der Verwaltung. **Beides wirkt sofort und in allen drei Shops.**

1. **Einstellungen > Produkte > Sortier-Optionen:** bei jeder aktiven Option das Kriterium „Verfügbar“,
   absteigend, Priorität 100 ergänzen. Vorher die bisherigen Kriterien abfotografieren.
2. **Kataloge > Eigenschaften:** bei „Karton“, „Orginalkarton“, „Analog / Digital“ den Haken
   „Filterbar“ entfernen.

Danach:

```bash
cd ~/html/puppen-kunterbunt && bin/console cache:clear && bin/console cache:clear:http
```

Prüfen: in allen drei Shops eine Kategorie öffnen und sortieren; im Eisenbahn-Shop steht „Verkauft“
hinten und die drei Filter sind weg. Lässt sich eine Sortierung nicht bearbeiten, so lassen und
notieren; das hält den Live-Gang nicht auf.

## 10. Rückweg

### A. Altes Aussehen zurück (wenige Minuten, reicht fast immer)

<!-- probe:10a -->
```bash
umask 022
cd ~/html/puppen-kunterbunt && A=~/yws-livegang/1.0.1
KANAL=$(php $A/werkzeug.php kanal) && bin/console theme:change Eisenbahn --sales-channel="$KANAL" --sync \
 && bin/console cache:clear && bin/console cache:clear:http && php $A/werkzeug.php stand
```

Erwartet: beim Kanal Eisenbahn wieder `Eisenbahn`. Das neue Plugin bleibt installiert, ohne Wirkung
auf das Aussehen.

### B. Plugin ganz entfernen (nur nach A)

<!-- probe:10b -->
```bash
cd ~/html/puppen-kunterbunt && S=$(ls -d ~/yws-livegang/sicherung-* | tail -1) && Z="$S/YwsEisenbahnTheme-entfernt-$(date +%H%M%S)"
bin/console plugin:uninstall YwsEisenbahnTheme --clearCache \
 && mv custom/plugins/YwsEisenbahnTheme "$Z" && echo "Ordner liegt jetzt in $Z" \
 && bin/console plugin:refresh && bin/console cache:clear && bin/console cache:clear:http \
 && php ~/yws-livegang/1.0.1/werkzeug.php stand || echo "STOPP"
```

Erwartet: `[OK]`, je Kanal das alte Theme. Die Logo-Dateien bleiben in der Medienverwaltung (harmlos).
Sortierung und Filter aus Schritt 9 bei Bedarf in der Verwaltung zurückstellen.

**Datenbank-Sicherung nicht einfach zurückspielen:** alle Bestellungen seit der Sicherung wären weg.
Das ist nur für den Notfall, dann vorher besprechen.

## 11. Notfall: Ein Shop oder `bin/console` startet nicht mehr

Ursache ist dann das neue Plugin. Die Blöcke nacheinander; nach jedem die drei Shops aufrufen.

### N1. Plugin-Ordner beiseiteschieben (braucht kein funktionierendes Shopware)

Shopware übergeht ein Plugin, dessen Ordner fehlt. Der Zwischenspeicher in `var/cache` wird dabei
gelöscht; er entsteht beim nächsten Aufruf neu.

<!-- probe:n1 -->
```bash
umask 022
cd ~/html/puppen-kunterbunt && N=~/yws-livegang/notfall-$(date +%Y%m%d-%H%M%S)
mkdir -p "$N" && mv custom/plugins/YwsEisenbahnTheme "$N/" && rm -rf var/cache/prod_* \
 && bin/console cache:clear && bin/console cache:clear:http && php ~/yws-livegang/1.0.1/werkzeug.php stand
```

Erwartet: `Cache … successfully cleared`, je Kanal eine Zeile, die Shops laufen wieder.

### N2. War das neue Theme schon zugewiesen: altes zurücksetzen

Steht in der Liste beim Kanal Eisenbahn `YwsEisenbahnTheme`, jetzt **Rückweg A** (Abschnitt 10).

### N3. Nur wenn die Shops nach N1 immer noch nicht laufen

Schaltet das Plugin direkt in der Datenbank ab, ohne Shopware zu starten.

<!-- probe:n3 -->
```bash
cd ~/html/puppen-kunterbunt && php ~/yws-livegang/1.0.1/werkzeug.php notaus \
 && rm -rf var/cache/prod_* && bin/console cache:clear && bin/console cache:clear:http
```

Läuft es dann immer noch nicht: **STOPP**, Fehlermeldung in den Chat; die Ursache liegt woanders.

Danach nicht weitermachen. Die Plugin-Zeile bleibt in der Verwaltung stehen; das ist harmlos, bis eine
korrigierte Fassung kommt. Diese wird dann wie in Schritt 3 und 4 eingespielt (neuer Paketordner).

---

## Paket

`bin/paket.sh` baut aus dem committeten Stand `paket/<Version>/` (nicht im Git): ZIP (nur `composer.json`
und `src/`), `SHA256SUMS`, `werkzeug.php`, `eigenschaften.txt`, `alte-themes.sha256`.
Version 1.0.1: `YwsEisenbahnTheme-1.0.1.zip`,
SHA256 `56264259993f002bf9124a3a238c43872a6fafe0d70e16b3ed98fa422828de79`.
Neu gegenüber 1.0.0: Ein Fehler beim Leeren des Caches nach einem Verkauf wird nur protokolliert;
die Zusatzdaten für Karten lädt nur noch der Eisenbahn-Kanal. Das Paket liegt auf der Test-VM in
`~/yws-livegang/1.0.1`.

## Was schon beim Aktivieren wirkt (Schritt 4, vor dem Zuweisen)

In der Generalprobe waren Startseite, Kategorie, Artikel, Kasse und Stildatei **aller drei Shops** mit
und ohne aktiviertes Plugin gleich (bis auf die Zufallsnummern der Filter), und jeder Kanal nahm weiter
seine bisherige Rechnungsvorlage.

| Baustein | Vor dem Zuweisen | Andere zwei Shops |
| --- | --- | --- |
| Vorlagen, Stile, Flaggen, Texte | ohne Wirkung | keine |
| Rechnungsvorlage | ohne Wirkung; erst nach dem Zuweisen beim Eisenbahn-Kanal, byte-gleich mit der heutigen | keine, sie behalten ihre eigene |
| Cache bei Verkauf (`VerkaufSubscriber`) | **wirkt sofort in allen Shops**: verkaufter oder wieder lieferbarer Artikel leert seine Seiten sofort. Ein Fehler dabei wird nur protokolliert und bricht keine Bestellung ab | ja, unsichtbar; Anzeige wird aktueller |
| Zusatzdaten für Karten (`KategorieSubscriber`) | wirkt ab dem Aktivieren, aber **nur im Kanal Eisenbahn**; das alte Theme zeigt davon nichts | keine: gleich viele Datenbankabfragen wie ohne Plugin |
| Startseitendaten (`StartseiteSubscriber`) | ohne Wirkung (nur im Kanal mit der Wurzel Modelleisenbahn) | keine |

## PayPal (im Code geprüft, nicht getestet)

PayPal 10.10.1 hängt sich mit 17 Blöcken in Shop-Vorlagen ein. Drei Vorlagen ändert auch das Theme
(Kaufkasten, Preis, Knopf auf der Karte); dort bleibt der PayPal-Inhalt erhalten. Warenkorb, Kasse und
seitlichen Warenkorb überschreibt das Theme nicht. Stile und Skripte bindet das Theme wie das alte ein.
Erwartete Kleinigkeiten:
- Bei verkauften Artikeln entfällt der Raten-Hinweis (gewollt).
- Bei Einzelstücken gibt es kein Mengenfeld; der PayPal-Knopf kann schmaler sein als der Warenkorb-Knopf.

Ob die Knöpfe wirklich erscheinen, zeigt erst Schritt 8 (PayPal ist auf der Test-VM abgeschaltet).

## Zwischenspeicher

`cache:clear` löscht den Ordner `var/cache`. Liegt der HTTP-Cache dort (wie in der Probe), ist er damit
leer. Liegt er bei mStudio in Redis oder hinter einem Proxy, reicht das nicht; `cache:clear:http` leert
ihn in jedem Fall. Deshalb stehen beide Befehle in den Blöcken. In der Probe belegt: beide leeren den
HTTP-Cache; Redis oder Proxy waren nicht nachstellbar.

## Generalprobe mit 1.0.1 (24.12.2026)

Abgeschottete Kopie auf der Test-VM (eigene Container, Netz ohne Außenverbindung, keine offenen Ports,
kein Mailprogramm), Datenbank aus `yws-theme-vor-install-20261224`, alte Themes im Live-Stand, ohne
Lagerplatz-App, HTTP-Cache eingeschaltet. Die Blöcke 1–5, 7, 10a, 10b wurden aus diesem Dokument
ausgeführt, danach noch einmal 3–7. Nach 10a und 10b waren die drei Shops wie vorher, ohne zusätzliches
Leeren.

- Verkauf des letzten Stücks mit absichtlich ausgelöstem Cache-Fehler: Buchung lief durch, ein
  Protokolleintrag. Gegenprobe mit 1.0.0: Buchung brach ab.
- Kunterbunt und Modellautos: je Seite gleich viele Datenbankabfragen wie ohne Plugin.
- Notfall (N1, N3) mit unlesbarer Klasse, Fehler beim Start und kaputter Dienstliste: Shops und
  `bin/console` liefen wieder; danach ließ sich die heile Fassung wieder einspielen.

Kopie danach gelöscht, die laufende VM blieb unverändert. Nicht geprobt: Schritt 0 (Hochladen),
Schritte 6 und 9 (Verwaltung), Schritt 8 (Ansehen), die Umgebung von mStudio selbst (Befehle `php`,
`mysqldump`, `unzip`, Rechte) und Produktbilder.

## Update 1.0.2 (live seit 25.12.2026)

Behebt: Sprachwahl am PC unsichtbar (`clip-path` an der oberen Leiste), Konto- und Warenkorb-Symbol bei
Mauszeiger unsichtbar, „… Ergebnisse“ der Suchvorschläge hell auf Weiß. Geändert sind nur
`base.scss` und die Versionsnummer.

Skript `docs/live-gang/update102.sh` (liegt auf dem Server in `~/yws-livegang/1.0.2/`, Paket daneben).
Auf der VM geprobt: sichern, einspielen, zurück; die anderen beiden Shops blieben unverändert.

```bash
MODUS=sichern bash ~/yws-livegang/1.0.2/update102.sh
```

```bash
MODUS=einspielen bash ~/yws-livegang/1.0.2/update102.sh
```

**Rückweg auf 1.0.1** (nimmt die jüngste Sicherung `~/yws-livegang/update102-*`, live:
`update102-20261225-103924`):

```bash
MODUS=zurueck bash ~/yws-livegang/1.0.2/update102.sh
```

Prüfen nach jeder Änderung am Theme (mit echtem Klick, Bilder ansehen):
`node dev/menue-pruefung.mjs <Ordner>` und `node dev/live-sprache.mjs <Ordner>`, auf der VM ohne,
live mit `YWS_LIVE=1`.

Nie `clip-path` oder `overflow` an Elemente mit Aufklappmenü. Shopwares SCSS-Übersetzer versteht
`border-image: … / / …` nicht, dafür `unquote('…')`.
