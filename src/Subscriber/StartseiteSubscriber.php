<?php declare(strict_types=1);

namespace YwsEisenbahnTheme\Subscriber;

use Shopware\Core\Content\Product\Aggregate\ProductVisibility\ProductVisibilityDefinition;
use Shopware\Core\Content\Category\CategoryEntity;
use Shopware\Core\Content\Product\ProductCollection;
use Shopware\Core\Content\Product\SalesChannel\SalesChannelProductEntity;
use Shopware\Core\Content\Product\SalesChannel\ProductAvailableFilter;
use Shopware\Core\Framework\Adapter\Cache\CacheTagCollector;
use Shopware\Core\Framework\DataAbstractionLayer\Cache\EntityCacheKeyGenerator;
use Shopware\Core\Framework\DataAbstractionLayer\EntityRepository;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Criteria;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Filter\EqualsFilter;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Filter\NotFilter;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Sorting\FieldSorting;
use Shopware\Core\Framework\Struct\ArrayStruct;
use Shopware\Core\System\SalesChannel\Entity\SalesChannelRepository;
use Shopware\Core\System\SalesChannel\SalesChannelContext;
use Shopware\Storefront\Page\Navigation\NavigationPageLoadedEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * Inhalte der Startseite: Spuren, Hauptbereiche und „Frisch eingetroffen“.
 * Kategorien sind an ihrer ID festgemacht. Fehlt eine oder hat sie nichts Lieferbares, entfällt die Kachel.
 */
class StartseiteSubscriber implements EventSubscriberInterface
{
    /** ID => [Schlüssel, Maßstab, Wagenbreite am PC, am Handy] */
    private const SPUREN = [
        '08f4a60d883b46668c6b1cc038039b14' => ['g', '1:22,5', 258, 88],
        '7236a7dd4b4142169acea8a5fc938fc6' => ['h0', '1:87', 67, 23],
        '22adf534a55943538fa161894e4b69f5' => ['n', '1:160', 36, 12],
    ];

    private const BEREICHE = [
        'e2168be118044eda8ec1d68b208e355f' => 'track',
        '42a0de80f6454f4c85a0a88edf77829d' => 'accessories',
        '16ed6585410d49bea731927e207c6bde' => 'steam',
        '489518c43fca4f629e29d7c947bd8107' => 'catalogs',
    ];

    private const NEUE = 8;

    /** so viele der neuesten Artikel kommen für die Auswahl in Frage */
    private const AUSWAHL = 200;

    /** Wurzelkategorie „Modelleisenbahn“: die anderen Shops laden nichts zusätzlich */
    private const WURZEL = '9de3ef2f833a4836a16fb94c6585a083';

    public function __construct(
        private readonly SalesChannelRepository $produkte,
        private readonly EntityRepository $kategorien,
        private readonly CacheTagCollector $cacheTags,
    ) {
    }

    public static function getSubscribedEvents(): array
    {
        return [NavigationPageLoadedEvent::class => 'lade'];
    }

    public function lade(NavigationPageLoadedEvent $event): void
    {
        if ($event->getRequest()->attributes->get('_route') !== 'frontend.home.page') {
            return;
        }
        $context = $event->getSalesChannelContext();
        if ($context->getSalesChannel()->getNavigationCategoryId() !== self::WURZEL) {
            return;
        }
        $sichtbar = $this->sichtbareKategorien(array_keys(self::SPUREN + self::BEREICHE), $context);

        $spuren = [];
        foreach (self::SPUREN as $id => [$schluessel, $massstab, $breit, $schmal]) {
            if (\in_array($id, $sichtbar, true) && $this->neueste($context, 1, $id)->count() > 0) {
                $spuren[] = ['id' => $id, 'key' => $schluessel, 'scale' => $massstab, 'breit' => $breit, 'schmal' => $schmal];
            }
        }

        // Die Kacheln haben feste Bilder; hier zählt nur, ob es im Bereich etwas Lieferbares gibt
        $bereiche = [];
        foreach (self::BEREICHE as $id => $schluessel) {
            if (\in_array($id, $sichtbar, true) && $this->neueste($context, 1, $id)->count() > 0) {
                $bereiche[] = ['id' => $id, 'key' => $schluessel];
            }
        }

        $neu = $this->frisch($context);

        // Damit der Seiten-Cache verfällt, sobald einer dieser Artikel verkauft wird
        if ($neu->count() > 0) {
            $this->cacheTags->addTag(...array_map(EntityCacheKeyGenerator::buildProductTag(...), array_values($neu->getIds())));
        }

        $event->getPage()->addExtension('ywsStart', new ArrayStruct(['spuren' => $spuren, 'bereiche' => $bereiche, 'neu' => $neu]));
    }

