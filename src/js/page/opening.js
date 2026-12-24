// The opening animation starts here, before the rest of the page has loaded. Once each time the app is opened, not on reloads,
// and never with Animations off or reduced motion. It also notes a first visit, when the puzzle picker opens.
(() => { let get = k => null; try { get = k => localStorage.getItem(k); } catch(e){}
  const de = document.documentElement; let first = false, off = false, seen = false, n = 2;
  try { const v = get('cube-lab-welcome'); first = v === '0' || (v === null && !localStorage.length); if (first && /^#(case|prefs)/.test(location.hash)) first = false; if (v === null) localStorage.setItem('cube-lab-welcome', first ? '0' : '1');
    const st = ['cll-lab-v1','cube-lab-333-v1','cube-lab-more-v1'].map(k => get(k) || ''), pz = get('cube-lab-puzzle'), all = st[pz === 'm' ? 2 : pz === '3' ? 1 : 0]; n = pz === 'm' ? 4 : pz === '3' ? 3 : 2;
    const th = /"theme":"(dark|light)"/.exec(all); if (th) de.dataset.theme = th[1]; off = /"anim":false/.test(all);
    seen = !!sessionStorage.getItem('cube-lab-open'); sessionStorage.setItem('cube-lab-open', '1'); } catch(e){}
  de.dataset.first = first ? '1' : ''; if (seen || off || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.createElement('div'); el.className = 'splash'; el.id = 'splash'; el.setAttribute('aria-hidden', 'true'); const cube = document.createElement('div'); cube.className = 'spc';
  // the same stickers as the logo of the puzzle you're on
  const [cols, step, size] = {2:['ULFU', 15, 13], 3:['ULUFURUBU', 9.67, 8.6], 4:['ULUFFUBUURULLUFU', 7.25, 6.25]}[n];
  [...cols].forEach((c, i) => { const x = i % n, y = Math.floor(i/n), t = document.createElement('i'), m = (n - 1)/2, a = Math.atan2(y - m, x - m) + .7, d = 120 + 40*((i*7) % 3);
    t.style.cssText = `left:${(1 + x*step)/.3}%;top:${(1 + y*step)/.3}%;width:${size/.3}%;height:${size/.3}%;background:var(--s-${c});--x:${Math.round(Math.cos(a)*d)}px;--y:${Math.round(Math.sin(a)*d)}px;--r:${(i % 2 ? 1 : -1)*140}deg;animation-delay:${Math.round((i*5 % cols.length)*110/cols.length)}ms`; cube.appendChild(t); });
  const w = document.createElement('b'); w.textContent = 'Cube Lab'; el.append(cube, w); document.body.appendChild(el); window.splashAt = performance.now(); })();
