// Loader animation bootstrap: runs at the same position in <body> as the
// former inline script (directly after the .loader markup). Defines
// window.sbFilled, which public/assets/site.js awaits. Logic unchanged.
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
