<?php declare(strict_types=1);
/**
 * Hilfe für den Live-Gang. Im Shop-Ordner ausführen: php <Ablage>/werkzeug.php <pruefen|stand|kanal|sichern|notaus>
 * pruefen, stand, kanal lesen nur. sichern legt eine neue Datei an und überschreibt nie.
 * notaus ändert genau ein Feld: das Plugin YwsEisenbahnTheme wird in der Datenbank abgeschaltet.
 * Das Datenbank-Passwort wird nirgends ausgegeben.
 */
const WURZEL = '9de3ef2f833a4836a16fb94c6585a083';
const KATEGORIEN = [
    'Wurzel Modelleisenbahn' => WURZEL,
    'Spur G' => '08f4a60d883b46668c6b1cc038039b14',
    'Spur H0' => '7236a7dd4b4142169acea8a5fc938fc6',
    'Spur N' => '22adf534a55943538fa161894e4b69f5',
    'Gleismaterial' => 'e2168be118044eda8ec1d68b208e355f',
    'Zubehör' => '42a0de80f6454f4c85a0a88edf77829d',
    'Dampfmaschinen' => '16ed6585410d49bea731927e207c6bde',
    'Kataloge' => '489518c43fca4f629e29d7c947bd8107',
];

if (!is_file('vendor/autoload.php') || !is_file('bin/console')) {
    exit("Abbruch: Bitte im Shop-Ordner ausführen (dort, wo bin/console liegt).\n");
}
require getcwd() . '/vendor/autoload.php';
(new Symfony\Component\Dotenv\Dotenv())->usePutenv(false)->bootEnv(getcwd() . '/.env');
$u = parse_url((string) ($_SERVER['DATABASE_URL'] ?? $_ENV['DATABASE_URL'] ?? ''));
if (!isset($u['host'], $u['user'], $u['path'])) {
    exit("Abbruch: DATABASE_URL nicht lesbar.\n");
}
$host = $u['host'];
$port = (int) ($u['port'] ?? 3306);
$user = rawurldecode($u['user']);
$pass = rawurldecode($u['pass'] ?? '');
$name = ltrim($u['path'], '/');
$befehl = $argv[1] ?? '';

if ($befehl === 'sichern') {
    $ziel = $argv[2] ?? '';
    if ($ziel === '' || file_exists($ziel)) {
        exit("Abbruch: Bitte eine neue, noch nicht vorhandene Datei angeben.\n");
    }
    umask(0077);
    putenv('MYSQL_PWD=' . $pass);
    $cmd = sprintf(
        'bash -c %s',
        escapeshellarg(sprintf(
            'set -o pipefail; mysqldump --single-transaction --quick --no-tablespaces --routines --triggers -h %s -P %d -u %s %s | gzip > %s',
            escapeshellarg($host), $port, escapeshellarg($user), escapeshellarg($name), escapeshellarg($ziel)
        ))
    );
    passthru($cmd, $code);
    if ($code !== 0) {
        exit("Abbruch: Sicherung der Datenbank fehlgeschlagen (Code $code).\n");
    }
    $ende = (string) shell_exec('gzip -dc ' . escapeshellarg($ziel) . ' | tail -n 1');
    if (!str_contains($ende, 'Dump completed')) {
        exit("Abbruch: Die Sicherung ist unvollständig.\n");
    }
    printf("Datenbank gesichert: %s (%.0f MB), vollständig.\n", $ziel, filesize($ziel) / 1048576);
    exit(0);
}

