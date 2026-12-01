@extends('layouts.site', [
  'activePath' => '/contact',
  'title' => 'Contact – Wahid Firnas',
  'description' => 'Get in touch with Wahid Firnas for web development, UI/UX design, or project collaborations.',
  'withOutro' => false,
])

@section('content')
<section class="page-hero contact contact-hero">
  <div>
    <p class="eyebrow mono">Contact</p>
    <h1>Say <em>hello.</em></h1>
    <div class="cinfo">
      <div><p class="eyebrow">Email</p><a href="mailto:firnaswahid@gmail.com">firnaswahid@gmail.com</a></div>
      <div><p class="eyebrow">Social</p><a href="https://www.linkedin.com/in/wahid-firnas/" target="_blank" rel="noopener">LinkedIn</a><a href="https://github.com/firnassw" target="_blank" rel="noopener">GitHub</a><a href="https://www.instagram.com/firnassw/" target="_blank" rel="noopener">Instagram</a></div>
      <div><p class="eyebrow">Location</p><span class="v">Yogyakarta, Indonesia</span></div>
    </div>
  </div>
</section>
<section class="form-s">
  <noscript><p style="margin:0 0 18px">This form needs JavaScript to prepare an email draft. You can email Wahid directly instead: <a href="mailto:firnaswahid@gmail.com" style="text-decoration:underline">firnaswahid@gmail.com</a>.</p></noscript>
  <form class="form" id="contact-form" action="#" method="post" novalidate>
    <div class="sentence">
      Hi, I'm <input class="in-name" type="text" name="name" aria-label="Your name" placeholder="your name" autocomplete="name">
      from <span style="white-space:nowrap"><input class="in-company" type="text" name="company" aria-label="Your company or organization" placeholder="your company" autocomplete="organization">.</span>
      I need <fieldset class="sentence__group"><legend class="sr-only">Project type</legend>@foreach(["One-pager", "Website", "Website + Features", "something else"] as $opt)<label><input type="radio" name="type" value="{{ $opt }}"><span>{{ $opt }}</span></label>@endforeach</fieldset>,
      my budget is <fieldset class="sentence__group"><legend class="sr-only">Estimated budget</legend>@foreach(["Under \$500", "\$500–\$1.5k", "\$1.5k–\$3k", "Over \$3k", "Not sure yet"] as $b)<label><input type="radio" name="budget" value="{{ $b }}"><span>{{ $b }}</span></label>@endforeach</fieldset>
      and ideally ready by <span style="white-space:nowrap"><input class="in-when" type="text" name="when" aria-label="Target timeline" placeholder="when?">.</span>
      You can reach me at <span style="white-space:nowrap"><input class="in-email" type="email" name="email" aria-label="Your email address" placeholder="your@email.com" autocomplete="email">.</span>
    </div>
    <label class="hp">Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
    <div class="msg"><label class="eyebrow" for="message">Anything else? (optional)</label><textarea id="message" name="message" placeholder="Tell me about your project, your idea, or what you'd like to build …"></textarea></div>
    <div class="send"><button type="submit">Send inquiry →</button><p>This form prepares a pre-filled email draft in your mail app — no data is stored on this server. Prefer email directly? Write to <a href="mailto:firnaswahid@gmail.com" style="text-decoration:underline">firnaswahid@gmail.com</a>. See the <a href="/privacy" style="text-decoration:underline">Privacy Policy</a>.</p></div>
    <p class="form__status mono" role="status" aria-live="polite"></p>
  </form>
</section>
@endsection
