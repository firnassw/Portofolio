@extends('layouts.site', [
  'activePath' => '/',
  'title' => 'Wahid Firnas – UI/UX & Web Development Portfolio',
  'description' => 'Portfolio of Wahid Firnas, an Information Systems student in Yogyakarta building thoughtful interfaces, Laravel web applications, and data-informed digital products.',
  'withLoader' => true,
  'withOutro' => true,
])

@section('content')
@php
  $heroLetters = collect(mb_str_split('wahidfirnas'))->map(function ($ch, $i) {
      $cls = $i === 5 ? ' class="hero__gap"' : '';
      return ($i === 5 ? '<br aria-hidden="true">' : '') . '<span' . $cls . ' aria-hidden="true"><span>' . e($ch) . '</span></span>';
  })->implode('');
  $processRouteD = "M 210.85714285714283 0 C 214.8 11.3 219.6 47.7 234.5 67.9 C 249.4 88.1 275.7 104.9 300.3 121.4 C 325.0 137.8 356.4 155.7 382.6 166.6 C 408.9 177.6 432.3 185.5 457.7 187.2 C 483.1 188.9 516.2 185.0 534.9 176.9 C 553.5 168.9 568.1 151.5 569.8 138.9 C 571.5 126.2 559.5 110.4 545.1 100.8 C 530.7 91.2 503.7 82.3 483.4 81.3 C 463.2 80.2 439.2 85.5 423.8 94.6 C 408.3 103.7 397.7 119.0 390.9 135.8 C 384.0 152.6 381.6 176.1 382.6 195.4 C 383.7 214.8 391.2 234.9 397.0 252.0 C 402.9 269.1 413.5 285.8 417.6 298.3 C 421.7 310.8 423.8 316.5 421.7 327.1 C 419.7 337.7 416.4 350.1 405.3 362.1 C 394.1 374.1 371.3 386.1 354.9 399.1 C 338.4 412.1 318.5 424.8 306.5 440.2 C 294.5 455.7 283.9 474.5 282.9 491.7 C 281.8 508.8 289.9 530.4 300.3 543.1 C 310.8 555.8 321.9 563.7 345.6 567.8 C 369.3 571.9 403.9 570.7 442.3 567.8 C 480.7 564.9 533.1 553.0 576.0 550.3 C 618.9 547.5 666.5 547.7 699.4 551.3 C 732.3 554.9 746.4 569.8 773.5 571.9 C 800.6 573.9 844.6 570.7 861.9 563.7 C 879.3 556.6 878.1 541.0 877.4 529.7 C 876.7 518.4 867.6 501.4 857.8 495.8 C 848.1 490.1 828.5 490.1 818.7 495.8 C 809.0 501.4 799.2 518.4 799.2 529.7 C 799.2 541.0 800.4 555.6 818.7 563.7 C 837.1 571.7 886.3 572.9 909.3 578.1 C 932.2 583.2 943.5 588.0 956.6 594.5 C 969.6 601.0 981.8 606.5 987.4 617.1 C 993.1 627.8 991.9 643.9 990.5 658.3 C 989.1 672.7 989.7 689.5 979.2 703.5 C 968.7 717.6 953.8 730.5 927.8 742.6 C 901.7 754.8 859.2 767.3 822.9 776.6 C 786.5 785.8 745.7 790.8 709.7 798.2 C 673.7 805.5 637.4 813.9 606.9 820.8 C 576.3 827.7 548.6 831.1 526.6 839.3 C 504.7 847.5 489.3 858.2 475.2 870.2 C 461.1 882.2 449.3 895.2 442.3 911.3 C 435.3 927.4 431.0 949.0 433.0 966.9 C 435.1 984.7 441.1 1003.9 454.6 1018.3 C 468.2 1032.7 492.3 1046.1 514.3 1053.3 C 536.2 1060.5 561.9 1063.2 586.3 1061.5 C 610.6 1059.8 637.2 1049.8 660.3 1043.0 C 683.5 1036.1 703.2 1028.6 725.1 1020.3 C 747.1 1012.1 776.4 1004.2 792.0 993.6 C 807.6 983.0 818.4 968.4 818.7 956.6 C 819.1 944.7 805.4 929.8 794.1 922.6 C 782.7 915.4 763.5 911.1 750.9 913.4 C 738.2 915.6 725.1 924.0 717.9 936.0 C 710.7 948.0 709.7 967.9 707.7 985.4 C 705.6 1002.9 706.5 1023.1 705.6 1040.9 C 704.7 1058.7 705.6 1078.6 702.5 1092.3 C 699.4 1106.1 692.4 1113.6 687.1 1123.2 C 681.8 1132.8 673.7 1136.6 670.6 1149.9 C 667.5 1163.3 668.1 1183.4 668.6 1203.4 C 669.1 1223.5 672.0 1242.9 673.7 1270.3 C 675.4 1297.7 678.0 1351.7 678.9 1368.0";
  $processSteps = [
    ["01", "Understand", "Every good solution starts with understanding the problem and the people behind it.", "right"],
    ["02", "Define", "Turning insights and ideas into clear requirements and meaningful direction.", "right"],
    ["03", "Design", "Shaping ideas into intuitive interfaces and thoughtful user experiences.", "left"],
    ["04", "Build", "Bringing concepts to life through functional and accessible code.", "right"],
    ["05", "Improve", "Testing, refining, and making every detail work better.", "left"],
  ];
