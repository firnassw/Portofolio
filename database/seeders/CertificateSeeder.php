<?php

namespace Database\Seeders;

use App\Models\Certificate;
use Illuminate\Database\Seeder;

class CertificateSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            [
                'title' => 'Google UX Design',
                'issuer' => 'Coursera · Google',
                'year' => 2026,
                'image' => '/assets/dummy/certs/ux-design.svg',
                'credential_url' => 'https://example.com/certificates/google-ux-design',
                'sort_order' => 1,
            ],
            [
                'title' => 'Laravel Full-Stack Dev',
                'issuer' => 'Dicoding Indonesia',
                'year' => 2026,
                'image' => '/assets/dummy/certs/laravel-fullstack.svg',
                'credential_url' => 'https://example.com/certificates/laravel-fullstack',
                'sort_order' => 2,
            ],
            [
                'title' => 'Business Analysis',
                'issuer' => 'IBM SkillsBuild',
                'year' => 2026,
                'image' => '/assets/dummy/certs/business-analysis.svg',
                'credential_url' => 'https://example.com/certificates/business-analysis',
                'sort_order' => 3,
            ],
            [
                'title' => 'Frontend Engineering',
                'issuer' => 'Meta · Coursera',
                'year' => 2025,
                'image' => '/assets/dummy/certs/frontend-engineering.svg',
                'credential_url' => 'https://example.com/certificates/frontend-engineering',
                'sort_order' => 4,
            ],
            [
                'title' => 'Database & SQL Systems',
                'issuer' => 'Oracle Academy',
                'year' => 2025,
                'image' => '/assets/dummy/certs/database-systems.svg',
                'credential_url' => 'https://example.com/certificates/database-systems',
                'sort_order' => 5,
            ],
            [
                'title' => 'AI-Assisted Engineering',
                'issuer' => 'DeepLearning.AI',
                'year' => 2025,
                'image' => '/assets/dummy/certs/ai-workflows.svg',
                'credential_url' => 'https://example.com/certificates/ai-workflows',
                'sort_order' => 6,
            ],
        ];

        foreach ($items as $item) {
            Certificate::updateOrCreate(
                ['title' => $item['title'], 'issuer' => $item['issuer']],
                $item
            );
        }
    }
}
