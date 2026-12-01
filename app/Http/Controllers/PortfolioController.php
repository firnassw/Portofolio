<?php

namespace App\Http\Controllers;

use App\Models\Certificate;
use App\Models\Project;
use Illuminate\Http\Request;

class PortfolioController extends Controller
{
    public function home()
    {
        $latestProjects = Project::orderByDesc('year')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->take(5)
            ->get();

        $featuredProjects = Project::where('featured', true)
            ->orderBy('sort_order')
            ->orderByDesc('year')
            ->orderByDesc('id')
            ->take(3)
            ->get();

        if ($featuredProjects->isEmpty()) {
            $featuredProjects = $latestProjects->take(3);
        }

        return view('pages.home', [
            'latestProjects' => $latestProjects,
            'featuredProjects' => $featuredProjects,
        ]);
    }

    public function work()
    {
        $projects = Project::orderBy('sort_order')
            ->orderByDesc('year')
            ->orderBy('id')
            ->get();

        $yearCounts = $projects->groupBy('year')
            ->map(fn ($group) => $group->count())
            ->sortKeysDesc();

        return view('pages.work', [
            'projects' => $projects,
            'yearCounts' => $yearCounts,
        ]);
    }

    public function project(Request $request, ?string $slug = null)
    {
        $projects = Project::orderBy('sort_order')
            ->orderByDesc('year')
            ->orderBy('id')
            ->get();

        abort_if($projects->isEmpty(), 404);

        $requestedSlug = $slug ?: $request->query('p');
        if ($requestedSlug) {
            $active = $projects->firstWhere('slug', $requestedSlug);
            abort_if(!$active, 404);
        } else {
            $active = $projects->first();
        }

        $activeIdx = max(0, $projects->search(fn (Project $p) => $p->id === $active->id));
        $nextIdx = ($activeIdx + 1) % $projects->count();
        $nextProject = $projects[$nextIdx];

        $projectsJson = json_encode(
            $projects->map(fn (Project $p) => $p->toFrontendArray())->values()->all(),
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
        );

        return view('pages.project', [
            'project' => $active,
            'projectIndex' => $activeIdx + 1,
            'nextProject' => $nextProject,
            'nextIndex' => $nextIdx + 1,
            'projects' => $projects,
            'projectsJson' => str_replace('</', '<\\/', $projectsJson),
        ]);
    }

    public function about()
    {
        $certificates = Certificate::orderByDesc('year')
            ->orderBy('sort_order')
            ->orderByDesc('id')
            ->take(8)
            ->get();

        return view('pages.about', [
            'certificates' => $certificates,
        ]);
    }

    public function contact()
    {
        return view('pages.contact');
    }

    public function legal(string $page)
    {
        $map = [
            'imprint' => ['title' => 'Imprint', 'desc' => 'Personal portfolio of Wahid Firnas, Information Systems student and web developer based in Yogyakarta, Indonesia. Contact: firnaswahid@gmail.com.'],
            'privacy' => ['title' => 'Privacy Policy', 'desc' => 'This portfolio stores no visitor tracking profiles or analytics cookies. Contact form details are only used to compose an email draft directly on your device.'],
            'terms' => ['title' => 'Terms & Conditions', 'desc' => 'All case studies, visual assets, and code presented on this site belong to Wahid Firnas unless otherwise noted with project collaborators.'],
        ];

        abort_unless(isset($map[$page]), 404);

        return view('pages.legal', [
            'activeNav' => '/' . $page,
            'heading' => $map[$page]['title'],
            'description' => $map[$page]['desc'],
        ]);
    }

    public function sitemap()
    {
        $projects = Project::orderByDesc('updated_at')->get(['slug', 'updated_at']);
        $urls = [
            ['loc' => url('/'), 'changefreq' => 'weekly', 'priority' => '1.0'],
            ['loc' => url('/work'), 'changefreq' => 'weekly', 'priority' => '0.9'],
            ['loc' => url('/about'), 'changefreq' => 'monthly', 'priority' => '0.8'],
            ['loc' => url('/contact'), 'changefreq' => 'monthly', 'priority' => '0.7'],
            ['loc' => url('/imprint'), 'changefreq' => 'yearly', 'priority' => '0.3'],
            ['loc' => url('/privacy'), 'changefreq' => 'yearly', 'priority' => '0.3'],
            ['loc' => url('/terms'), 'changefreq' => 'yearly', 'priority' => '0.3'],
        ];

        foreach ($projects as $project) {
            $urls[] = [
                'loc' => url('/project/' . $project->slug),
                'lastmod' => optional($project->updated_at)->toAtomString(),
                'changefreq' => 'monthly',
                'priority' => '0.8',
            ];
        }

        $xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n";
        $xml .= "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n";
        foreach ($urls as $u) {
            $xml .= "  <url>\n";
            $xml .= '    <loc>' . e($u['loc']) . "</loc>\n";
            if (!empty($u['lastmod'])) {
                $xml .= '    <lastmod>' . e($u['lastmod']) . "</lastmod>\n";
            }
            $xml .= '    <changefreq>' . e($u['changefreq']) . "</changefreq>\n";
            $xml .= '    <priority>' . e($u['priority']) . "</priority>\n";
            $xml .= "  </url>\n";
        }
        $xml .= "</urlset>\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }
}