@endphp

<section class="hero" data-ghosts-stay="" id="top">
  <canvas class="hero__ink" aria-hidden="true"></canvas>
  <div class="build" aria-hidden="true">
    <div class="build__frame"><span class="build__name mono"><svg viewBox="0 0 12 12"><path d="M3.5 1v10M8.5 1v10M1 3.5h10M1 8.5h10"></path></svg>Hero · <em>Desktop</em></span></div>
    <div class="build__box"><i data-handle="nw"></i><i data-handle="ne"></i><i data-handle="sw"></i><i data-handle="se"></i><span class="build__size mono">Bricolage · 255 px</span></div>
    <div class="build__palette"><b style="--c:#8f7a55"></b><b style="--c:#00684a"></b><b style="--c:#ff9ec4"></b></div>
    <div class="build__guide"><span class="mono">173</span></div>
  </div>
  <div class="hero__inner">
    <p class="hero__kicker mono"><span>UI/UX &amp; Web Development</span><span>Yogyakarta, Indonesia</span></p>
    <h1 class="hero__word" aria-label="Wahid Firnas — UI/UX &amp; Web Development Portfolio">{!! $heroLetters !!}</h1>
    <div class="hero__meta">
      <p class="hero__claim">Designing human <span class="hero__mark">experiences in code<svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 12C70 6 120 19 180 19S265 8 296 12"/></svg></span></p>
      <p class="mono hero__scroll">Scroll <span aria-hidden="true">↓</span></p>
    </div>
  </div>
</section>

