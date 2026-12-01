// Theme bootstrap: runs synchronously in <head> before CSS so the saved
// (or preferred) theme applies without a flash. Moved out of the Blade
// layout so Content-Security-Policy no longer needs 'unsafe-inline'
// for scripts. Logic unchanged from the former inline script.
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
  
