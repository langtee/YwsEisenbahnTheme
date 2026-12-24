<?php declare(strict_types=1);

namespace YwsEisenbahnTheme\Subscriber;

use Shopware\Core\Content\Product\Events\InvalidateProductCache;
use Shopware\Core\Content\Product\Events\ProductBackInStockEvent;
use Shopware\Core\Content\Product\Events\ProductNoLongerAvailableEvent;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;
use Symfony\Contracts\EventDispatcher\EventDispatcherInterface;

/**
 * Wird ein Artikel verkauft (oder wieder lieferbar), müssen die zwischengespeicherten Seiten sofort neu entstehen.
 * Shopware 6.7 tut das bei einem Verkauf nicht von selbst; die Startseite und die Listen zeigten ihn sonst weiter als lieferbar.
 */
class VerkaufSubscriber implements EventSubscriberInterface
{
    public function __construct(private readonly EventDispatcherInterface $dispatcher)
    {
    }

    public static function getSubscribedEvents(): array
    {
        return [
            ProductNoLongerAvailableEvent::class => 'leere',
            ProductBackInStockEvent::class => 'leere',
        ];
    }

    public function leere(ProductNoLongerAvailableEvent|ProductBackInStockEvent $event): void
    {
        // true: sofort leeren, nicht erst mit der geplanten Aufgabe
        $this->dispatcher->dispatch(new InvalidateProductCache($event->getIds(), true));
    }
}
