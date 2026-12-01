@php
  $activePath = $activePath ?? '/';
  $title = $title ?? 'Wahid Firnas – Portfolio';
  $description = $description ?? 'Wahid Firnas: Information Systems student exploring UI/UX, Web Development, and Business Analysis.';
  $canonical = $canonical ?? url()->current();
  $ogImage = $ogImage ?? url('/icon-512.png');
  $bodyClass = $bodyClass ?? '';
  $withOutro = $withOutro ?? true;
  $withLoader = $withLoader ?? false;
  $navItems = [
    ['/', 'Home'],
    ['/work', 'Work'],
    ['/about', 'About'],
    ['/contact', 'Contact'],
  ];
@endphp
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{{ $description }}">
  <title>{{ $title }}</title>
  <link rel="canonical" href="{{ $canonical }}">
  <meta property="og:site_name" content="Wahid Firnas">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{{ $title }}">
  <meta property="og:description" content="{{ $description }}">
  <meta property="og:url" content="{{ $canonical }}">
  <meta property="og:image" content="{{ $ogImage }}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{{ $title }}">
  <meta name="twitter:description" content="{{ $description }}">
  <meta name="twitter:image" content="{{ $ogImage }}">
  <link rel="preload" href="/assets/bricolage.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/jbmono.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta name="theme-color" content="#1F72A5">
  <script>
    (function () {
      try {
        var saved = localStorage.getItem('wf-theme');
        var theme = saved === 'dark' || saved === 'light'
          ? saved
          : (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
      } catch (e) {}
    })();
  </script>
  <link rel="stylesheet" href="/assets/style.css">
  <script defer src="/assets/site.js"></script>
</head>
<body class="{{ $bodyClass }}">
@if($withLoader)
<div class="loader" aria-hidden="true">
  <div class="loader__mark">
    <p class="loader__word loader__word--base">wahid firnas</p>
    <p class="loader__word loader__word--fill">wahid firnas</p>
  </div>
  <p class="loader__count mono"><span>0</span>%</p>
</div>
<script>
  (function () {
    var MIN_TIME = 1.2, FONT_WAIT = 2500, LOAD_WAIT = 6000;
    var root = document.querySelector('.loader'), fill = root.querySelector('.loader__word--fill'), count = root.querySelector('.loader__count span');
    document.documentElement.classList.add('is-loading');
    root.querySelectorAll('.loader__word').forEach(function (word) {
      var letters = word.textContent.split('');
      word.innerHTML = letters.map(function (ch, i) { return '<span style="--d:' + Math.abs(i - (letters.length - 1) / 2) + '">' + (ch === ' ' ? '&nbsp;' : ch) + '</span>'; }).join('');
    });
    var fontsReady = document.fonts ? Promise.race([
      Promise.all([document.fonts.load('800 100px "Bricolage Grotesque"', 'wahid firnas'), document.fonts.load('400 14px "JetBrains Mono"', '0%')]),
      new Promise(function (r) { setTimeout(r, FONT_WAIT); })
    ]).catch(function () {}) : Promise.resolve();
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.sbFilled = fontsReady.then(function () {
      root.classList.add('is-ready');
      if (reduced) return;
      return new Promise(function (done) {
        var started = performance.now(), loaded = 0.75, reach = function () { loaded = 1; };
        if (document.readyState === 'complete') reach(); else window.addEventListener('load', reach, { once: true });
        setTimeout(reach, LOAD_WAIT);
        var skipped = false, skip = function () { skipped = true; };
        window.addEventListener('pointerdown', skip, { once: true });
        window.addEventListener('keydown', skip, { once: true });
        var progress = 0, step = function () {
          var elapsed = (performance.now() - started) / 1000;
          var known = loaded < 1 ? loaded + (0.95 - loaded) * (1 - Math.exp(-elapsed / 5)) : 1;
          var target = skipped ? known : Math.min(elapsed / MIN_TIME, known);
          progress = Math.min(target, progress + Math.max((target - progress) * 0.14, 0.008));
          count.textContent = String(Math.round(progress * 100));
          fill.style.setProperty('--empty', ((1 - Math.pow(progress, 1.45)) * 100).toFixed(2) + '%');
          if (progress < 0.999) requestAnimationFrame(step); else {
            count.textContent = '100';
            fill.style.setProperty('--empty', '0%');
            done();
          }
        };
        requestAnimationFrame(step);
      });
    });
  })();
</script>
@endif
<a class="skip" href="#main">Skip to content</a>

<header class="bar">
  <a class="bar__logo" href="/" aria-label="Wahid Firnas, Home"><img class="bar__mark" src="/assets/logo/logo-wahid.svg" alt="" width="32" height="32" decoding="async"><span class="bar__word">wahid <span>firnas</span></span></a>
  <div class="bar__actions">
    <nav class="bar__nav" aria-label="Primary navigation">
      <i class="bar__blob is-on" aria-hidden="true"></i>
      @foreach($navItems as [$href, $label])
        <a href="{{ $href }}"@if($activePath === $href) aria-current="page" class="is-lit"@endif>{{ $label }}</a>
      @endforeach
    </nav>
    <button class="bar__theme" type="button" aria-label="Switch to dark mode" aria-pressed="false" title="Toggle theme">
      <svg class="bar__icon bar__icon--moon" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M16.2 12.6A6.8 6.8 0 0 1 7.4 3.8a6.8 6.8 0 1 0 8.8 8.8Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <svg class="bar__icon bar__icon--sun" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.6"/><path d="M10 2.2v2.1M10 15.7v2.1M2.2 10h2.1M15.7 10h2.1M4.5 4.5l1.5 1.5M14 14l1.5 1.5M15.5 4.5L14 6M6 14l-1.5 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
    <button class="bar__toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu"><span></span><span></span><span></span></button>
  </div>
</header>

<div class="menu" id="menu" inert data-lenis-prevent="">
  <nav class="menu__nav" aria-label="Mobile navigation">
    @foreach($navItems as $i => [$href, $label])
      <a href="{{ $href }}"@if($activePath === $href) aria-current="page" class="is-lit"@endif style="--i:{{ $i }}"><span class="menu__word"><span>{{ $label }}</span></span></a>
    @endforeach
  </nav>
  <div class="menu__foot mono">
    <a href="mailto:firnaswahid@gmail.com">firnaswahid@gmail.com</a>
    <span class="menu__socials">
      <a href="https://www.linkedin.com/in/wahid-firnas/" target="_blank" rel="noopener">LinkedIn</a>
      <a href="https://github.com/firnassw" target="_blank" rel="noopener">GitHub</a>
      <a href="https://www.instagram.com/firnassw/" target="_blank" rel="noopener">Instagram</a>
    </span>
  </div>
</div>

<main id="main">
  @yield('content')
  @if($withOutro)
  <section class="outro" id="outro">
    <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true" data-stay=""><path d="M -80 810 C 310 864 540 657 540 450 C 540 350.6 620.6 270 720 270 C 819.4 270 900 350.6 900 450 C 900 549.4 819.4 630 720 630 C 620.6 630 540 549.4 540 450 C 540 350.6 620.6 270 720 270 C 981 270 1123 144 1520 72"></path></svg>
    <h2 class="outro__marquee"><span class="outro__track">{!! str_repeat('<span>Let\'s talk</span><i aria-hidden="true">✦</i>', 6) !!}</span></h2>
    <a class="outro__button" href="/contact">
      <span class="outro__frame" aria-hidden="true">
        <span class="outro__tag mono"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1L11 6L6 11L1 6Z"></path></svg>CTA</span>
        <i data-handle="nw"></i><i data-handle="ne"></i><i data-handle="sw"></i><i data-handle="se"></i>
        <span class="outro__size mono">194 × 194</span>
      </span>
      <span class="outro__circle">
        <span class="outro__wipe" aria-hidden="true"></span>
        <span class="outro__content">
          <span class="outro__label">Start a<br>project</span>
          <span class="outro__arrow" aria-hidden="true">
            <span class="outro__arrow-a">↗</span>
            <span class="outro__arrow-b">↗</span>
          </span>
        </span>
      </span>
    </a>
  </section>
  @endif
</main>

<footer class="foot">
  <div class="foot__head">
    <div>
      <p class="foot__label mono">Write to me</p>
      <a class="foot__mail" href="mailto:firnaswahid@gmail.com">firnaswahid@gmail.com</a>
    </div>
    <a class="foot__top mono" href="#top">Back to top <span aria-hidden="true">↑</span></a>
  </div>
  <div class="foot__room"><canvas class="foot__hands" aria-hidden="true"></canvas></div>
  <div class="foot__links mono">
    <nav aria-label="Footer">
      <p class="foot__label">Pages</p>
      <div class="foot__list">
        @foreach($navItems as [$href, $label])
          <a href="{{ $href }}">{{ $label }}</a>
        @endforeach
      </div>
    </nav>
    <nav aria-label="Social Media">
      <p class="foot__label">Social</p>
      <div class="foot__list">
        <a href="https://www.linkedin.com/in/wahid-firnas/" target="_blank" rel="noopener">LinkedIn <span aria-hidden="true">↗</span></a>
        <a href="https://github.com/firnassw" target="_blank" rel="noopener">GitHub <span aria-hidden="true">↗</span></a>
        <a href="https://www.instagram.com/firnassw/" target="_blank" rel="noopener">Instagram <span aria-hidden="true">↗</span></a>
      </div>
    </nav>
    <nav aria-label="Legal">
      <p class="foot__label">Legal</p>
      <div class="foot__list">
        <a href="/impressum">Imprint</a>
        <a href="/datenschutz">Privacy Policy</a>
        <a href="/agb">Terms</a>
      </div>
    </nav>
    <p class="foot__copy"><img class="foot__mark" src="/assets/logo/logo-wahid-white.svg" alt="" width="32" height="32" loading="lazy" decoding="async"><span>© 2026 Wahid Firnas</span></p>
  </div>
  <div class="foot__stage"><canvas class="foot__flow" aria-hidden="true"></canvas><p class="foot__word" role="img" aria-label="Wahid Firnas" data-text="wahid firnas">wahid firnas</p></div>
</footer>

<div class="ghosts" aria-hidden="true"></div>
</body>
</html>
