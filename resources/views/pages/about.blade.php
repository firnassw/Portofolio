@extends('layouts.site', [
  'activePath' => '/about',
  'title' => 'About – Wahid Firnas',
  'description' => 'Learn more about Wahid Firnas: Information Systems background, core principles, verified certifications, and technical toolbox.',
  'withOutro' => true,
])

@section('content')
@php
  $tokenize = function (string $sentence, string $wordClass, string $keyClass = 'is-key', bool $boldKey = false) {
      $tokens = preg_split('/\s+/', trim($sentence));
      $inKey = false;
      $out = [];
      foreach ($tokens as $tok) {
          $starts = str_starts_with($tok, '*');
          $ends = (bool) preg_match('/\*[.,:;!?]*$/', $tok);
          if ($starts) {
              $inKey = true;
          }
          $clean = str_replace('*', '', $tok);
          if ($boldKey && $inKey) {
              if (preg_match('/^(.+?)([.,:;!?]+)$/', $clean, $m)) {
                  $inner = '<b>' . e($m[1]) . '</b>' . e($m[2]);
              } else {
                  $inner = '<b>' . e($clean) . '</b>';
              }
              $out[] = '<span class="' . $wordClass . '">' . $inner . '</span>';
          } else {
              $cls = $wordClass . ($inKey ? ' ' . $keyClass : '');
              $out[] = '<span class="' . $cls . '">' . e($clean) . '</span>';
          }
          if ($ends) {
              $inKey = false;
          }
      }
      return implode(' ', $out);
  };

  $manifestoRaw = "Hi, I’m *Wahid* — an *Information* *Systems* student from Yogyakarta who cares about turning technology into *useful,* *meaningful* solutions.";
  $storyParagraphs = [
    "I’m currently exploring *UI/UX*, *Web* *Development*, and *Business* *Analysis*, while working on different projects to improve my skills and understand what I enjoy most.",
    "I like learning by *building*, *experimenting*, and improving things *step* *by* *step* — turning rough sketches into fast, thoughtful web experiences.",
    "I’m still growing and figuring out my direction, but I’m always open to *new* *experiences*, *fresh* *ideas*, and opportunities to learn.",
  ];

  $beliefs = [
    ["01", "paper", "Understand", "before building", "I believe every good solution starts with understanding the problem. I prefer to explore the needs, context, and people behind an idea before deciding what to build."],
    ["02", "ink", "Clarity", "over complexity", "I value simplicity with purpose. Whether it's a design, a system, or an idea, I believe the best solutions are the ones people can understand and use effortlessly."],
    ["03", "stone", "Think", "with evidence", "I believe good decisions come from more than assumptions. I enjoy connecting information, analyzing patterns, and turning findings into meaningful insights."],
    ["04", "brand", "Learn", "by creating", "I'm naturally curious about how things work. I learn best by experimenting, building projects, making mistakes, and continuously improving along the way."],
    ["05", "ivory", "Better things", "happen together", "I believe meaningful work is rarely done alone. Different perspectives, open communication, and shared ideas can turn a simple concept into something much better."],
  ];

  $toolbox = ["HTML5", "CSS3", "JavaScript", "Bootstrap", "PHP", "Laravel", "REST API", "MySQL", "SQL", "Power BI", "Power Automate", "Power Apps", "Microsoft Excel", "Figma", "Git", "GitHub", "VS Code", "Postman"];
  $toolVariants = ["plain", "brand", "plain", "hot", "plain", "outline"];
@endphp

<section class="who" id="top">
  <canvas class="who__cloud" data-portrait="/assets/about-portrait.png" aria-hidden="true"></canvas>
  <div class="who__overlay">
    <p class="eyebrow mono">Who's behind Wahid Firnas</p>
    <p class="who__name who__name--a"><b>UI/UX &amp; Systems</b><span class="mono">Information Systems</span></p>
    <p class="who__name who__name--b"><b>Web Dev &amp; AI</b><span class="mono">Yogyakarta, Indonesia</span></p>
    <h1 class="who__title">About me.</h1>
    <p class="who__hint mono">Scroll <span aria-hidden="true">↓</span></p>
  </div>
</section>

<section class="manifesto">
  <p class="eyebrow mono">Who I am</p>
  <p class="manifesto__text" aria-label="{{ str_replace('*', '', $manifestoRaw) }}">{!! $tokenize($manifestoRaw, 'm-word', 'is-key', true) !!}</p>