<section class="decide" data-ghosts-stay="" id="decide" style="--key:#1d2b25"><div class="decide__pin">
  <header class="decide__head"><p class="eyebrow mono">About me</p><p class="decide__step mono" aria-hidden="true">Decision <b class="decide__num">00</b>/05 <span class="decide__label">Raw draft</span></p></header>
  <div class="decide__canvas">
    <div class="decide__board" style="--board:#ffffff">
      <p class="decide__board-name mono" aria-hidden="true"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 1v10M8.5 1v10M1 3.5h10M1 8.5h10"></path></svg><span>About Me</span><span class="decide__board-size">Desktop · 1440</span></p>
      <div class="decide__frame" aria-hidden="true"><i></i><i></i><i></i><i></i><span class="decide__dims mono"></span></div>
      <h2 class="decide__text">Hi, I’m Wahid — an Information Systems student exploring UI/UX, Web Development, and Business Analysis, turning ideas into solutions <span class="decide__key"><svg viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16 C 60 6, 120 22, 180 12 S 270 8, 296 14"></path></svg>step by step</span>.</h2>
    </div>
    <aside class="decide__panel mono" aria-hidden="true">
      <p class="decide__layer"><b>T</b> About Me</p>
      <p class="decide__group">Typography</p>
      <div class="decide__field"><span>Font</span><b>Bricolage</b></div>
      <div class="decide__field" data-field="size"><span>Size</span><b data-f="size">16</b></div>
      <div class="decide__field" data-field="weight"><span>Weight</span><b data-f="w">400</b></div>
      <div class="decide__field" data-field="spacing"><span>Tracking</span><b data-f="ls">0.0%</b></div>
      <div class="decide__field" data-field="spacing-2"><span>Leading</span><b data-f="lh">150%</b></div>
      <p class="decide__group">Color</p>
      <div class="decide__field" data-field="colour"><span><i class="decide__swatch"></i>Accent</span><b data-f="col">#1d2b25</b></div>
      <p class="decide__group">Details</p>
      <div class="decide__field" data-field="detail"><span>Underline</span><b data-f="det">Off</b></div>
    </aside>
  </div>
</div></section>

<section class="team" id="team">
  <div class="team__stage"><div class="team__pin" aria-hidden="true"><p class="team__word team__word--a">Design</p><p class="team__x">×</p><p class="team__word team__word--b">Code</p></div></div>
  <div class="team__body">
    <svg class="ribbon" viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M1540 180C1200 120 1000 380 760 520C520 660 260 560 -100 760"></path></svg>
    <div class="team__intro">
      <p class="eyebrow mono">Selected highlights</p>
      <h2 class="team__heading">Featured<br>projects.</h2>
    </div>
    <p class="team__lede">A closer look at projects where UI/UX, structured thinking, and clean frontend engineering come together — built from concept to live experience.</p>
    <div class="feat-showcase">
      <p class="feat-hint mono">hover over a card to preview</p>
      <div class="feat-row" role="list">
        @foreach($featuredProjects as $idx => $p)
        @php
          $iconRel = "/assets/featured/{$p->slug}/icon.png";
          $tabletRel = "/assets/featured/{$p->slug}/mockup-tablet.png";
          $phoneRel = "/assets/featured/{$p->slug}/mockup-phone.png";
          $iconSrc = $p->icon ?: (file_exists(public_path(ltrim($iconRel, '/'))) ? $iconRel : $p->image);
          $tabletSrc = $p->mockup_tablet ?: (file_exists(public_path(ltrim($tabletRel, '/'))) ? $tabletRel : $p->image);
          $phoneSrc = $p->mockup_phone ?: (file_exists(public_path(ltrim($phoneRel, '/'))) ? $phoneRel : ($p->hero ?: $p->image));
          $badgeColors = ['#00684a', '#8f7a55', '#9e2e61', '#1d2b25'];
        @endphp
        <article class="feat-item" role="listitem" data-feat-item tabindex="0">
          <div class="feat-item__stage" aria-hidden="true">
            <img class="feat-item__mockup feat-item__mockup--tablet" src="{{ $tabletSrc }}" alt="{{ $p->title }} — tablet mockup" loading="lazy" decoding="async">
            <img class="feat-item__mockup feat-item__mockup--phone" src="{{ $phoneSrc }}" alt="{{ $p->title }} — phone mockup" loading="lazy" decoding="async">
            <div class="feat-badges">
              <span class="feat-badge" style="--i:0;--ox:0;--bg:{{ $badgeColors[0] }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9L12 3z"/></svg></span>
              <span class="feat-badge" style="--i:1;--ox:14;--bg:{{ $badgeColors[1] }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></span>
              <span class="feat-badge" style="--i:2;--ox:10;--bg:{{ $badgeColors[2] }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></span>
              <span class="feat-badge" style="--i:3;--ox:-4;--bg:{{ $badgeColors[3] }}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></span>
            </div>
          </div>
          <div class="feat-item__fg">
            <div class="feat-item__scrim" aria-hidden="true"></div>
            <div class="feat-item__icon">
              <img src="{{ $iconSrc }}" alt="{{ $p->title }} icon" width="128" height="128" loading="lazy" decoding="async">
            </div>
            <h3 class="feat-item__title">{{ $p->title }}</h3>
            <div class="feat-item__details">
              @if($p->intro)
                <p class="feat-item__desc">{{ $p->intro }}</p>
              @endif
              <a class="feat-item__cta" href="/project/{{ $p->slug }}">View {{ $p->title }}</a>
            </div>
          </div>
        </article>
        @endforeach
      </div>
    </div>
  </div>
