<?php declare(strict_types=1);

namespace YwsEisenbahnTheme\Twig;

use Shopware\Core\Content\Product\ProductEntity;
use Twig\Extension\AbstractExtension;
use Twig\TwigFilter;
use Twig\TwigFunction;

/**
 * Regeln, die Produktkarte und Artikelseite gemeinsam brauchen.
 * Merkmale kommen nur aus vorhandenen Eigenschaften, erkannt an der ID; nichts wird aus dem Titel geraten.
 */
class ProduktExtension extends AbstractExtension
{
    private const OPTIONEN = [
        'd74c6b7531df412296fa6c7eebb8a06b' => ['new'],
        'fe9773892ed04fa887d582f01bb6c820' => ['mint'],
        '522b87568be743af88252ebdb1717447' => ['mint', 'withBox'],
        '5930db420f0e431197d21d0c13fa5177' => ['used'],
        'de401e32aa3f499d95e1cf6c27240d5c' => ['used', 'withBox'],
        '4bc5166f9b0241d1ba7e56af51581534' => ['used', 'withBox'],
        'a65338fdc6794e46b31397097051dc04' => ['used', 'withBox'],
        'e04304b46ee14a4eb5fc599682c21b29' => ['used', 'noBox'],
        'b1615a2e4b7c400ba29266108f9aa0c6' => ['used', 'noBox'],
        '5b3631c5d6d94d95a5f6a577d7a6cd5c' => ['used', 'noBox'],
        'a8515f03fe424d05bc8021134e08f614' => ['tinker'],
        '112860c958d6416c9bc6167ffc151f8f' => ['withBox'],
        '1183a98e8a10459abffd70f321332841' => ['noBox'],
        '6efdc39430a246cba8ce6fb2c45f9c8a' => ['digital'],
    ];

    /** Optionen der Gruppe „Gebrauchtzustand“: ihr Wortlaut steht auf der Artikelseite. */
    private const ZUSTANDSTEXTE = [
        'de401e32aa3f499d95e1cf6c27240d5c', '4bc5166f9b0241d1ba7e56af51581534', 'a65338fdc6794e46b31397097051dc04',
        'e04304b46ee14a4eb5fc599682c21b29', 'b1615a2e4b7c400ba29266108f9aa0c6', '5b3631c5d6d94d95a5f6a577d7a6cd5c',
        'a8515f03fe424d05bc8021134e08f614',
    ];

    /** „Siehe Bilder“ sagt nichts über den Zustand und wird nirgends gezeigt. */
    private const NICHTSSAGEND = ['ae9fa3a0fa2e4983abb6d05613acea8e'];

    public function getFunctions(): array
    {
        return [
            new TwigFunction('yws_merkmale', $this->merkmale(...)),
            new TwigFunction('yws_zustandstext', $this->zustandstext(...)),
            new TwigFunction('yws_aehnlich', $this->aehnlich(...)),
            new TwigFunction('yws_restoptionen', $this->restoptionen(...)),
            new TwigFunction('yws_zustandsangabe', $this->zustandsangabe(...)),
        ];
    }

    public function getFilters(): array
    {
        return [new TwigFilter('yws_kurztext', $this->kurztext(...))];
    }

    /**
     * @return list<string> in fester Reihenfolge: Zustand, Karton, Digital
     */
    public function merkmale(ProductEntity $produkt): array
    {
        $gefunden = [];
        foreach ($this->optionen($produkt) as $id => $name) {
            foreach (self::OPTIONEN[$id] ?? [] as $merkmal) {
                $gefunden[$merkmal] = true;
            }
        }

        // Widersprüche: lieber nichts sagen als etwas Falsches
        if (isset($gefunden['withBox'], $gefunden['noBox'])) {
            unset($gefunden['withBox'], $gefunden['noBox']);
        }
        if (isset($gefunden['new'], $gefunden['used'])) {
            unset($gefunden['new'], $gefunden['used']);
        }
        // „Neuwertig“ steht für sich
        if (isset($gefunden['mint'])) {
            unset($gefunden['used']);
        }

        return array_values(array_filter(
            ['new', 'mint', 'used', 'tinker', 'withBox', 'noBox', 'digital'],
            static fn (string $merkmal) => isset($gefunden[$merkmal])
        ));
    }

