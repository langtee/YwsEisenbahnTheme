#!/bin/bash
# Update YwsEisenbahnTheme 1.0.1 -> 1.0.2 auf dem Server, mit Sicherung und Rückweg.
#   MODUS=sichern | einspielen | zurueck | stand
# Ändert nur den Plugin-Ordner und übersetzt das Theme nur für den Kanal Modelleisenbahn.
# Keine Einstellungen, keine Datenbankänderung außer der Versionsnummer des Plugins.
# Für die Probe auf der Test-VM: SHOP=…, CONSOLE="ddev exec php bin/console", KANAL=…
set -euo pipefail
umask 022
MODUS=${MODUS:?MODUS fehlt}
SHOP=${SHOP:-$HOME/html/puppen-kunterbunt}
CONSOLE=${CONSOLE:-bin/console}
ABLAGE=$HOME/yws-livegang
NEU=$ABLAGE/1.0.2
P=custom/plugins/YwsEisenbahnTheme
cd "$SHOP"
KANAL=${KANAL:-$(php "$ABLAGE/1.0.1/werkzeug.php" kanal)}

version() { sed -n 's/.*"version": "\([^"]*\)".*/\1/p' "$P/composer.json"; }
uebersetzen() {
  $CONSOLE theme:change YwsEisenbahnTheme --sales-channel="$KANAL" --sync </dev/null
  $CONSOLE cache:clear </dev/null
  $CONSOLE cache:clear:http </dev/null
}
letzte() { ls -d "$ABLAGE"/update102-* 2>/dev/null | tail -1; }
zurueck() {
  S=$(letzte); [ -d "$S/YwsEisenbahnTheme-1.0.1" ] || { echo "Keine Sicherung gefunden"; exit 1; }
  if [ -d "$P" ]; then mv "$P" "$S/entfernt-$(date +%H%M%S)"; fi
  cp -a "$S/YwsEisenbahnTheme-1.0.1" "$P"
  $CONSOLE plugin:refresh </dev/null >/dev/null
  uebersetzen
  echo "Zurück auf $(version). Sicherung bleibt in $S"
}

case $MODUS in
  stand)
    echo "Ordner: $(version)"; $CONSOLE plugin:list </dev/null | grep YwsEisenbahnTheme ;;
  sichern)
    [ "$(version)" = 1.0.1 ] || { echo "STOPP: erwartet 1.0.1, gefunden $(version)"; exit 1; }
    S=$ABLAGE/update102-$(date +%Y%m%d-%H%M%S); mkdir "$S"; chmod 700 "$S"
    cp -a "$P" "$S/YwsEisenbahnTheme-1.0.1"
    diff -r "$P" "$S/YwsEisenbahnTheme-1.0.1"
    echo "Gesichert: $(find "$S/YwsEisenbahnTheme-1.0.1" -type f | wc -l | tr -d ' ') Dateien in $S" ;;
  einspielen)
    S=$(letzte); [ -d "$S/YwsEisenbahnTheme-1.0.1" ] || { echo "STOPP: erst sichern"; exit 1; }
    [ "$(version)" = 1.0.1 ] || { echo "STOPP: erwartet 1.0.1, gefunden $(version)"; exit 1; }
    (cd "$NEU" && sha256sum -c --quiet SHA256SUMS)
    T=$(mktemp -d "$S/neu-XXXXXX"); unzip -q "$NEU/YwsEisenbahnTheme-1.0.2.zip" -d "$T"
    # ab hier bei jedem Fehler sofort zurück
    trap 'trap - ERR; echo "FEHLER beim Einspielen, Rückweg:"; zurueck; exit 1' ERR
    mv "$P" "$S/ausgebaut-1.0.1"
    mv "$T/YwsEisenbahnTheme" "$P"
    $CONSOLE plugin:refresh </dev/null >/dev/null
    $CONSOLE plugin:update YwsEisenbahnTheme </dev/null
    uebersetzen
    trap - ERR
    echo "Eingespielt: $(version)" ;;
  zurueck) zurueck ;;
  *) echo "Unbekannter MODUS $MODUS"; exit 1 ;;
esac
