<?php declare(strict_types=1);

/*
 * Prüft mit eingeschaltetem Seiten-Cache, ob ein gerade verkaufter Artikel von der Startseite verschwindet.
 * NUR FÜR DIE TEST-VM (DDEV):  ddev exec php custom/plugins/YwsEisenbahnTheme/dev/cache-pruefung.php
 *
 * Der Cache wird nur in diesem Prozess eingeschaltet, keine Einstellung der VM wird geändert. Verkauft wird wie bei
 * einer Bestellung (Lagerbestand minus 1), aber ohne Bestellung und ohne Mail; danach wird der Bestand zurückgesetzt.
 */

use Shopware\Core\Content\Product\Stock\StockAlteration;
use Shopware\Core\Content\Product\Stock\StockStorage;
use Shopware\Core\Framework\Adapter\Kernel\KernelFactory;
use Shopware\Core\Framework\Context;
use Shopware\Core\Framework\Plugin\KernelPluginLoader\DbalKernelPluginLoader;
use Shopware\Core\Kernel;
use Symfony\Component\HttpFoundation\Request;

if (PHP_SAPI !== 'cli' || getenv('IS_DDEV_PROJECT') !== 'true') {
    fwrite(STDERR, "Abbruch: nur in DDEV auf der Test-VM.\n");
    exit(2);
}
$_SERVER['SHOPWARE_HTTP_CACHE_ENABLED'] = $_ENV['SHOPWARE_HTTP_CACHE_ENABLED'] = '1';
putenv('SHOPWARE_HTTP_CACHE_ENABLED=1');

$wurzel = dirname(__DIR__, 4);
require_once $wurzel . '/vendor/autoload_runtime.php';

return static function (array &$context) use ($wurzel) {
    ob_start(); // Ausgaben erst am Ende: sonst kann die nächste Seite keine Sitzung beginnen
    $classLoader = require $wurzel . '/vendor/autoload.php';
    $db = Kernel::getConnection();
    $kernel = KernelFactory::create(environment: 'prod', debug: false, classLoader: $classLoader, pluginLoader: new DbalKernelPluginLoader($classLoader, null, $db));
    $kernel->boot();
    $c = $kernel->getContainer();

    // eigener Zusatz an der Adresse: jeder Lauf beginnt mit einem leeren Cache-Eintrag
    $seite = 'http://eisenbahn.swmig.lan/?pruefung=' . bin2hex(random_bytes(4));
    $hole = static function () use ($kernel, $seite): array {
        $anfrage = Request::create($seite);
        $antwort = $kernel->handle($anfrage);
        $kernel->terminate($anfrage, $antwort);

        return [(string) $antwort->getContent(), $antwort->headers->get('age'), $antwort->getStatusCode()];
    };
    // nur der Abschnitt „Frisch eingetroffen“
    $neu = static function (string $html): string {
        $ab = strpos($html, 'yws-neu-raster');

        return $ab === false ? '' : substr($html, $ab, (int) strpos($html, '<footer', $ab) - $ab);
    };

    $hole();
    sleep(2);
    [$html, $alter] = $hole();
    preg_match_all('/name="lineItems\[([a-f0-9]{32})\]\[id\]"/', $neu($html), $t);
    $ids = array_values(array_unique($t[1]));
    echo 'Cache greift (Alter der zweiten Antwort in Sekunden): ' . ($alter ?? 'kein Cache') . "\n";

    $lies = static fn (string $id) => $db->fetchAssociative('SELECT stock, sales, available FROM product WHERE id = UNHEX(?) ORDER BY version_id LIMIT 1', [$id]);
    $id = null;
    foreach ($ids as $kandidat) {
        if ((int) $lies($kandidat)['stock'] === 1) {
            $id = $kandidat;
            break;
        }
    }
    if ($id === null) {
        fwrite(STDERR, 'Kein Artikel mit Bestand 1 unter „Frisch eingetroffen“ (' . \count($ids) . " gefunden).\n");
        exit(1);
    }

    $lager = new StockStorage($db, $c->get('event_dispatcher'));
    $vorher = $lies($id);
    $zeile = bin2hex(random_bytes(16));
    try {
        $lager->alter([new StockAlteration($zeile, $id, 0, 1)], Context::createCLIContext());
        $verkauft = $lies($id);
        echo "Verkauft: Bestand {$vorher['stock']} -> {$verkauft['stock']}, lieferbar {$verkauft['available']}\n";
        [$html] = $hole();
        echo 'Steht der verkaufte Artikel noch unter „Frisch eingetroffen“? ' . (str_contains($neu($html), $id) ? 'JA' : 'nein')
            . ' (Artikel im Abschnitt: ' . \count(array_unique(preg_match_all('/lineItems\[([a-f0-9]{32})\]\[id\]/', $neu($html), $n) ? $n[1] : [])) . ")\n";
    } finally {
        $lager->alter([new StockAlteration($zeile, $id, 1, 0)], Context::createCLIContext());
        $nachher = $lies($id);
        echo 'Zurückgesetzt: ' . ($nachher === $vorher ? 'Bestand, Verkäufe und Lieferbarkeit wie vorher' : 'ABWEICHUNG ' . json_encode([$vorher, $nachher])) . "\n";
    }
    exit(0);
};
