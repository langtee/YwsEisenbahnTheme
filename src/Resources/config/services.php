<?php declare(strict_types=1);

use Shopware\Core\Content\Media\File\FileSaver;
use Shopware\Storefront\Theme\ThemeService;
use Symfony\Component\DependencyInjection\Loader\Configurator\ContainerConfigurator;
use YwsEisenbahnTheme\Command\LogoSetzenCommand;

use function Symfony\Component\DependencyInjection\Loader\Configurator\service;

return static function (ContainerConfigurator $container): void {
    $container->services()->set(LogoSetzenCommand::class)
        ->args([service('media.repository'), service('theme.repository'), service(FileSaver::class), service(ThemeService::class)])
        ->tag('console.command');
};
