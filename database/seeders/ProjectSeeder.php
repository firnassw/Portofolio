<?php

namespace Database\Seeders;

use App\Models\Project;
use Illuminate\Database\Seeder;

class ProjectSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            [
                'slug' => 'velo-fleet',
                'title' => 'Velo Fleet',
                'featured' => true,
                'maintained' => false,
                'year' => 2025,
                'tools' => ['HTML', 'CSS', 'JavaScript'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#2a1010,#7d1b14 55%,#141414)',
                'url' => 'https://velo-fleet.example/',
                'intro' => 'Velo Fleet rents commercial vans, scissor lifts, and heavy utility vehicles for regional crews. This dummy case study brings the entire fleet onto a single fast page.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Customers needed to see right away which vehicles were available and what license requirements applied before calling in.'],
                    ['title' => 'Idea', 'text' => 'Put the fleet cards first and summarize rental requirements in four plain bullets instead of fine print.'],
                    ['title' => 'Solution', 'text' => 'Hand-built with semantic HTML, CSS, and vanilla JavaScript: live vehicle categories, quick inquiry flow, and fast mobile loading.'],
                    ['title' => 'Result', 'text' => 'Visitors move from comparing payloads to sending a booking request in only a few clicks.'],
                ],
                'sort_order' => 1,
            ],
            [
                'slug' => 'pinecrest-forestry',
                'title' => 'Pinecrest Forestry',
                'featured' => true,
                'maintained' => false,
                'year' => 2025,
                'tools' => ['React', 'TypeScript', 'Vite', 'Tailwind CSS'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#203a1e,#4b7c32 55%,#1a2918)',
                'url' => 'https://pinecrest-forestry.example/',
                'intro' => 'A demo portal for a community forestry co-op: Pinecrest Forestry highlights woodland stewardship and puts field updates front and center.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Seasonal trail closures and forestry updates used to live in scattered PDFs that nobody checked on the go.'],
                    ['title' => 'Idea', 'text' => 'Treat live field dispatches as the centerpiece of the homepage rather than hiding news in a sub-menu.'],
                    ['title' => 'Solution', 'text' => 'Built with React, TypeScript, Vite, and Tailwind CSS for instant route transitions and crisp photography.'],
                    ['title' => 'Result', 'text' => 'Members and local residents find current woodland conditions in seconds on any screen.'],
                ],
                'sort_order' => 2,
            ],
            [
                'slug' => 'stonebridge-builders',
                'title' => 'Stonebridge Builders',
                'featured' => false,
                'maintained' => false,
                'year' => 2025,
                'tools' => ['HTML', 'CSS', 'JavaScript'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#dedcd4,#b8b5ab 55%,#8b887e)',
                'url' => 'https://stonebridge-builders.example/',
                'intro' => 'Stonebridge Builders handles structural work, concrete cutting, and public infrastructure projects. This demo showcases a wide trade catalog without visual clutter.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'A specialized crew handling over 250 municipal and private contracts annually needed their capabilities explained clearly.'],
                    ['title' => 'Idea', 'text' => 'Organize every trade discipline like a tidy jobsite, pairing each service directly with completed sample sites.'],
                    ['title' => 'Solution', 'text' => 'Custom HTML, CSS, and JavaScript layout featuring service matrices, filterable site logs, and a direct quote form.'],
                    ['title' => 'Result', 'text' => 'Site managers verify scope capabilities in seconds and submit tender details immediately.'],
                ],
                'sort_order' => 3,
            ],
            [
                'slug' => 'pulsegrid-it',
                'title' => 'PulseGrid IT',
                'featured' => true,
                'maintained' => false,
                'year' => 2026,
                'tools' => ['HTML', 'CSS', 'JavaScript'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#0d1326,#1a2342 55%,#0a0e1a)',
                'url' => 'https://pulsegrid-it.example/',
                'intro' => 'PulseGrid IT supports small teams with security hardening, managed hardware, and remote troubleshooting in plain English.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Prospects dealing with an outage want immediate clarity on response times and remote help—not walls of acronyms.'],
                    ['title' => 'Idea', 'text' => 'Distill everything into three clear pillars: Infrastructure, Daily Support, and Security Monitoring.'],
                    ['title' => 'Solution', 'text' => 'Hand-coded static architecture with direct shortcuts to remote assistance and hardware procurement.'],
                    ['title' => 'Result', 'text' => 'Shorter triage paths for clients and clearer onboarding for new retainers.'],
                ],
                'sort_order' => 4,
            ],
            [
                'slug' => 'harborline-logistics',
                'title' => 'Harborline Logistics',
                'featured' => true,
                'maintained' => false,
                'year' => 2026,
                'tools' => ['HTML', 'CSS', 'JavaScript', 'GSAP', 'Cloudflare Workers', 'D1', 'Stripe'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#eef0eb,#1f5c2e 55%,#d5d9d0)',
                'url' => 'https://harborline-logistics.example/',
                'intro' => 'Harborline Logistics combines heavy crane hauling with a custom online container shop where drop-offs can be booked and paid around the clock.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Dispatchers spent hours on the phone answering routine container sizing and delivery window questions.'],
                    ['title' => 'Idea', 'text' => 'Turn container booking into a smooth three-step checkout backed by real scheduling rules.'],
                    ['title' => 'Solution', 'text' => 'Frontend motion with GSAP paired with serverless APIs on Cloudflare Workers, D1 storage, and Stripe checkout.'],
                    ['title' => 'Result', 'text' => 'Customers place confirmed container orders at any hour while dispatch focuses on complex crane jobs.'],
                ],
                'sort_order' => 5,
            ],
            [
                'slug' => 'summit-haulage',
                'title' => 'Summit Haulage',
                'featured' => true,
                'maintained' => false,
                'year' => 2026,
                'tools' => ['HTML', 'CSS', 'JavaScript'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)',
                'url' => 'https://summit-haulage.example/',
                'intro' => 'Summit Haulage handles waste containers, bulk transport, and mobile crane lifts—designed around picking the material first instead of container codes.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Homeowners and contractors rarely know the difference between container sizes, stalling inquiries midway.'],
                    ['title' => 'Idea', 'text' => 'Start by asking what material is being cleared, then recommend the matching container automatically.'],
                    ['title' => 'Solution', 'text' => 'Clean hand-coded workflow with interactive material cards, FAQ accordion, and fleet specs.'],
                    ['title' => 'Result', 'text' => 'Fewer mis-orders and complete dispatch details arriving in the inbox right away.'],
                ],
                'sort_order' => 6,
            ],
            [
                'slug' => 'meadowbrook-kids',
                'title' => 'Meadowbrook Kids',
                'featured' => false,
                'maintained' => false,
                'year' => 2026,
                'tools' => ['HTML', 'CSS', 'JavaScript'],
                'services' => [],
                'bg' => 'linear-gradient(135deg,#6f6452,#a89578 55%,#3f392f)',
                'url' => 'https://meadowbrook-kids.example/',
                'intro' => 'Meadowbrook Kids is a nature-focused daycare demo built to feel warm, calm, and transparent for parents comparing programs.',
                'story' => [
                    ['title' => 'Starting point', 'text' => 'Families looking for childcare want real insight into daily routines, educators, and monthly fees before touring.'],
                    ['title' => 'Idea', 'text' => 'Lead with open rate tables, sibling discounts, and clear daily rhythm cards instead of gated PDFs.'],
                    ['title' => 'Solution', 'text' => 'Accessible vanilla HTML/CSS/JS build with dedicated pages for classrooms, meals, and educator profiles.'],
                    ['title' => 'Result', 'text' => 'Parents arrive at introductory calls informed and ready to reserve a spot.'],
                ],
                'sort_order' => 7,
            ],
            [
                'slug' => 'cloudloom-systems',
                'title' => 'Cloudloom Systems',
                'featured' => false,
                'maintained' => true,
                'year' => 2025,
                'tools' => [],
                'services' => ['Server maintenance'],
                'bg' => 'linear-gradient(135deg,#f4f5f7,#dce3ef 55%,#c5d0e3)',
                'url' => 'https://cloudloom.example/',
                'intro' => "We didn't design the marketing site here: for this dummy client Cloudloom Systems, we handle server maintenance, patches, and uptime monitoring.",
                'story' => [],
                'sort_order' => 8,
            ],
        ];

        foreach ($items as $item) {
            $slug = $item['slug'];
            $gallery = $item['maintained']
                ? []
                : array_map(fn ($n) => "/assets/dummy/{$slug}/{$n}.svg", [1, 2, 3, 4, 5]);

            Project::updateOrCreate(
                ['slug' => $slug],
                array_merge($item, [
                    'image' => "/assets/dummy/{$slug}/thumb.svg",
                    'hero' => "/assets/dummy/{$slug}/0.svg",
                    'gallery' => $gallery,
                ])
            );
        }
    }
}
