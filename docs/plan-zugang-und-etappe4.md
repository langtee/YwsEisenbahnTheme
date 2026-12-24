# Plan: Zugang für den Besitzer und Etappe 4 (Startseite)

Stand 24.12.2026. Der Zugang ist inzwischen eingerichtet, siehe den Nachtrag am Ende.

## 1. Zugang zum Test-Shop von zu Hause

Neuer, eigener Name (Beispiel `shop-test.<deine-domain>`), getrennt von `lager-test`.

### Macht Olgi in Cloudflare (in dieser Reihenfolge)

1. Zero Trust > Access > Applications: neue „Self-hosted“-Anwendung für den neuen Namen.
   Regel „Allow“ nur für die Mailadresse des Besitzers und deine. Anmeldung per Einmal-Code,
   Sitzung 24 Stunden.
2. Erst danach im Tunnel den „Public Hostname“ anlegen, gleiches Ziel wie bei `lager-test`.
   So ist der Name nie ohne Schutz erreichbar.
3. In UniFi prüfen, ob die vorhandene Regel reicht (gleiches Ziel und gleicher Port; nicht geprüft).

### Macht Claude Code auf der VM

0. Vorher: deine Ausnahme in der `CLAUDE.md`. Erlaubt ist heute nur `lager-test`.
1. Snapshot und Sicherung von `.ddev/traefik/config/swmig.yaml`.
2. Neuen Router eintragen, mit Erlaubnis statt Verbot:
   - nur `GET` und `HEAD`,
   - nicht `/admin`, `/api`, `/store-api`, `/account`, `/payment`, `/index.php`, `/recovery`,
     auch nicht mit Sprachvorsatz `/en` oder `/es`,
   - zusätzlich nur die `POST`-Wege für den Warenkorb (Legen, Ändern, Entfernen).
3. https-Domain für den neuen Namen im Verkaufskanal eintragen, Cache leeren, `ddev restart`.
4. Von der VM aus mit dem neuen Namen im Host-Header prüfen, auch die Tricks
   `//admin`, `/%61dmin`, `/ADMIN`, `/en/account/login` und `POST /checkout/order`.

### Die Fragen dazu

- **Wie sind `/admin` und `/api` gesperrt?** Der Router leitet sie unter diesem Namen gar nicht
  weiter (404). Das hängt nicht an einem Passwort. Davor steht zusätzlich Access.
- **Wie verhindern wir Bestellungen?** Abschicken, Anmelden, Registrieren und alle Formulare sind
  `POST`-Anfragen und kommen nicht durch. PayPal ist aus, Mails verschickt die VM nicht.
- **Kommt man an echte Kundendaten?** Ohne Admin, API und Kundenkonto zeigt keine Shopseite
  Kundendaten. Die Datenbank ist anonymisiert. Die Prüfung meldet heute Abweichungen: 8 eigene
  Beispielbestellungen (BSP) mit erfundenen Daten, Test-Warenkörbe, Sitzungen und eine Logdatei.
  E-Mail-Adressen außerhalb von `@example.invalid`: 0.
- **Wie schaltet man ab?** Sofort: Olgi löscht den Public Hostname. Danach auf der VM den
  Router-Block entfernen, `ddev restart`, Domain-Zeile löschen, Cache leeren. Zuletzt
  Access-Anwendung und DNS-Eintrag löschen.
- Die Links zu Modellautos und Puppen Kunterbunt führen von zu Hause ins Leere.

## 2. Etappe 4: Startseite

Nur im Theme, nur für die Startseite. Das Kategorie-Layout der Startseite teilen sich 248
Kategorien, es wird deshalb nicht geändert.

| Bereich | Inhalt |
|---|---|
| Großes Bild | `hero.webp` aus dem Entwurf, Überschrift und Zeile als Textbausteine (de, en, es) |
| Welche Spur? | G, H0, N mit Maßstab, Ziel: die Kategorien unter Loks / Wagen |
| Vier Kacheln | siehe offene Frage 1 |
| Frisch eingetroffen | die 4 neuesten lieferbaren Artikel mit Foto, Karte wie in der Kategorie |
| Wer hinter dem Shop steht | nur sichtbar, wenn ein Text hinterlegt ist; Foto freiwillig |

**Datum für „Frisch eingetroffen“:** Das Anlagedatum taugt. Es verteilt sich von 2021 bis
Dezember 2026, in den letzten 90 Tagen kamen 147 lieferbare Artikel mit Foto dazu. Ein wieder
aufgefüllter Artikel behält sein altes Datum. Das Erscheinungsdatum fehlt bei rund einem Viertel.

**Ohne Inhalt unsichtbar:** Der Textbaustein ist zunächst leer, dann gibt es den ganzen Abschnitt
nicht, auch keinen Platzhalter. Text später im Admin eintragen, je Sprache.

