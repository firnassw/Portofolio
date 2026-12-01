@php
  $heroSrc = $project->hero ?: $project->image;
  $projectDesc = $project->intro
    ? \Illuminate\Support\Str::limit(trim(strip_tags($project->intro)), 155)
    : "{$project->title} — project case study by Wahid Firnas.";
  $projectIndex = $projectIndex ?? 1;
  $nextProject = $nextProject ?? $project;
  $nextIndex = $nextIndex ?? 1;
  $gallerySlides = collect($project->gallery ?? [])->reject(fn ($src) => $src === $heroSrc)->values();
  $visitHost = '';
  if ($project->url) {
    $visitHost = preg_replace('/^www\./i', '', (string) (parse_url($project->url, PHP_URL_HOST) ?: $project->url));
  }
@endphp
@extends('layouts.site', [
  'activePath' => '/work',
  'title' => $project->title . ' – Wahid Firnas',
  'description' => $projectDesc,
  'ogImage' => url($heroSrc),
  'bodyClass' => 'page-project',
  'withOutro' => true,
])

@section('content')
<section class="case-head" id="top" data-slug="{{ $project->slug }}">
  <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M1540 120C1320 90 1150 230 1210 420C1270 610 1430 640 1540 760"></path></svg>
  <div class="case-head__top mono">
    <a class="case-head__back" href="/work">← All projects</a>
    <span class="case-head__index">{{ str_pad((string) $projectIndex, 2, '0', STR_PAD_LEFT) }} / {{ str_pad((string) $projects->count(), 2, '0', STR_PAD_LEFT) }}</span>
  </div>
  <h1 class="case-head__title">{{ $project->title }}</h1>
  <dl class="case-head__meta mono">
    <div><dt>Year</dt><dd>{{ $project->year }}</dd></div>
    @if(!empty($project->services))
      <div><dt>Services</dt><dd>{{ implode(', ', $project->services) }}</dd></div>
    @endif
    @if(!empty($project->tools))
      <div><dt>Tools</dt><dd>{{ implode(', ', $project->tools) }}</dd></div>
    @endif
    @if($project->url)
      <div><dt>Live</dt><dd><a href="{{ $project->url }}" target="_blank" rel="noopener">Visit website ↗</a></dd></div>
    @endif
  </dl>
</section>
<section class="shot">
  <figure class="shot__frame"><img class="shot__img" src="{{ $heroSrc }}" alt="Screenshot of {{ $project->title }}" decoding="async"></figure>
</section>
<section class="case-intro">
  <p class="eyebrow mono">The project</p>
  <p class="case-intro__text">{{ $project->intro ?: "{$project->title} — designed and built by Wahid Firnas." }}</p>
</section>
<section class="case-story"@if(empty($project->story)) hidden @endif>
  <p class="eyebrow mono">The story</p>
  <ol class="case-story__steps">
    @foreach($project->story ?? [] as $i => $step)
      <li class="case-story__step">
        <span class="case-story__num mono">{{ str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT) }}</span>
        <h2 class="case-story__title">{{ $step['title'] ?? '' }}</h2>
        <p class="case-story__text">{{ $step['text'] ?? '' }}</p>
      </li>
    @endforeach
  </ol>
</section>
<section class="views"@if($project->maintained || $gallerySlides->isEmpty()) hidden @endif>
  <div class="views__pin">
    <header class="views__head">
      <p class="eyebrow mono">Closer look</p>
      <p class="views__count mono"><b>01</b> / <span>{{ str_pad((string) max(1, $gallerySlides->count()), 2, '0', STR_PAD_LEFT) }}</span></p>
    </header>
    <div class="views__track">
      @foreach($gallerySlides as $i => $src)
        <figure class="view"><img src="{{ $src }}" alt="View {{ $i + 1 }} of {{ $project->title }}" decoding="async"></figure>
      @endforeach
    </div>
  </div>
</section>
<section class="visit"@if(!$project->url) hidden @endif>
  <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M-100 820C260 900 560 640 820 700C1080 760 1200 560 1540 620"></path></svg>
  <a class="visit__link"@if($project->url) href="{{ $project->url }}"@endif target="_blank" rel="noopener">
    <p class="eyebrow mono">See it live</p>
    <p class="visit__title">Visit website <span aria-hidden="true">↗</span></p>
    <p class="visit__host mono">{{ $visitHost }}</p>
  </a>
</section>
<section class="next">
  <a class="next__link" href="/project/{{ $nextProject->slug }}">
    <p class="next__label mono">Next project <span class="next__index">{{ str_pad((string) $nextIndex, 2, '0', STR_PAD_LEFT) }} / {{ str_pad((string) $projects->count(), 2, '0', STR_PAD_LEFT) }}</span></p>
    <p class="next__title"><span class="next__name">{{ $nextProject->title }}</span> <i aria-hidden="true">→</i></p>
    <figure class="next__shot" aria-hidden="true"><img src="{{ $nextProject->image }}" alt="{{ $nextProject->title }}" decoding="async" loading="lazy"></figure>
  </a>
</section>
<script id="projects-data" type="application/json">{!! $projectsJson !!}</script>
@endsection