    public function zustandstext(ProductEntity $produkt): string
    {
        $texte = array_intersect_key($this->optionen($produkt), array_flip(self::ZUSTANDSTEXTE));

        return implode(' / ', array_map('trim', $texte));
    }

    /**
     * Angabe für Suchmaschinen. Ohne gepflegten Zustand lieber keine.
     */
    public function zustandsangabe(ProductEntity $produkt): ?string
    {
        $merkmale = $this->merkmale($produkt);
        if (array_intersect($merkmale, ['mint', 'used', 'tinker']) !== []) {
            return 'https://schema.org/UsedCondition';
        }

        return \in_array('new', $merkmale, true) ? 'https://schema.org/NewCondition' : null;
    }

    /**
     * Optionen, die NICHT schon im Kasten auf der Artikelseite stehen.
     *
     * @return list<string> Options-IDs
     */
    public function restoptionen(ProductEntity $produkt): array
    {
        $merkmale = $this->merkmale($produkt);
        if (\in_array('mint', $merkmale, true)) {
            $merkmale[] = 'used'; // „Neuwertig“ schließt „Gebraucht“ mit ein
        }

        $rest = [];
        foreach (array_keys($this->optionen($produkt)) as $id) {
            $imKasten = \in_array($id, self::ZUSTANDSTEXTE, true)
                || \in_array($id, self::NICHTSSAGEND, true)
                || (isset(self::OPTIONEN[$id]) && array_diff(self::OPTIONEN[$id], $merkmale) === []);
            if (!$imKasten) {
                $rest[] = $id;
            }
        }

        return $rest;
    }

    /**
     * Ziel von „Ähnliche ansehen“: die tiefste Unterkategorie des Artikels in diesem Shop.
     * Ist man dort schon ($hier), gibt es keinen Link.
     */
    public function aehnlich(ProductEntity $produkt, string $wurzel, ?string $hier = null): ?string
    {
        $ziele = [];
        foreach ($produkt->getCategories() ?? [] as $kategorie) {
            if ($kategorie->getActive() && $kategorie->getVisible() && $kategorie->getType() === 'page'
                && str_contains((string) $kategorie->getPath(), '|' . $wurzel . '|')) {
                $ziele[$kategorie->getLevel()][$kategorie->getTranslation('name') . $kategorie->getId()] = $kategorie->getId();
            }
        }
        if ($ziele === []) {
            return null;
        }
        $tiefste = $ziele[max(array_keys($ziele))];
        if ($hier !== null && \in_array($hier, $tiefste, true)) {
            return null;
        }
        ksort($tiefste);

        return reset($tiefste);
    }

    /**
     * Anfang der Beschreibung ohne HTML und ohne den wiederholten Titel. Die Zeilenzahl begrenzt das CSS.
     */
    public function kurztext(?string $html, string $titel): string
    {
        $text = preg_replace('#<(br|/p|/div|/li|/h[1-6]|/tr)\b[^>]*>#i', ' ', (string) $html);
        $text = html_entity_decode(strip_tags((string) $text), \ENT_QUOTES | \ENT_HTML5, 'UTF-8');
        $text = trim((string) preg_replace('/[\s\x{00A0}]+/u', ' ', $text));

        // Titel Wort für Wort vergleichen: in den Daten stehen oft doppelte Leerzeichen oder Kommas dazwischen
        $worte = preg_split('/[\s\x{00A0},.]+/u', $titel, -1, \PREG_SPLIT_NO_EMPTY) ?: [];
        if ($worte !== []) {
            $muster = '/^(?:' . implode('[\s,.]*', array_map(static fn (string $w) => preg_quote($w, '/'), $worte)) . '(?![\p{L}\p{N}])[\s,.:;–—-]*)+/iu';
            $text = (string) preg_replace($muster, '', $text);
        }

        return mb_substr($text, 0, 200);
    }

    /**
     * @return array<string, string> Options-ID => Name
     */
    private function optionen(ProductEntity $produkt): array
    {
        $optionen = [];
        foreach ($produkt->getProperties() ?? [] as $option) {
            $optionen[$option->getId()] = (string) $option->getTranslation('name');
        }
        // Die Artikelseite liefert die Eigenschaften nach Gruppen sortiert
        foreach ($produkt->getSortedProperties() ?? [] as $gruppe) {
            foreach ($gruppe->getOptions() ?? [] as $option) {
                $optionen[$option->getId()] = (string) $option->getTranslation('name');
            }
        }

        return $optionen;
    }
}