    /**
     * „Frisch eingetroffen“: die neuesten, aber höchstens zwei aus derselben untersten Kategorie,
     * damit nicht eine Lieferung gleicher Teile alles füllt. Reicht das nicht, wird mit den nächsten aufgefüllt.
     */
    private function frisch(SalesChannelContext $context): ProductCollection
    {
        $gewaehlt = [];
        $uebrig = [];
        $zaehler = [];
        foreach ($this->neueste($context, self::AUSWAHL, null, ['categories']) as $produkt) {
            $unterste = $this->untersteKategorien($produkt);
            $voll = array_filter($unterste, static fn (string $id) => ($zaehler[$id] ?? 0) >= 2);
            if ($voll !== []) {
                $uebrig[] = $produkt->getId();
                continue;
            }
            foreach ($unterste as $id) {
                $zaehler[$id] = ($zaehler[$id] ?? 0) + 1;
            }
            $gewaehlt[] = $produkt->getId();
            if (\count($gewaehlt) === self::NEUE) {
                break;
            }
        }
        $ids = \array_slice([...$gewaehlt, ...$uebrig], 0, self::NEUE);
        if ($ids === []) {
            return new ProductCollection();
        }

        $criteria = new Criteria($ids);
        foreach (['cover.media.thumbnails', 'properties', 'categories', 'deliveryTime'] as $verknuepfung) {
            $criteria->addAssociation($verknuepfung);
        }

        /** @var ProductCollection $produkte */
        $produkte = $this->produkte->search($criteria, $context)->getEntities();
        $produkte->sortByIdArray($ids);

        return $produkte;
    }

    /** @return list<string> die tiefsten Kategorien dieses Shops, in denen der Artikel liegt */
    private function untersteKategorien(SalesChannelProductEntity $produkt): array
    {
        $kategorien = array_filter(
            $produkt->getCategories()?->getElements() ?? [],
            static fn (CategoryEntity $k) => str_contains((string) $k->getPath(), self::WURZEL),
        );
        if ($kategorien === []) {
            return [];
        }
        $tiefe = max(array_map(static fn (CategoryEntity $k) => $k->getLevel(), $kategorien));

        return array_values(array_map(
            static fn (CategoryEntity $k) => $k->getId(),
            array_filter($kategorien, static fn (CategoryEntity $k) => $k->getLevel() === $tiefe),
        ));
    }

    /** @param list<string> $verknuepfungen */
    private function neueste(SalesChannelContext $context, int $anzahl, ?string $kategorie = null, array $verknuepfungen = []): ProductCollection
    {
        $criteria = new Criteria();
        $criteria->setLimit($anzahl);
        $criteria->addFilter(
            new ProductAvailableFilter($context->getSalesChannelId(), ProductVisibilityDefinition::VISIBILITY_ALL),
            new EqualsFilter('available', true),
            new NotFilter(NotFilter::CONNECTION_AND, [new EqualsFilter('coverId', null)]),
            new EqualsFilter('parentId', null),
        );
        if ($kategorie !== null) {
            $criteria->addFilter(new EqualsFilter('categoriesRo.id', $kategorie));
        }
        $criteria->addSorting(new FieldSorting('createdAt', FieldSorting::DESCENDING), new FieldSorting('productNumber', FieldSorting::DESCENDING));
        foreach ($verknuepfungen as $verknuepfung) {
            $criteria->addAssociation($verknuepfung);
        }

        /** @var ProductCollection $treffer */
        $treffer = $this->produkte->search($criteria, $context)->getEntities();

        return $treffer;
    }

    /**
     * @param list<string> $ids
     *
     * @return list<string>
     */
    private function sichtbareKategorien(array $ids, SalesChannelContext $context): array
    {
        $criteria = new Criteria($ids);
        $criteria->addFilter(new EqualsFilter('active', true), new EqualsFilter('visible', true));

        /** @var list<string> $gefunden */
        $gefunden = $this->kategorien->searchIds($criteria, $context->getContext())->getIds();

        return $gefunden;
    }
}
