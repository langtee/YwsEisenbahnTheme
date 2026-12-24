<?php declare(strict_types=1);
/**
 * Beleg-Logo für Rechnung und Lieferschein im Kanal Modelleisenbahn. Im Shop-Ordner: php <Ablage>/beleglogo.php <Befehl> [Ablage]
 *   sichern   alte Werte nach <Ablage>/alt.json und den Gesamtstand nach <Ablage>/vorher.json (überschreibt nie)
 *   anwenden  lädt <Ablage>/logo-rechnung.svg als Medium hoch und trägt es NUR in den zwei Konfigurationen ein
 *   zurueck   setzt die zwei Konfigurationen auf die alten Werte (das hochgeladene Medium bleibt unbenutzt liegen)
 *   pruefen   liest nur: was weicht vom Stand vorher ab?
 *   probe     NUR auf der Test-VM: alles in einer Klammer, die zurückgerollt wird, mit Beleg-Vorschau
 */
use Doctrine\DBAL\Connection;
use Shopware\Core\Framework\Adapter\Kernel\KernelFactory;
use Shopware\Core\Framework\Context;
use Shopware\Core\Framework\Plugin\KernelPluginLoader\DbalKernelPluginLoader;
use Shopware\Core\Framework\Uuid\Uuid;

const KANAL = 'ff0826fd019b4813b12276f4d5c3a755';
const KONFIGS = ['invoice' => '3e20645a8e6e4873ae428eeeabea7d41', 'delivery_note' => '8d1975c09a0d4658b6151478b1e18079'];
const NAME = 'logo-rechnung-eisenbahn';

$loader = require getcwd() . '/vendor/autoload.php';
(new Symfony\Component\Dotenv\Dotenv())->bootEnv(getcwd() . '/.env');
$kernel = KernelFactory::create(environment: 'prod', debug: false, classLoader: $loader, pluginLoader: new DbalKernelPluginLoader($loader, null, Shopware\Core\Kernel::getConnection()));
$kernel->boot();
$c = $kernel->getContainer();
$db = $c->get(Connection::class);
$context = Context::createCLIContext();
$befehl = $argv[1] ?? '';
$ablage = $argv[2] ?? __DIR__;

function stand(Connection $db, string $bis): array
{
    return [
        'konfigurationen' => $db->fetchAllAssociativeIndexed('SELECT LOWER(HEX(id)) id, name, `global`, LOWER(HEX(logo_id)) logo, SHA1(CONCAT_WS("|", config, filename_prefix, filename_suffix, document_number, name, `global`, HEX(document_type_id))) texte FROM document_base_config ORDER BY id'),
        'zuordnung' => $db->fetchFirstColumn('SELECT CONCAT_WS("|", HEX(document_base_config_id), IFNULL(HEX(sales_channel_id), "alle"), HEX(document_type_id)) FROM document_base_config_sales_channel ORDER BY 1'),
        'nummernkreise' => $db->fetchFirstColumn('SELECT SHA1(CONCAT_WS("|", HEX(id), pattern, start, HEX(type_id), `global`)) FROM number_range ORDER BY id'),
        'zaehler' => $db->fetchAllKeyValue('SELECT HEX(number_range_id), `last_value` FROM number_range_state ORDER BY number_range_id'),
        'belege' => $db->fetchAssociative('SELECT COUNT(*) anzahl, BIT_XOR(CRC32(CONCAT_WS("|", HEX(id), document_number, config, HEX(document_media_file_id), HEX(document_a11y_media_file_id), updated_at))) pruefsumme FROM document WHERE created_at < ?', [$bis]),
    ];
}

function abgleich(Connection $db): void
{
    foreach (KONFIGS as $art => $id) {
        $kanaele = $db->fetchFirstColumn('SELECT LOWER(HEX(sales_channel_id)) FROM document_base_config_sales_channel WHERE document_base_config_id = UNHEX(?)', [$id]);
        if ($kanaele !== [KANAL]) {
            exit("Abbruch: die Konfiguration für $art gilt nicht allein für den Kanal Modelleisenbahn. Nichts geändert.\n");
        }
    }
}

// Der Upload-Dienst ist nicht öffentlich; der Beleg-Erzeuger hält einen.
function erzeuger($c) { $d = $c->get(Shopware\Core\Checkout\Document\Controller\DocumentController::class); return (new ReflectionProperty($d, 'documentGenerator'))->getValue($d); }
function dienst($c, string $name) { $g = erzeuger($c); return (new ReflectionProperty($g, $name))->getValue($g); }

function anwenden($c, Connection $db, Context $context, string $svg): string
{
    abgleich($db);
    $mediaId = $db->fetchOne('SELECT LOWER(HEX(id)) FROM media WHERE file_name = ? AND file_extension = "svg"', [NAME]);
    if (!$mediaId) {
        // derselbe Medien-Ordner wie das bisherige Logo, öffentlich wie dieses
        $ordner = $db->fetchOne('SELECT LOWER(HEX(m.media_folder_id)) FROM media m JOIN document_base_config k ON k.logo_id = m.id WHERE k.id = UNHEX(?)', [KONFIGS['invoice']]);
        $mediaId = Uuid::randomHex();
        $c->get('media.repository')->create([['id' => $mediaId, 'private' => false, 'mediaFolderId' => $ordner ?: null]], $context);
        dienst($c, 'mediaService')->saveFile((string) file_get_contents($svg), 'svg', 'image/svg+xml', NAME, $context, null, $mediaId, false);
    }
    $n = 0;
    foreach (KONFIGS as $id) {
        if ($db->fetchOne('SELECT LOWER(HEX(logo_id)) FROM document_base_config WHERE id = UNHEX(?)', [$id]) === $mediaId) {
            continue;
        }
        $c->get('document_base_config.repository')->update([['id' => $id, 'logoId' => $mediaId]], $context);
        ++$n;
    }
    echo "Geändert: $n Konfigurationen.\n";

    return $mediaId;
}

