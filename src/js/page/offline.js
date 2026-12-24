// Offline: save the app on this device and keep its data from being cleared. The browser bar matches the theme.
(() => {
  const meta = document.querySelector('meta[name="theme-color"]');
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const sync = () => { const t = document.documentElement.getAttribute('data-theme');
    meta.content = (t === 'dark' || (t !== 'light' && mq.matches)) ? '#0C0D10' : '#F5F5F2'; };
  sync(); new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (mq.addEventListener) mq.addEventListener('change', sync);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
