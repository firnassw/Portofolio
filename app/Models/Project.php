<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Project extends Model
{
    protected $fillable = [
        'title',
        'slug',
        'year',
        'featured',
        'maintained',
        'tools',
        'services',
        'bg',
        'image',
        'hero',
        'icon',
        'mockup_tablet',
        'mockup_phone',
        'gallery',
        'url',
        'intro',
        'story',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'featured' => 'boolean',
            'maintained' => 'boolean',
            'year' => 'integer',
            'sort_order' => 'integer',
            'tools' => 'array',
            'services' => 'array',
            'gallery' => 'array',
            'story' => 'array',
        ];
    }

    public function toFrontendArray(): array
    {
        return [
            'slug' => $this->slug,
            'title' => $this->title,
            'featured' => (bool) $this->featured,
            'maintained' => (bool) $this->maintained,
            'year' => (int) $this->year,
            'tools' => $this->tools ?? [],
            'services' => $this->services ?? [],
            'bg' => $this->bg,
            'image' => $this->image,
            'hero' => $this->hero ?: $this->image,
            'gallery' => $this->maintained ? [] : ($this->gallery ?? []),
            'url' => $this->url,
            'intro' => $this->intro,
            'story' => $this->story ?? [],
        ];
    }
}
