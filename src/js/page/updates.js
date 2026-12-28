// Updates: the service worker downloads the newest page and reports its build. If it's newer than the
// one running, a bar offers to switch. Checks on open and whenever the app comes back to the front,
// since a home-screen app on iPhone usually resumes instead of relaunching.
(() => {
  const root = document.documentElement, BUILD = root.dataset.build || 'dev', BUILT = root.dataset.built;
  const canSW = 'serviceWorker' in navigator && window.isSecureContext;
  let ready = null, dismissed = null, bar = null, lastCheck = 0;
  const when = BUILT ? new Date(BUILT) : null;
  const verText = BUILD === 'dev' ? 'Version: development copy'
    : 'Version ' + BUILD + (when && !isNaN(when) ? ', from ' + when.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  document.querySelectorAll('.appVer').forEach(el => { el.textContent = verText; });
  if (!canSW) { document.querySelectorAll('.updRow').forEach(el => { el.hidden = true; }); return; }

  // A solve, inspection or timed drill is in progress
  const busy = () => document.body.classList.contains('focus') || !!document.querySelector('.timer.running,.timer.holding,.timer.ready,.timer.insp')
    || [...document.querySelectorAll('.countbar')].some(el => el.offsetParent !== null);
  function showBar() {
    if (!ready || ready === dismissed) return;
    if (busy()) { setTimeout(showBar, 5000); return; }  // never pop up over a running solve
    if (!bar) {
      bar = document.createElement('div'); bar.className = 'upd'; bar.setAttribute('role', 'status');
      bar.innerHTML = '<span>New version ready</span><button type="button" class="go">Update</button><button type="button" class="x" aria-label="Not now">×</button>';
      bar.querySelector('.go').addEventListener('click', () => location.reload());
      bar.querySelector('.x').addEventListener('click', () => { dismissed = ready; bar.hidden = true; });
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }
  function saw(build) {
    if (!build || build === 'dev' || BUILD === 'dev' || build === BUILD) return false;
    ready = build; showBar();
    document.querySelectorAll('.updCheck').forEach(b => { b.textContent = 'Update now'; });
    return true;
  }
  // Ask the service worker to fetch the newest page; resolves to its build, or null when offline
  async function ask() {
    const reg = await navigator.serviceWorker.ready, sw = reg.active;
    if (!sw) return null;
    return new Promise(res => {
      const ch = new MessageChannel(), t = setTimeout(() => res(null), 12000);
      ch.port1.onmessage = e => { clearTimeout(t); res(e.data && e.data.build); };
      sw.postMessage({ type: 'check' }, [ch.port2]);
    });
  }
  async function check() {
    lastCheck = Date.now();
    try { (await navigator.serviceWorker.getRegistration())?.update().catch(() => {}); } catch (e) {}
    try { return await ask(); } catch (e) { return null; }
  }
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'build') saw(e.data.build); });
  // once the app is up and the opening is over, so the download doesn't slow either one down
  const first = () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); setTimeout(() => check().then(saw), 2500); };
  if (document.readyState === 'complete') first(); else addEventListener('load', first);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > 60000) check().then(saw);
  });
  // Pull down from the top to check for a new version and reload. Not on timers, the 3D cube, charts or
  // form fields, not while a sheet is open, and never during a solve or timed drill.
  (() => {
    const PULL = 70, MAXD = 110, SKIP = '.timer,.stage3d,canvas,.chartwrap,input,textarea,select,.sheet,[role="dialog"]';
    const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    const SPIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
    let el = null, y0 = 0, x0 = 0, d = 0, pulling = false, live = false, working = false;
    const ind = () => { if (!el) { el = document.createElement('div'); el.className = 'ptr'; el.setAttribute('aria-live', 'polite');
      el.innerHTML = ARROW + '<span class="pmsg"></span>'; document.body.appendChild(el); } return el; };
    const place = (dist, op) => { const i = ind(); i.style.transform = 'translateY(' + (dist - 60) + 'px)'; i.style.opacity = op; };
    const reset = () => { if (!el) return; el.classList.add('back'); place(0, 0);
      setTimeout(() => { if (!working && el) { el.className = 'ptr'; el.innerHTML = ARROW + '<span class="pmsg"></span>'; } }, 260); };
    const sheetOpen = () => !!document.querySelector('.sheet:not([hidden])');
    document.addEventListener('touchstart', e => {
      live = pulling = false;
      if (working || e.touches.length !== 1 || window.scrollY > 0 || busy() || sheetOpen() || e.target.closest(SKIP)) return;
      live = true; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0;
    }, { passive: true });
    document.addEventListener('touchmove', e => {
      if (!live) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (!pulling) {
        if (dy < 0 || window.scrollY > 0 || Math.abs(dx) > Math.abs(dy)) { if (Math.abs(dx) > 10 || dy < -10) live = false; return; }
        if (dy < 10) return;
        pulling = true; ind().className = 'ptr';
      }
      e.preventDefault();
      d = Math.min(MAXD, Math.max(0, (dy - 10) * 0.55));
      place(d, Math.min(1, d / PULL)); el.classList.toggle('armed', d >= PULL);
    }, { passive: false });
    const end = async () => {
      if (!live) return; live = false;
      if (!pulling) return; pulling = false;
      if (d < PULL) { reset(); return; }
      working = true; el.className = 'ptr spin back'; el.innerHTML = SPIN + '<span class="pmsg"></span>'; place(56, 1);
      const build = await check();
      if (build) { location.reload(); return; }
      el.className = 'ptr back'; el.innerHTML = ARROW + '<span class="pmsg">Offline. Showing the saved copy.</span>';
      setTimeout(() => { working = false; reset(); }, 1800);
    };
    document.addEventListener('touchend', end); document.addEventListener('touchcancel', () => { if (pulling) { pulling = live = false; reset(); } else live = false; });
  })();
  document.addEventListener('click', async e => {
    const b = e.target.closest('.updCheck'); if (!b) return;
    if (ready) { location.reload(); return; }
    const msg = b.parentElement.querySelector('.updMsg');
    msg.className = 'msg updMsg'; msg.textContent = 'Checking...'; b.disabled = true;
    const build = await check(); b.disabled = false;
    if (!build) { msg.textContent = "Couldn't reach Cube Lab. Check your connection and try again."; msg.classList.add('err'); }
    else if (saw(build)) { msg.textContent = 'New version downloaded.'; msg.classList.add('ok'); }
    else { msg.textContent = "You're on the newest version."; msg.classList.add('ok'); }
  });
})();