</section>

<section class="story">
  <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path d="M-100 150C200 100 420 250 380 420C340 590 120 560 140 700C160 840 380 900 300 1020"/>
  </svg>
  <p class="eyebrow mono">My story</p>
  <div class="story__body">
    <h2 class="story__title">How it all started.</h2>
    <div class="story__text">
      @foreach($storyParagraphs as $para)
        <p>{!! $tokenize($para, 'story__word') !!}</p>
      @endforeach
    </div>
  </div>
</section>

<section class="values">
  <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path d="M-100 760C300 900 600 820 760 600C920 380 1180 300 1300 420C1440 560 1300 800 1100 780C900 760 1000 520 1540 380"/>
  </svg>
  <header class="values__head">
    <p class="eyebrow mono">What I believe</p>
    <h2 class="values__title">Five sentences.<br>No mission statement.</h2>
    <p class="values__how mono">Drag and toss the card · <button class="values__next" type="button">next →</button></p>
  </header>
  <div class="deck" aria-live="polite">
    @foreach($beliefs as [$num, $tone, $lead, $focus, $text])
      <article class="deck__card deck__card--{{ $tone }}">
        <span class="deck__ghost" aria-hidden="true">{{ $num }}</span>
        <p class="deck__num mono">{{ $num }} / 05</p>
        <div class="deck__content">
          <h3 class="deck__title"><span>{{ $lead }}</span> <b>{{ $focus }}</b><i class="deck__dot">.</i></h3>
          <p class="deck__text">{{ $text }}</p>
        </div>
      </article>
    @endforeach
  </div>
</section>

<section class="desk" id="certificates" data-ribbon-scope="">
  <div class="desk__pin">
    <svg class="ribbon" data-stay viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path d="M1220 -80C1120 190 1280 390 980 510C680 630 420 510 250 670C175 740 160 820 160 900L160 940"/>
    </svg>
    <header class="desk__head">
      <p class="eyebrow mono">Certifications &amp; learning</p>
      <h2 class="desk__title">Certificates<br>&amp; credentials.</h2>
    </header>
    <div class="desk__table">
      @foreach($certificates as $c)
        <button type="button" class="print print--cert"
                data-cert-title="{{ $c->title }}"
                data-cert-issuer="{{ $c->issuer }}"
                data-cert-year="{{ $c->year }}"
                data-cert-image="{{ $c->image }}"
                data-cert-url="{{ $c->credential_url ?? '' }}">
          <img src="{{ $c->image }}" alt="Certificate: {{ $c->title }}" loading="lazy" decoding="async">
          <span class="print__cap mono"><span>{{ $c->title }}</span><span>{{ $c->year }}</span></span>
          <span class="print__issuer mono">{{ $c->issuer }}</span>
        </button>
      @endforeach
    </div>
  </div>
</section>

<section class="tools">
  <svg class="ribbon" data-stay data-ribbon-join viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <path d="M160 -40L160 0C160 170 250 320 480 410C760 520 1080 390 1540 580"/>
  </svg>
  <header class="tools__head">
    <p class="eyebrow mono">Toolbox</p>
    <h2 class="tools__title">What I build with.</h2>
  </header>
  <div class="tools__field">
    @foreach($toolbox as $idx => $tool)
      <span class="tool tool--{{ $toolVariants[$idx % count($toolVariants)] }}">{{ $tool }}</span>
    @endforeach
  </div>
</section>

<div class="cert-modal" id="cert-modal" role="dialog" aria-modal="true" aria-hidden="true" aria-labelledby="cert-modal-title">
  <div class="cert-modal__backdrop" data-cert-close></div>
  <div class="cert-modal__panel">
    <button class="cert-modal__close" type="button" data-cert-close aria-label="Close certificate">&times;</button>
    <figure class="cert-modal__frame">
      <img class="cert-modal__img" id="cert-modal-img" src="" alt="">
    </figure>
    <div class="cert-modal__foot">
      <div>
        <p class="cert-modal__meta mono" id="cert-modal-meta"></p>
        <h3 class="cert-modal__title" id="cert-modal-title"></h3>
      </div>
      <a class="cert-modal__link mono" id="cert-modal-link" href="#" target="_blank" rel="noopener" hidden>Verify credential ↗</a>
    </div>
  </div>
</div>
@endsection
