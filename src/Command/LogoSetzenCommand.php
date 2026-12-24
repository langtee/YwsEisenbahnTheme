<?php declare(strict_types=1);

namespace YwsEisenbahnTheme\Command;

use Shopware\Core\Content\Media\File\FileSaver;
use Shopware\Core\Content\Media\File\MediaFile;
use Shopware\Core\Framework\Context;
use Shopware\Core\Framework\DataAbstractionLayer\EntityRepository;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Criteria;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Filter\EqualsFilter;
use Shopware\Core\Framework\Uuid\Uuid;
use Shopware\Storefront\Theme\ThemeService;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

/**
 * Legt Logo und Favicon in die Medienverwaltung und trägt sie beim Theme ein.
 * Beliebig oft ausführbar: feste IDs, vorhandene Dateien werden nur ersetzt.
 */
#[AsCommand(name: 'yws-eisenbahn:logo', description: 'Setzt Logo und Favicon des neuen Eisenbahn-Themes')]
class LogoSetzenCommand extends Command
{
    private const DATEIEN = [
        'logo-kopf.svg' => ['image/svg+xml', ['sw-logo-desktop', 'sw-logo-tablet', 'sw-logo-mobile']],
        'logo-teilen.png' => ['image/png', ['sw-logo-share']],
        'favicon.png' => ['image/png', ['sw-logo-favicon']],
    ];

    public function __construct(
        private readonly EntityRepository $media,
        private readonly EntityRepository $themes,
        private readonly FileSaver $fileSaver,
        private readonly ThemeService $themeService,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $context = Context::createCLIContext();

        $criteria = (new Criteria())->addFilter(new EqualsFilter('technicalName', 'YwsEisenbahnTheme'));
        $themeId = $this->themes->searchIds($criteria, $context)->firstId();
        if ($themeId === null) {
            $io->error('Theme YwsEisenbahnTheme fehlt. Zuerst das Plugin installieren und aktivieren.');

            return self::FAILURE;
        }

        $config = [];
        foreach (self::DATEIEN as $datei => [$typ, $felder]) {
            $id = Uuid::fromStringToHex('yws-eisenbahn-theme-' . $datei);
            $this->speichere($id, \dirname(__DIR__) . '/Resources/logo/' . $datei, $typ, $context);
            foreach ($felder as $feld) {
                $config[$feld] = ['value' => $id];
            }
        }

        $this->themeService->updateTheme($themeId, $config, null, $context);
        $io->success('Logo und Favicon sind beim Theme eingetragen.');

        return self::SUCCESS;
    }

    private function speichere(string $id, string $pfad, string $typ, Context $context): void
    {
        if ($this->media->searchIds(new Criteria([$id]), $context)->firstId() === null) {
            $this->media->create([['id' => $id, 'private' => false]], $context);
        }

        // FileSaver verschiebt die Datei, deshalb eine Kopie übergeben
        $kopie = tempnam(sys_get_temp_dir(), 'yws');
        copy($pfad, $kopie);
        $name = 'yws-eisenbahn-' . pathinfo($pfad, \PATHINFO_FILENAME);
        $endung = pathinfo($pfad, \PATHINFO_EXTENSION);
        $this->fileSaver->persistFileToMedia(
            new MediaFile($kopie, $typ, $endung, (int) filesize($kopie)),
            $name,
            $id,
            $context
        );
        if (is_file($kopie)) {
            unlink($kopie);
        }
    }
}