**Prüfung:** 1280, 1440, 375, 390; drei Sprachen; andere Shops und `/lager` unverändert.

### Offene Fragen

1. Kategorien für „Dampfloks“, „Elektroloks“, „Wagen“, „Spezialwagen“ über alle Spuren gibt es
   nicht. Vorschlag: vier Hauptbereiche zeigen (Gleismaterial, Zubehör, Dampfmaschinen,
   Kataloge und Bücher).
2. Spur Z hat nur eine Zubehör-Kategorie. Vorschlag: keine Kachel.
3. Die heutige Startseite listet alle Artikel mit Filtern. Der Entwurf hat das nicht.
   Vorschlag: entfällt.

## Nachtrag 24.12.2026: Was liegt im öffentlichen Ordner der VM?

Nur gelesen und gezählt; nichts eingerichtet. Stand der VM, nicht des Live-Servers.

**Inhalt von `public/`:** Artikelfotos (`media/`, `thumbnail/`, zusammen rund 6,5 GB), gebaute Oberflächen
(`theme/`, `bundles/`, darunter die Web-App /lager), `sitemap/`, leerer `_temp/`, `robots.txt`,
`maintenance.html`, `sw-domain-hash.html`, eine Google-Bestätigungsdatei, `.htaccess`.
Einzige PHP-Datei ist `index.php`. Keine PDF- oder Office-Dateien, keine Datenbankabzüge, keine Sicherungen,
keine Env- oder Logdateien, keine Verknüpfungen nach außen. Die `.gz`-Dateien sind Sitemaps.

**Rechnungen:** 3119 Belegdateien, alle als privat gespeichert, keine öffentlich. Sie liegen in `files/`,
außerhalb von `public/`. Öffentliche Medien sind Artikel-, Theme- und Zahlartbilder (6 ohne Ordner,
Inhalt nicht angesehen).

**Über das Web geprüft:** Ordnerlisten, `/files/`, `/.env`, `/.env.local`, `/var/log/…`, `/.git/config`
und Pfadtricks mit `..` liefern 403 oder 404.

**Folgerung:** Allein über den öffentlichen Ordner kommt man weder an Rechnungen noch an Kundendaten.
Belege holt man nur über den Shop selbst: Kundenkonto, Link zur Bestellung mit geheimem Code,
`/store-api`, `/api`, Verwaltung. Genau diese Wege bleiben im Plan gesperrt (`/account`, `/store-api`,
`/api`, `/admin`).

**Nicht geprüft:** Der Live-Server (mStudio) kann weitere Dateien im öffentlichen Ordner haben;
die VM ist nur eine Kopie. Das gehört vor dem Live-Gang dort einmal angesehen.

## Nachtrag 24.12.2026: Zugang ist eingerichtet (nur Test-VM)

**Eingerichtet:** In `.ddev/traefik/config/swmig.yaml` die Router `swmig-shop-test-lesen` (GET/HEAD mit
Sperrliste) und `swmig-shop-test-korb` (POST nur Legen, Menge ändern, Entfernen) samt Middleware
`swmig-shop-test-https`; eine https-Domain (nur Deutsch) in `sales_channel_domain`; `ddev restart`.
Sicherung davor: `.ddev/traefik/swmig.yaml.vor-shoptest-20261224`, Snapshot `yws-vor-shoptest-20261224`.

**Geprüft:** `node dev/tunnel-pruefung.mjs <name> <Ordner>`; 117 Aufrufe auf gesperrte Wege, alle 404 bis
auf `POST //checkout/line-item/add` (derselbe erlaubte Warenkorb-Weg, mit doppeltem Schrägstrich).

**Nicht freigegeben, nur gemeldet:** `/checkout/language` (Sprachwahl), `/checkout/configure` (Versandart
im seitlichen Warenkorb), `/checkout/promotion/add` (Gutschein). Das Cookie-Banner braucht keinen POST.
Englisch und Spanisch haben unter diesem Namen keine eigene Domain.

### Rückbau

1. Sofort abschalten (Olgi): Public Hostname im Tunnel löschen.
2. Auf der VM: Snapshot, dann in `swmig.yaml` die Blöcke `swmig-shop-test-lesen`, `swmig-shop-test-korb`
   und `swmig-shop-test-https` entfernen (nicht die alte Sicherung zurückkopieren, falls seither
   anderes geändert wurde), `ddev restart`.
3. Domain-Zeile löschen:
   `delete from sales_channel_domain where url like 'https://shop-test.%';`
4. `ddev exec bin/console cache:clear`, dann prüfen: Aufruf mit diesem Host-Header gibt 404,
   `lager-test` und `eisenbahn.swmig.lan` wie vorher.
5. Olgi: Access-Anwendung und DNS-Eintrag löschen.
