// The opening animation starts here, before the rest of the page has loaded. Once each time the app is opened, not on reloads,
// and never with Animations off or reduced motion. It also notes a first visit, when the puzzle picker opens.
(() => { let get = k => null; try { get = k => localStorage.getItem(k); } catch(e){}
  const de = document.documentElement; let first = false, off = false, seen = false, id = '2';
  try { const v = get('cube-lab-welcome'); first = v === '0' || (v === null && !localStorage.length); if (first && /^#(case|prefs)/.test(location.hash)) first = false; if (v === null) localStorage.setItem('cube-lab-welcome', first ? '0' : '1');
    const st = ['cll-lab-v1','cube-lab-333-v1','cube-lab-more-v1'].map(k => get(k) || ''), pz = get('cube-lab-puzzle'), all = st[pz === 'm' ? 2 : pz === '3' ? 1 : 0]; ev = /"ev":"([a-z0-9]+)"/.exec(st[2]); id = pz === 'm' ? ev ? ev[1] : '444' : pz === '3' ? '3' : '2';
    const th = /"theme":"(dark|light)"/.exec(all); if (th) de.dataset.theme = th[1]; off = /"anim":false/.test(all);
    seen = !!sessionStorage.getItem('cube-lab-open'); sessionStorage.setItem('cube-lab-open', '1'); } catch(e){}
  de.dataset.first = first ? '1' : ''; if (seen || off || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('div'); el.className = 'splash'; el.id = 'splash'; el.setAttribute('aria-hidden', 'true'); const cube = document.createElement('div'); cube.className = 'spc';
  // the same pieces as the logo of the puzzle you're on
  const ps = CubeMark.get(id); ps.forEach((p, i) => { const t = document.createElement('i'), a = Math.atan2(p[3] - 15, p[2] - 15) + .7, d = 120 + 40*((i*7) % 3);
    t.innerHTML = `<svg viewBox="0 0 30 30" width="100%" height="100%">${CubeMark.one(p)}</svg>`; t.style.cssText = `inset:0;transform-origin:${p[2]/.3}% ${p[3]/.3}%;--x:${Math.round(Math.cos(a)*d)}px;--y:${Math.round(Math.sin(a)*d)}px;--r:${(i % 2 ? 1 : -1)*140}deg;animation-delay:${Math.round((i*5 % ps.length)*110/ps.length)}ms`; cube.appendChild(t); });
  const w = document.createElement('b'); w.textContent = 'Cube Lab'; el.append(cube, w); document.body.appendChild(el); window.splashAt = performance.now();
  // a tap before the app has loaded still skips the rest, as soon as there's something to show
  el.addEventListener('pointerdown', () => { window.splashTap = true; }); })();
