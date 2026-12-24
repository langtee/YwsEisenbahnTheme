<?php declare(strict_types=1);
/**
 * Schritt 9 (Sortierung und Filter). Im Shop-Ordner ausführen: php <Ablage>/schritt9.php <Befehl>
 *   sichern   schreibt die betroffenen Zeilen nach <Ablage>/zeilen.json (überschreibt nie)
 *   anwenden  "Verfügbar" absteigend, Priorität 100 bei allen aktiven Sortierungen; drei Eigenschaften nicht filterbar
 *   zurueck   stellt genau die Werte aus zeilen.json wieder her
 *   stand     zeigt den Zustand (liest nur)
 *   probe     alles an Wegwerf-Kopien der beiden Tabellen (nur in dieser Verbindung), die echten bleiben unberührt
 * Mehrfaches "anwenden" trägt nichts doppelt ein. Das Datenbank-Passwort wird nirgends ausgegeben.
 */
const GRUPPEN = ['Analog / Digital', 'Karton', 'Orginalkarton'];

require getcwd() . '/vendor/autoload.php';
(new Symfony\Component\Dotenv\Dotenv())->usePutenv(false)->bootEnv(getcwd() . '/.env');
$u = parse_url((string) ($_SERVER['DATABASE_URL'] ?? $_ENV['DATABASE_URL']));
$db = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $u['host'], $u['port'] ?? 3306, ltrim($u['path'], '/')), rawurldecode($u['user']), rawurldecode($u['pass'] ?? ''), [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$befehl = $argv[1] ?? '';
$datei = ($argv[2] ?? __DIR__) . '/zeilen.json';

function alle(PDO $db, string $sql, array $p = []): array { $s = $db->prepare($sql); $s->execute($p); return $s->fetchAll(PDO::FETCH_ASSOC); }

function lies(PDO $db): array {
    $platz = implode(',', array_fill(0, count(GRUPPEN), '?'));
    return [
        'sortierungen' => alle($db, 'SELECT LOWER(HEX(id)) id, url_key, fields, updated_at FROM product_sorting WHERE active = 1 ORDER BY url_key'),
        // ohne Verbund gelesen: eine Wegwerf-Tabelle lässt sich je Abfrage nur einmal öffnen
        'gruppen' => alle($db, "SELECT LOWER(HEX(g.id)) id, g.filterable, g.updated_at FROM property_group g WHERE g.id IN (SELECT property_group_id FROM property_group_translation WHERE name IN ($platz)) ORDER BY g.id", GRUPPEN),
    ];
}

function zeige(PDO $db): void {
    foreach (lies($db)['sortierungen'] as $z) {
        $f = json_decode($z['fields'], true, 512, JSON_THROW_ON_ERROR);
        echo $z['url_key'], ' | ', implode(', ', array_map(fn ($k) => $k['field'] . ' ' . $k['order'] . ' ' . $k['priority'], $f)), "\n";
    }
    foreach (alle($db, "SELECT t.name, g.filterable FROM property_group g JOIN property_group_translation t ON t.property_group_id = g.id WHERE t.name IN ('Analog / Digital','Karton','Orginalkarton') GROUP BY g.id, t.name, g.filterable ORDER BY t.name") as $z) {
        echo $z['name'], ' | filterbar: ', $z['filterable'] ? 'ja' : 'nein', "\n";
    }
}

function anwenden(PDO $db): void {
    $stand = lies($db);
    if (count($stand['sortierungen']) !== 6 || count($stand['gruppen']) !== 3) {
        exit('Abbruch: erwartet 6 aktive Sortierungen und 3 Eigenschaften, gefunden ' . count($stand['sortierungen']) . ' und ' . count($stand['gruppen']) . ". Nichts geändert.\n");
    }
    $db->beginTransaction();
    $s = 0; $g = 0;
    foreach ($stand['sortierungen'] as $z) {
        $alt = json_decode($z['fields'], true, 512, JSON_THROW_ON_ERROR);
        $neu = array_values(array_filter($alt, fn ($k) => $k['field'] !== 'product.available'));
        array_unshift($neu, ['field' => 'product.available', 'order' => 'desc', 'priority' => 100, 'naturalSorting' => 0]);
        if ($neu == $alt) { continue; }
        $q = $db->prepare('UPDATE product_sorting SET fields = ?, updated_at = UTC_TIMESTAMP(3) WHERE id = UNHEX(?)');
        $q->execute([json_encode($neu, JSON_THROW_ON_ERROR), $z['id']]);
        $s += $q->rowCount();
    }
    foreach ($stand['gruppen'] as $z) {
        if (!(int) $z['filterable']) { continue; }
        $q = $db->prepare('UPDATE property_group SET filterable = 0, updated_at = UTC_TIMESTAMP(3) WHERE id = UNHEX(?)');
        $q->execute([$z['id']]);
        $g += $q->rowCount();
    }
    $db->commit();
    echo "Geändert: $s Sortierungen, $g Eigenschaften.\n";
}

function zurueck(PDO $db, array $alt): void {
    $db->beginTransaction();
    foreach ($alt['sortierungen'] as $z) {
        $db->prepare('UPDATE product_sorting SET fields = ?, updated_at = ? WHERE id = UNHEX(?)')->execute([$z['fields'], $z['updated_at'], $z['id']]);
    }
    foreach ($alt['gruppen'] as $z) {
        $db->prepare('UPDATE property_group SET filterable = ?, updated_at = ? WHERE id = UNHEX(?)')->execute([$z['filterable'], $z['updated_at'], $z['id']]);
    }
    $db->commit();
    echo 'Zurückgesetzt: ', count($alt['sortierungen']), ' Sortierungen, ', count($alt['gruppen']), " Eigenschaften.\n";
}

switch ($befehl) {
    case 'sichern':
        if (file_exists($datei)) { exit("Abbruch: $datei gibt es schon.\n"); }
        $stand = lies($db);
        file_put_contents($datei, json_encode($stand, JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR));
        echo 'Gesichert: ', count($stand['sortierungen']), ' Sortierungen, ', count($stand['gruppen']), " Eigenschaften -> $datei\n";
        break;
    case 'anwenden': anwenden($db); break;
    case 'zurueck': zurueck($db, json_decode((string) file_get_contents($datei), true, 512, JSON_THROW_ON_ERROR)); break;
    case 'stand': zeige($db); break;
    case 'probe':
        foreach (['product_sorting', 'property_group'] as $t) {
            $db->exec("CREATE TEMPORARY TABLE yws_probe LIKE $t");
            $db->exec("INSERT INTO yws_probe SELECT * FROM $t");
            $db->exec("CREATE TEMPORARY TABLE $t LIKE yws_probe");
            $db->exec("INSERT INTO $t SELECT * FROM yws_probe");
            $db->exec('DROP TEMPORARY TABLE yws_probe');
        }
        // Ausgangslage wie live herstellen: ohne "Verfügbar", filterbar
        foreach (lies($db)['sortierungen'] as $z) {
            $f = array_values(array_filter(json_decode($z['fields'], true), fn ($k) => $k['field'] !== 'product.available'));
            $db->prepare('UPDATE product_sorting SET fields = ? WHERE id = UNHEX(?)')->execute([json_encode($f), $z['id']]);
        }
        $db->exec('UPDATE property_group SET filterable = 1');
        $vorher = lies($db);
        echo "-- Ausgangslage\n"; zeige($db);
        anwenden($db); anwenden($db);
        echo "-- nach zweimal anwenden\n"; zeige($db);
        zurueck($db, $vorher);
        echo lies($db) == $vorher ? "Rückweg stellt exakt wieder her: ja\n" : "Rückweg stellt exakt wieder her: NEIN\n";
        break;
    default: exit("Aufruf: php schritt9.php <sichern|anwenden|zurueck|stand|probe> [Ablage]\n");
}
