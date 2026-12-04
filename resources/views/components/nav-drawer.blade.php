<div class="drawer" id="menu" role="dialog" aria-modal="true" aria-label="Site navigation" inert data-lenis-prevent="">
  <div class="drawer__backdrop" data-drawer-close aria-hidden="true"></div>
  <div class="drawer__panel">
    <div class="drawer__head">
      <span class="drawer__tag">Where to?</span>
      <button class="drawer__close" type="button" data-drawer-close aria-label="Close menu">
        <span class="drawer__close-ico" aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </span>
        <span class="drawer__close-label">Close</span>
      </button>
    </div>

    <nav class="drawer__nav" aria-label="Primary navigation">
      @foreach($navItems as [$href, $label])
        <a href="{{ $href }}"@if($activePath === $href) aria-current="page" class="is-active"@endif>{{ $label }}</a>
      @endforeach
      <a href="mailto:firnaswahid@gmail.com">Email</a>
    </nav>

    <div class="drawer__foot">
      <span class="drawer__tag drawer__tag--hot">More!</span>
      <div class="drawer__socials">
        <a href="https://www.linkedin.com/in/wahid-firnas/" target="_blank" rel="noopener">LinkedIn</a>
        <a href="https://github.com/firnassw" target="_blank" rel="noopener">GitHub</a>
        <a href="https://www.instagram.com/firnassw/" target="_blank" rel="noopener">Instagram</a>
      </div>
    </div>
  </div>
</div>
