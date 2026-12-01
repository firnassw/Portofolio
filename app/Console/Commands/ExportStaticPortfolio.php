<?php

namespace App\Console\Commands;

use App\Models\Project;
use Illuminate\Console\Command;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\URL;

class ExportStaticPortfolio extends Command
{
    protected $signature = 'portfolio:export {--url= : Production base URL (defaults to SITE_URL or https://wahid-firnas.my.id)}';

    protected $description = 'Export all public portfolio pages and media assets into a static dist/ folder for Netlify.';

    public function handle(HttpKernel $kernel): int
    {
        $baseUrl = rtrim((string) ($this->option('url') ?: env('SITE_URL', 'https://wahid-firnas.my.id')), '/');
        if ($baseUrl === '') {
            $this->error('Production base URL cannot be empty.');
            return self::FAILURE;
        }

        $distPath = base_path('dist');
        if (File::exists($distPath)) {
            File::deleteDirectory($distPath);
        }
        File::makeDirectory($distPath, 0755, true);

        URL::forceRootUrl($baseUrl);
        config(['app.url' => $baseUrl]);

        $routes = [
            '/' => 'index.html',
            '/work' => 'work/index.html',
            '/about' => 'about/index.html',
            '/contact' => 'contact/index.html',
            '/imprint' => 'imprint/index.html',
            '/privacy' => 'privacy/index.html',
            '/terms' => 'terms/index.html',
            '/sitemap.xml' => 'sitemap.xml',
        ];

        $projects = Project::orderBy('sort_order')
            ->orderByDesc('year')
            ->orderBy('id')
            ->get(['slug']);

        foreach ($projects as $project) {
            $routes["/project/{$project->slug}"] = "project/{$project->slug}/index.html";
        }

        $exportedPages = 0;
        foreach ($routes as $uri => $relOut) {
            $request = Request::create($baseUrl . $uri, 'GET');
            $response = $kernel->handle($request);
            $status = $response->getStatusCode();
            $body = (string) $response->getContent();
            $kernel->terminate($request, $response);

            if ($status !== 200) {
                $this->error("Failed exporting {$uri}: HTTP {$status}");
                return self::FAILURE;
            }

            $outFile = $distPath . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relOut);
            File::ensureDirectoryExists(dirname($outFile));
            File::put($outFile, $body);
            $exportedPages++;
        }

        URL::forceRootUrl(null);

        // Branded 404 fallback page for Netlify
        File::put($distPath . DIRECTORY_SEPARATOR . '404.html', $this->buildNotFoundHtml($baseUrl));

        // Copy root public icons, manifest, and Google verification file
        $rootPublicFiles = [
            'favicon.ico',
            'favicon.svg',
            'favicon-16.png',
            'favicon-32.png',
            'favicon-48.png',
            'apple-touch-icon.png',
            'icon-192.png',
            'icon-512.png',
            'site.webmanifest',
            'llms.txt',
            'googlea56fa69fa6ac1717.html',
        ];
        foreach ($rootPublicFiles as $file) {
            $src = public_path($file);
            if (File::isFile($src)) {
                File::copy($src, $distPath . DIRECTORY_SEPARATOR . $file);
            }
        }

        // Write robots.txt with absolute Sitemap URL
        File::put(
            $distPath . DIRECTORY_SEPARATOR . 'robots.txt',
            "User-agent: *\nDisallow: /admin\n\nSitemap: {$baseUrl}/sitemap.xml\n"
        );

        // Copy public/assets (excluding dummy/ folder)
        $assetsSrc = public_path('assets');
        $assetsDst = $distPath . DIRECTORY_SEPARATOR . 'assets';
        if (File::isDirectory($assetsSrc)) {
            $this->copyFiltered($assetsSrc, $assetsDst, ['dummy']);
        }

        // Copy storage/app/public -> dist/storage (excluding .gitignore)
        $storageSrc = storage_path('app/public');
        $storageDst = $distPath . DIRECTORY_SEPARATOR . 'storage';
        if (File::isDirectory($storageSrc)) {
            $this->copyFiltered($storageSrc, $storageDst, ['.gitignore']);
        }

        $totalBytes = 0;
        foreach (File::allFiles($distPath) as $f) {
            $totalBytes += $f->getSize();
        }
        $totalMb = number_format($totalBytes / (1024 * 1024), 2);

        $this->info("Exported {$exportedPages} routes + 404 page to dist/ ({$totalMb} MB total).");

        return self::SUCCESS;
    }

    private function copyFiltered(string $sourceDir, string $targetDir, array $excludeNames): void
    {
        File::ensureDirectoryExists($targetDir);
        foreach (File::directories($sourceDir) as $dir) {
            $name = basename($dir);
            if (in_array($name, $excludeNames, true)) {
                continue;
            }
            $this->copyFiltered($dir, $targetDir . DIRECTORY_SEPARATOR . $name, $excludeNames);
        }
        foreach (File::files($sourceDir) as $file) {
            $name = $file->getFilename();
            if (in_array($name, $excludeNames, true)) {
                continue;
            }
            File::copy($file->getPathname(), $targetDir . DIRECTORY_SEPARATOR . $name);
        }
    }

    private function buildNotFoundHtml(string $baseUrl): string
    {
        $title = '404 – Page not found | Wahid Firnas';
        return <<<HTML
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{$title}</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/style.css">
</head>
<body>
  <main id="main" style="min-height:100svh;display:grid;place-items:center;padding:48px var(--gutter)">
    <div style="max-width:640px">
      <p class="eyebrow mono">Error 404</p>
      <h1 style="margin:12px 0 18px;font-size:clamp(54px,9vw,120px);line-height:.9;letter-spacing:-.05em">Page not found.</h1>
      <p style="margin:0 0 28px;color:var(--ink-2);font-size:18px;line-height:1.5">The page or case study you requested doesn’t exist or may have moved.</p>
      <div style="display:flex;flex-wrap:wrap;gap:12px">
        <a class="work__all" href="{$baseUrl}/">Back home →</a>
        <a class="work__all" href="{$baseUrl}/work">View projects</a>
      </div>
    </div>
  </main>
</body>
</html>
HTML;
    }
}
