<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Services\ImageOptimizer;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminProjectController extends Controller
{
    public function index()
    {
        $projects = Project::orderBy('sort_order')
            ->orderByDesc('year')
            ->orderByDesc('id')
            ->get();

        return view('admin.projects.index', compact('projects'));
    }

    public function create()
    {
        return view('admin.projects.form', [
            'project' => new Project([
                'year' => (int) date('Y'),
                'featured' => true,
                'maintained' => false,
                'sort_order' => (Project::max('sort_order') ?? 0) + 1,
                'bg' => 'linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)',
            ]),
            'isEdit' => false,
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validateAndPrepare($request);
        $project = Project::create($data);

        return redirect()
            ->route('admin.projects.index')
            ->with('status', "Project \"{$project->title}\" created.");
    }

    public function edit(Project $project)
    {
        return view('admin.projects.form', [
            'project' => $project,
            'isEdit' => true,
        ]);
    }

    public function update(Request $request, Project $project)
    {
        $data = $this->validateAndPrepare($request, $project);
        $project->update($data);

        return redirect()
            ->route('admin.projects.index')
            ->with('status', "Project \"{$project->title}\" updated.");
    }

    public function destroy(Project $project)
    {
        $title = $project->title;
        $slug = $project->slug;
        $project->delete();

        if ($slug && Storage::disk('public')->exists("projects/{$slug}")) {
            Storage::disk('public')->deleteDirectory("projects/{$slug}");
        }

        return redirect()
            ->route('admin.projects.index')
            ->with('status', "Project \"{$title}\" deleted.");
    }

    private function validateAndPrepare(Request $request, ?Project $existing = null): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:140'],
            'slug' => ['nullable', 'string', 'max:160'],
            'year' => ['required', 'integer', 'min:2000', 'max:2099'],
            'url' => ['nullable', 'url', 'max:500'],
            'tools_input' => ['nullable', 'string', 'max:500'],
            'services_input' => ['nullable', 'string', 'max:500'],
            'bg' => ['nullable', 'string', 'max:255'],
            'intro' => ['nullable', 'string', 'max:3000'],
            'sort_order' => ['nullable', 'integer', 'min:-999', 'max:9999'],
            'image_url' => ['nullable', 'string', 'max:500'],
            'hero_url' => ['nullable', 'string', 'max:500'],
            'icon_url' => ['nullable', 'string', 'max:500'],
            'mockup_tablet_url' => ['nullable', 'string', 'max:500'],
            'mockup_phone_url' => ['nullable', 'string', 'max:500'],
            'gallery_urls' => ['nullable', 'string', 'max:3000'],
            'image_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'hero_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'icon_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'mockup_tablet_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'mockup_phone_file' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'gallery_files' => ['nullable', 'array', 'max:10'],
            'gallery_files.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
            'remove_gallery' => ['nullable', 'array'],
            'remove_gallery.*' => ['string'],
            'story_title' => ['nullable', 'array'],
            'story_title.*' => ['nullable', 'string', 'max:120'],
            'story_text' => ['nullable', 'array'],
            'story_text.*' => ['nullable', 'string', 'max:1500'],
        ]);

        $rawSlug = trim((string) ($validated['slug'] ?? ''));
        $baseSlug = Str::slug($rawSlug !== '' ? $rawSlug : $validated['title']);
        if ($baseSlug === '') {
            $baseSlug = 'project-' . time();
        }
        $slug = $this->uniqueSlug($baseSlug, $existing?->id);

        $parseList = static fn (?string $s): array => collect(explode(',', (string) $s))
            ->map(fn ($item) => trim($item))
            ->filter()
            ->values()
            ->all();

        $story = [];
        $titles = $validated['story_title'] ?? [];
        $texts = $validated['story_text'] ?? [];
        for ($i = 0; $i < 4; $i++) {
            $st = trim((string) ($titles[$i] ?? ''));
            $sx = trim((string) ($texts[$i] ?? ''));
            if ($st !== '' || $sx !== '') {
                $story[] = ['title' => $st !== '' ? $st : 'Step 0' . ($i + 1), 'text' => $sx];
            }
        }

        // Handle thumbnail upload or fallback URL
        $image = trim((string) ($validated['image_url'] ?? ''));
        if ($request->hasFile('image_file')) {
            $image = $this->storeAsset($request->file('image_file'), $slug, 'thumb');
        } elseif ($image === '' && $existing) {
            $image = $existing->image;
        } elseif ($image === '') {
            $image = '/assets/dummy/velo-fleet/thumb.svg';
        }

        // Handle hero upload or fallback URL
        $hero = trim((string) ($validated['hero_url'] ?? ''));
        if ($request->hasFile('hero_file')) {
            $hero = $this->storeAsset($request->file('hero_file'), $slug, 'hero');
        } elseif (
            $hero === ''
            || (str_starts_with($hero, '/assets/dummy/') && !str_starts_with($image, '/assets/dummy/'))
            || ($existing && $request->hasFile('image_file') && $hero === $existing->image)
        ) {
            $hero = $image;
        }

        // Handle optional featured showcase assets (icon, tablet mockup, phone mockup)
        $resolveOptionalAsset = function (string $key, string $prefix) use ($request, $validated, $existing, $slug): ?string {
            if ($request->boolean("clear_{$key}")) {
                return null;
            }
            if ($request->hasFile("{$key}_file")) {
                return $this->storeAsset($request->file("{$key}_file"), $slug, $prefix);
            }
            $url = trim((string) ($validated["{$key}_url"] ?? ''));
            if ($url !== '') {
                return $url;
            }

            return $existing?->{$key};
        };

        $icon = $resolveOptionalAsset('icon', 'icon');
        $mockupTablet = $resolveOptionalAsset('mockup_tablet', 'mockup-tablet');
        $mockupPhone = $resolveOptionalAsset('mockup_phone', 'mockup-phone');

        // Handle gallery: keep existing minus removed, then append uploaded or entered URLs
        $removeSet = array_flip($validated['remove_gallery'] ?? []);
        $gallery = collect($existing?->gallery ?? [])
            ->reject(fn ($path) => isset($removeSet[$path]))
            ->values()
            ->all();

        if (!empty($validated['gallery_urls'])) {
            $extraUrls = collect(preg_split('/[\r\n,]+/', $validated['gallery_urls']))
                ->map(fn ($u) => trim($u))
                ->filter()
                ->values()
                ->all();
            $gallery = array_values(array_unique(array_merge($gallery, $extraUrls)));
        }

        if ($request->hasFile('gallery_files')) {
            foreach ($request->file('gallery_files') as $idx => $file) {
                $gallery[] = $this->storeAsset($file, $slug, 'view-' . time() . '-' . ($idx + 1));
            }
        }

        return [
            'title' => $validated['title'],
            'slug' => $slug,
            'year' => (int) $validated['year'],
            'featured' => $request->boolean('featured'),
            'maintained' => $request->boolean('maintained'),
            'tools' => $parseList($validated['tools_input'] ?? ''),
            'services' => $parseList($validated['services_input'] ?? ''),
            'bg' => trim((string) ($validated['bg'] ?? '')) ?: 'linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)',
            'image' => $image,
            'hero' => $hero,
            'icon' => $icon,
            'mockup_tablet' => $mockupTablet,
            'mockup_phone' => $mockupPhone,
            'gallery' => $gallery,
            'url' => $validated['url'] ?: null,
            'intro' => $validated['intro'] ?: null,
            'story' => $story,
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ];
    }

    private function storeAsset(UploadedFile $file, string $slug, string $prefix): string
    {
        $maxWidth = match (true) {
            $prefix === 'icon' => 256,
            str_starts_with($prefix, 'mockup-') => 960,
            default => 1600,
        };

        return ImageOptimizer::storeOptimized($file, "projects/{$slug}", $prefix, $maxWidth);
    }

    private function uniqueSlug(string $base, ?int $ignoreId = null): string
    {
        $slug = $base;
        $counter = 2;
        while (
            Project::where('slug', $slug)
                ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $slug = "{$base}-{$counter}";
            $counter++;
        }

        return $slug;
    }
}
