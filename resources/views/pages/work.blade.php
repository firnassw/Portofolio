@extends('layouts.site', [
  'activePath' => '/work',
  'title' => 'Work – Wahid Firnas',
  'description' => 'Selected web development, UI/UX design, and systems projects built by Wahid Firnas. Filter by year and explore full case studies.',
  'withOutro' => true,
])

@section('content')
<div class="work-flow" data-ribbon-scope="">
  <svg class="ribbon work-flow__ribbon" data-ribbon-follow="" viewBox="0 0 1440 2700" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M1540 40C1180 80 1020 260 1040 440C1060 600 720 660 360 700C60 735 20 860 180 1020C380 1180 920 1240 1140 1380C1360 1560 1320 1760 1020 1900C700 2050 320 2120 440 2320C580 2540 1120 2560 1540 2660"></path></svg>
  <section class="page-hero work-hero">
    <p class="eyebrow mono">All projects</p>
    <h1>Work.</h1>
    <p class="lede">Selected websites, web applications, and UI/UX explorations I’ve designed and built. Filter by year or open any project for the full case study.</p>
  </section>
  <section class="work-catalog">
    <div class="filters">
      <button class="on" type="button" data-y="all">All <sup>{{ $projects->count() }}</sup></button>
      @foreach($yearCounts as $year => $count)
        <button type="button" data-y="{{ $year }}">{{ $year }} <sup>{{ $count }}</sup></button>
      @endforeach
    </div>
    <div class="grid">
      @foreach($projects as $p)
      <a class="card" data-y="{{ $p->year }}" href="/project/{{ $p->slug }}">
        <div class="card__img" style="background:var(--paper-2)"><img src="{{ $p->image }}" alt="{{ $p->title }}" loading="lazy" decoding="async"></div>
        <div class="card__row"><h2 class="card__t">{{ $p->title }}</h2><span class="card__year mono">{{ $p->year }}</span></div>
      </a>
      @endforeach
    </div>
  </section>
</div>
@endsection