</section>

<section class="work" id="work">
  <div class="work__mark" aria-hidden="true">
    <svg viewBox="0 0 1000 400" fill="none">
      <g class="work__ink" stroke="currentColor" stroke-width="34" stroke-linecap="round" stroke-linejoin="round">
        <path d="M70 290C120 285 190 210 205 140C215 90 200 55 180 62C158 70 160 130 170 200C178 255 185 290 200 295C225 302 250 260 262 220C268 205 272 196 276 196C280 230 282 270 292 292C305 305 330 270 345 225C350 210 360 260 392 294C405 270 425 225 440 200C448 188 455 205 445 215C470 230 500 240 520 230C560 215 575 190 555 185C525 180 505 230 515 265C525 300 570 300 600 275"></path>
        <path d="M276 128L278 132"></path>
        <path d="M672 80C670 140 664 190 660 232"></path>
        <path d="M656 292L657 294"></path>
      </g>
    </svg>
  </div>
  <header class="work__head"><p class="eyebrow mono">Recently built</p><h2 class="work__heading">Latest projects.</h2></header>
  <ol class="work__list">
    @foreach($latestProjects as $p)
    <li class="work__row" data-image="{{ $p->image }}">
      <a class="work__link" href="/project/{{ $p->slug }}">
        <span class="work__title">{{ $p->title }}</span>
        <span class="work__tools mono">@foreach($p->tools ?? [] as $tool)<span>{{ $tool }}</span>@endforeach</span>
        <span class="work__year mono">{{ $p->year }}</span>
      </a>
    </li>
    @endforeach
  </ol>
  <a class="work__all mono" href="/work">View all projects →</a>
  <svg class="ribbon work__ribbon" viewBox="0 0 1440 190" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M-100 132C250 112 520 162 820 142C1100 122 1250 62 1540 40"></path></svg>
  <div class="work__preview" aria-hidden="true"><img alt="" decoding="async"></div>
</section>

<section class="process" id="process">
  <header class="process__head"><p class="eyebrow mono">From idea to launch</p><h2 class="process__heading">The process.</h2></header>
  <div class="process__map">
    <svg class="process__line" aria-hidden="true" viewBox="0 0 1440 1368" preserveAspectRatio="none">
      <path class="process__route" d="{{ $processRouteD }}"></path>
      <path class="process__trail" d="{{ $processRouteD }}"></path>
      <g class="process__rider" transform="translate(210.86 0)"><circle r="22"></circle><circle r="9"></circle></g>
    </svg>
    <ol class="process__steps">
      @foreach($processSteps as [$n, $t, $x, $s])
      <li class="step" data-side="{{ $s }}"><i class="step__dot" aria-hidden="true"></i><span class="step__num mono">{{ $n }}</span><h3 class="step__title">{{ $t }}</h3><p class="step__text">{{ $x }}</p></li>
      @endforeach
    </ol>
  </div>
</section>
@endsection
