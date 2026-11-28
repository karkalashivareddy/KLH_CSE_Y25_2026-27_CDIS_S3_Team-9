/* Applied before first paint. CSP-safe: same-origin external script, no inline script. */
(function () {
  var root = document.documentElement;
  var theme = 'dark';
  var motion = 'on';

  try {
    var storedTheme = window.localStorage.getItem('cr-theme');
    if (storedTheme === 'light' || storedTheme === 'dark' || storedTheme === 'system') {
      theme = storedTheme;
    }
    if (window.localStorage.getItem('cr-motion') === 'off') {
      motion = 'off';
    }
  } catch {
    /* Storage can be unavailable; defaults remain safe. */
  }

  var prefersLight = false;
  var prefersReduced = false;
  try {
    if (typeof window.matchMedia === 'function') {
      prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
      prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    /* Feature detection fallback keeps defaults. */
  }

  var resolved = theme === 'system' ? (prefersLight ? 'light' : 'dark') : theme;
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-setting', theme);
  root.setAttribute('data-motion', motion === 'off' || prefersReduced ? 'off' : 'on');
})();