$db = new PDO("mysql:host=$host;port=$port;dbname=$name;charset=utf8mb4", $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
if ($befehl === 'notaus') {
    $n = $db->exec("UPDATE plugin SET active = 0 WHERE name = 'YwsEisenbahnTheme' AND active = 1");
    echo $n === 1 ? "Plugin YwsEisenbahnTheme ist abgeschaltet.\n" : "Nichts geändert: Plugin war nicht aktiv.\n";
    exit(0);
}
$db->exec('SET SESSION TRANSACTION READ ONLY');
$q = static function (string $sql, array $p = []) use ($db): array {
    $s = $db->prepare($sql);
    $s->execute($p);

    return $s->fetchAll(PDO::FETCH_NUM);
};
$de = "(SELECT id FROM language WHERE name = 'Deutsch' LIMIT 1)";

$kanal = $q('SELECT LOWER(HEX(id)) FROM sales_channel WHERE navigation_category_id = UNHEX(?) AND active = 1', [WURZEL]);

if ($befehl === 'kanal') {
    if (count($kanal) !== 1) {
        fwrite(STDERR, 'Abbruch: ' . count($kanal) . " Kanäle mit der Wurzelkategorie Modelleisenbahn, erwartet 1.\n");
        exit(1);
    }
    echo $kanal[0][0], "\n";
    exit(0);
}

$zuweisung = $q("SELECT t.name, COALESCE(th.technical_name, th.name, '-'), LOWER(HEX(s.id))
    FROM sales_channel s JOIN sales_channel_translation t ON t.sales_channel_id = s.id AND t.language_id = $de
    LEFT JOIN theme_sales_channel x ON x.sales_channel_id = s.id LEFT JOIN theme th ON th.id = x.theme_id ORDER BY t.name");

if ($befehl === 'stand') {
    foreach ($zuweisung as $z) {
        echo implode(' | ', $z), "\n";
    }
    exit(0);
}
if ($befehl !== 'pruefen') {
    exit("Aufruf: php werkzeug.php <pruefen|stand|kanal|sichern DATEI|notaus>\n");
}

echo "== Versionen\n";
echo 'Shopware ', Composer\InstalledVersions::getPrettyVersion('shopware/core'), ' | PHP ', PHP_VERSION, "\n";
echo "== Plugins (Name | Version | installiert | aktiv)\n";
foreach ($q("SELECT name, version, IF(installed_at IS NULL, 'nein', 'ja'), IF(active = 1, 'ja', 'nein') FROM plugin ORDER BY name") as $z) {
    echo implode(' | ', $z), "\n";
}
echo "== Theme je Verkaufskanal (Kanal | Theme | Kennung)\n";
foreach ($zuweisung as $z) {
    echo implode(' | ', $z), "\n";
}
echo 'Kanal Eisenbahn eindeutig: ', count($kanal) === 1 ? 'ja (' . $kanal[0][0] . ')' : 'NEIN – STOPP', "\n";
echo "== Feste Kategorien (Name | vorhanden | aktiv | sichtbar)\n";
foreach (KATEGORIEN as $titel => $id) {
    $z = $q('SELECT active, visible FROM category WHERE id = UNHEX(?) LIMIT 1', [$id]);
    echo $titel, ' | ', $z === [] ? 'FEHLT' : 'ja | ' . ($z[0][0] ? 'ja' : 'NEIN') . ' | ' . ($z[0][1] ? 'ja' : 'NEIN'), "\n";
}
preg_match_all("/'([0-9a-f]{32})' => \[/", (string) @file_get_contents(__DIR__ . '/eigenschaften.txt'), $m);
if ($m[1] !== []) {
    $platz = implode(',', array_fill(0, count($m[1]), 'UNHEX(?)'));
    echo 'Feste Eigenschaften (Zustand, Karton, Digital): ', $q("SELECT COUNT(*) FROM property_group_option WHERE id IN ($platz)", $m[1])[0][0], ' von ', count($m[1]), " vorhanden\n";
}
echo "== Sortierungen (Schlüssel | aktiv | Verfügbar schon dabei)\n";
foreach ($q("SELECT url_key, active, IF(fields LIKE '%product.available%', 'ja', 'nein') FROM product_sorting WHERE active = 1 ORDER BY priority DESC") as $z) {
    echo implode(' | ', $z), "\n";
}
echo "== Filter-Eigenschaften (Name | filterbar)\n";
foreach ($q("SELECT t.name, g.filterable FROM property_group g JOIN property_group_translation t ON t.property_group_id = g.id AND t.language_id = $de WHERE t.name IN ('Karton', 'Orginalkarton', 'Analog / Digital') ORDER BY t.name") as $z) {
    echo $z[0], ' | ', $z[1] ? 'ja' : 'nein', "\n";
}
echo "== Speicherplatz\n";
printf("Frei im Shop-Dateisystem: %.1f GB\n", disk_free_space('.') / 1073741824);
echo 'public/theme belegt: ', trim((string) shell_exec('du -sh public/theme 2>/dev/null | cut -f1')), "\n";
echo "== Ziel frei\n";
echo 'custom/plugins/YwsEisenbahnTheme: ', file_exists('custom/plugins/YwsEisenbahnTheme') ? 'GIBT ES SCHON – STOPP' : 'noch nicht vorhanden', "\n";