switch ($befehl) {
    case 'sichern':
        abgleich($db);
        foreach (['alt.json', 'vorher.json'] as $d) {
            if (file_exists("$ablage/$d")) { exit("Abbruch: $ablage/$d gibt es schon.\n"); }
        }
        $alt = $db->fetchAllAssociative('SELECT LOWER(HEX(id)) id, name, LOWER(HEX(logo_id)) logo, updated_at FROM document_base_config WHERE id IN (UNHEX(?), UNHEX(?))', array_values(KONFIGS));
        $bis = (string) $db->fetchOne('SELECT UTC_TIMESTAMP(3)');
        file_put_contents("$ablage/alt.json", json_encode($alt, JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR));
        file_put_contents("$ablage/vorher.json", json_encode(['bis' => $bis, 'stand' => stand($db, $bis)], JSON_THROW_ON_ERROR));
        foreach ($alt as $z) { echo 'Gesichert: ', $z['name'], ' | Logo alt ', $z['logo'], "\n"; }
        break;
    case 'anwenden':
        if (!is_file("$ablage/alt.json")) { exit("Abbruch: erst sichern.\n"); }
        anwenden($c, $db, $context, "$ablage/logo-rechnung.svg");
        break;
    case 'zurueck':
        foreach (json_decode((string) file_get_contents("$ablage/alt.json"), true, 512, JSON_THROW_ON_ERROR) as $z) {
            $c->get('document_base_config.repository')->update([['id' => $z['id'], 'logoId' => $z['logo']]], $context);
            echo 'Zurückgesetzt: ', $z['name'], "\n";
        }
        break;
    case 'pruefen':
        $v = json_decode((string) file_get_contents("$ablage/vorher.json"), true, 512, JSON_THROW_ON_ERROR);
        $jetzt = json_decode(json_encode(stand($db, $v['bis'])), true);
        foreach ($jetzt['konfigurationen'] as $id => $z) {
            $a = $v['stand']['konfigurationen'][$id];
            $logo = $db->fetchOne('SELECT CONCAT(file_name, ".", file_extension) FROM media WHERE id = UNHEX(?)', [$z['logo'] ?? str_repeat('0', 32)]);
            echo str_pad((string) $z['name'], 34), ' Logo ', str_pad($logo ?: '-', 30), $z['logo'] === $a['logo'] ? 'Logo unverändert' : 'Logo NEU', ' | Texte ', $z['texte'] === $a['texte'] ? 'unverändert' : 'GEÄNDERT', "\n";
        }
        echo 'Konfigurationen gleich viele: ', count($jetzt['konfigurationen']) === count($v['stand']['konfigurationen']) ? 'ja' : 'NEIN', "\n";
        foreach (['zuordnung' => 'Zuordnung zu Kanälen', 'nummernkreise' => 'Nummernkreise (Einstellungen)', 'zaehler' => 'Nummernkreise (Zählerstände)', 'belege' => 'Bestehende Belege'] as $k => $titel) {
            echo $titel, ': ', $jetzt[$k] == $v['stand'][$k] ? 'unverändert' : 'ABWEICHUNG', $k === 'belege' ? ' (' . $jetzt[$k]['anzahl'] . ' Belege)' : '', "\n";
        }
        break;
    case 'probe':
        if (!getenv('IS_DDEV_PROJECT')) { exit("Abbruch: probe nur auf der Test-VM.\n"); }
        $gen = erzeuger($c);
        $o = $db->fetchAssociative("SELECT LOWER(HEX(id)) id, deep_link_code FROM `order` WHERE order_number = 'BSP-10001' AND version_id = UNHEX('0FA91CE3E96A4BC2BE4BD9CE752C3425')");
        $bis = (string) $db->fetchOne('SELECT UTC_TIMESTAMP(3)');
        $vorher = stand($db, $bis);
        $medien = (int) $db->fetchOne('SELECT COUNT(*) FROM media');
        $aus = [];
        $pfad = null;
        $db->beginTransaction();
        try {
            $mediaId = anwenden($c, $db, $context, "$ablage/logo-rechnung.svg");
            anwenden($c, $db, $context, "$ablage/logo-rechnung.svg");
            $pfad = $db->fetchOne('SELECT path FROM media WHERE id = UNHEX(?)', [$mediaId]);
            $db->executeStatement('UPDATE `order` SET sales_channel_id = UNHEX(?) WHERE id = UNHEX(?)', [KANAL, $o['id']]);
            foreach (array_keys(KONFIGS) as $art) {
                $op = new Shopware\Core\Checkout\Document\Struct\DocumentGenerateOperation($o['id'], 'pdf', [], null, false, true);
                $aus[$art] = base64_encode($gen->preview($art, $op, $o['deep_link_code'], $context)->getContent());
            }
        } finally {
            $db->rollBack();
            if ($pfad && is_file(getcwd() . '/public/' . $pfad)) { unlink(getcwd() . '/public/' . $pfad); }
        }
        $aus['unveraendert'] = stand($db, $bis) == $vorher && $medien === (int) $db->fetchOne('SELECT COUNT(*) FROM media');
        echo "\nJSON:", json_encode($aus);
        break;
    default:
        exit("Aufruf: php beleglogo.php <sichern|anwenden|zurueck|pruefen|probe> [Ablage]\n");
}
