/* Applied before first paint. CSP-safe: same-origin external script, no inline script. */
(function () {
  var root = document.documentElement;
  // Warm only the font used by the storefront/editorial and the actual
  // homepage hero. Other routes must not download the large campaign image.
  if (window.location.pathname === '/' || window.location.pathname === '/catalog' || window.location.pathname.startsWith('/products/') || window.location.pathname === '/login' || window.location.pathname === '/register') {
    var displayFont = document.createElement('link');
    displayFont.rel = 'preload';
    displayFont.as = 'font';
    displayFont.type = 'font/woff2';
    displayFont.crossOrigin = 'anonymous';
    displayFont.href = '/fonts/space-grotesk-latin-wght-normal.woff2';
    document.head.appendChild(displayFont);
  }
  if (window.location.pathname === '/') {
    var heroImage = document.createElement('link');
    heroImage.rel = 'preload';
    heroImage.as = 'image';
    heroImage.href = '/images/hero/aurora-signature-campaign-1200.webp';
    heroImage.setAttribute('imagesrcset', '/images/hero/aurora-signature-campaign-640.webp 640w, /images/hero/aurora-signature-campaign-1200.webp 1200w');
    heroImage.setAttribute('imagesizes', '(max-width: 600px) calc(100vw - 40px), 55vw');
    heroImage.setAttribute('fetchpriority', 'high');
    document.head.appendChild(heroImage);
  }
  if (window.location.pathname === '/login') {
    var accountImage = document.createElement('link');
    accountImage.rel = 'preload';
    accountImage.as = 'image';
    accountImage.href = '/images/auth/signin-editorial.webp';
    accountImage.setAttribute('fetchpriority', 'high');
    document.head.appendChild(accountImage);
  }
  if (window.location.pathname === '/register') {
    var registrationImage = document.createElement('link');
    registrationImage.rel = 'preload';
    registrationImage.as = 'image';
    registrationImage.href = '/images/auth/registration-editorial.webp';
    registrationImage.setAttribute('fetchpriority', 'high');
    document.head.appendChild(registrationImage);
  }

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
