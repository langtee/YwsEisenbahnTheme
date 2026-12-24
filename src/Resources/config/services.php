<?php declare(strict_types=1);

use Shopware\Core\Content\Media\File\FileSaver;
use Shopware\Storefront\Theme\ThemeService;
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;
use Shopware\Core\Content\Category\Service\NavigationLoader;
use YwsEisenbahnTheme\Command\LogoSetzenCommand;
use YwsEisenbahnTheme\Subscriber\KategorieSubscriber;
use YwsEisenbahnTheme\Subscriber\StartseiteSubscriber;
use YwsEisenbahnTheme\Subscriber\VerkaufSubscriber;
use Shopware\Core\Framework\Adapter\Cache\CacheTagCollector;
use YwsEisenbahnTheme\Twig\ProduktExtension;

use function Symfony\Component\DependencyInjection\Loader\Configurator\service;

return static function (ContainerConfigurator $container): void {
    $container->services()->set(LogoSetzenCommand::class)
        ->args([service('media.repository'), service('theme.repository'), service(FileSaver::class), service(ThemeService::class)])
        ->tag('console.command');

    $container->services()->set(KategorieSubscriber::class)
        ->args([service(NavigationLoader::class)])
        ->tag('kernel.event_subscriber');

    $container->services()->set(ProduktExtension::class)->tag('twig.extension');

    $container->services()->set(StartseiteSubscriber::class)
        ->args([service('sales_channel.product.repository'), service('category.repository'), service(CacheTagCollector::class)])
        ->tag('kernel.event_subscriber');

    $container->services()->set(VerkaufSubscriber::class)
        ->args([service('event_dispatcher'), service('logger')])
        ->tag('kernel.event_subscriber');
};
