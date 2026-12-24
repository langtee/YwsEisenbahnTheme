<?php declare(strict_types=1);

namespace YwsEisenbahnTheme\Subscriber;

use Shopware\Core\Content\Category\Service\NavigationLoaderInterface;
use Shopware\Core\Content\Category\Tree\TreeItem;
use Shopware\Core\Content\Product\Events\ProductListingCriteriaEvent;
use Shopware\Core\Content\Product\Events\ProductSearchCriteriaEvent;
use Shopware\Core\Framework\Struct\ArrayStruct;
use Shopware\Storefront\Page\Navigation\NavigationPageLoadedEvent;
use Shopware\Storefront\Page\Product\ProductPageCriteriaEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * Liefert, was Produktkarte und Kategoriekopf brauchen und Shopware nicht von selbst mitlädt.
 */
class KategorieSubscriber implements EventSubscriberInterface
{
    public function __construct(private readonly NavigationLoaderInterface $navigation)
    {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            ProductListingCriteriaEvent::class => 'ladeKartendaten',
            ProductSearchCriteriaEvent::class => 'ladeKartendaten',
            NavigationPageLoadedEvent::class => 'ladeReiter',
            ProductPageCriteriaEvent::class => 'ladeArtikeldaten',
        ];
    }

    public function ladeKartendaten(ProductListingCriteriaEvent $event): void
    {
        // Eigenschaften für die Merkmale, Kategorien für „Ähnliche ansehen“
        $event->getCriteria()->addAssociation('properties');
        $event->getCriteria()->addAssociation('categories');
    }

    public function ladeArtikeldaten(ProductPageCriteriaEvent $event): void
    {
        $event->getCriteria()->addAssociation('categories');
    }

    /**
     * Reiter: die Unterkategorien, auf der untersten Ebene die Geschwister.
     */
    public function ladeReiter(NavigationPageLoadedEvent $event): void
    {
        $context = $event->getSalesChannelContext();
        $kategorie = $event->getPage()->getCategory();
        if ($kategorie === null || $kategorie->getId() === $context->getSalesChannel()->getNavigationCategoryId()) {
            return;
        }

        $reiter = $this->kinder($kategorie->getId(), $kategorie->getId(), $event);
        if ($reiter === [] && $kategorie->getParentId() !== null) {
            $reiter = $this->kinder($kategorie->getId(), $kategorie->getParentId(), $event);
        }

        $event->getPage()->addExtension('ywsReiter', new ArrayStruct(['liste' => $reiter]));
    }

    private function kinder(string $aktiv, string $wurzel, NavigationPageLoadedEvent $event): array
    {
        $baum = $this->navigation->load($aktiv, $event->getSalesChannelContext(), $wurzel, 1);

        return array_values(array_map(
            static fn (TreeItem $eintrag) => $eintrag->getCategory(),
            array_filter($baum->getTree(), static fn (TreeItem $eintrag) => (bool) $eintrag->getCategory()->getVisible())
        ));
    }
}
