// ---------- Pick your puzzle: the first visit, or a tap on the Cube Lab logo ----------
const Welcome = (() => { const E = MoreEngine, Dr = MoreDraw, OLD = {};
  const LIST = [['2','2x2'],['3','3x3'],['333oh','3x3 OH'],['444','4x4'],['555','5x5'],['666','6x6'],['777','7x7'],['pyram','Pyraminx'],['minx','Megaminx'],['skewb','Skewb'],['sq1','Square-1'],['fto','FTO'],['clock','Clock'],['rmini','Relays']];
  const f = x => Math.round(x*100)/100, svg = (box, g) => `<svg viewBox="${box}" aria-hidden="true">${g}</svg>`;
  const poly = (l, fill, w) => `<path d="M${l.map(p => f(p[0]) + ' ' + f(p[1])).join('L')}Z" fill="${fill}" stroke="var(--s-edge)" stroke-width="${w}" stroke-linejoin="round"/>`;
  // a cube seen from the front right: x right, y up, z toward you
  const iso = ([x, y, z]) => [(x - z)*.866, -(y*.98) + (x + z)*.5];
  function cube(n, k = 1, ox = 0, oy = 0){ let g = ''; const c = 2/n, P = l => l.map(iso).map(([a, b]) => [a*k + ox, b*k + oy]), m = .06 + .05/n, w = f((n > 5 ? .035 : n > 3 ? .045 : .06)*k);
    g += poly(P([[-1,1,-1],[1,1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1],[-1,1,1]]), 'var(--s-edge)', w*2);
    for (let i=0;i<n;i++) for (let j=0;j<n;j++){ const a = -1 + i*c + c*m, b = -1 + (i+1)*c - c*m, d = -1 + j*c + c*m, e = -1 + (j+1)*c - c*m;
      g += poly(P([[a,1,d],[b,1,d],[b,1,e],[a,1,e]]), 'var(--s-D)', 0) + poly(P([[a,d,1],[b,d,1],[b,e,1],[a,e,1]]), 'var(--s-F)', 0) + poly(P([[1,d,a],[1,d,b],[1,e,b],[1,e,a]]), 'var(--s-L)', 0); } return g; }
  // any other puzzle, solved: its sides that face you, on a dark body
  function solid(polys, th, ph){ const v = [Math.cos(ph)*Math.sin(th), Math.sin(ph), Math.cos(ph)*Math.cos(th)], r = [Math.cos(th), 0, -Math.sin(th)], u = E.cross(v, r), l = polys.filter(p => E.dot(p.n, v) > .02).map(p => ({...p, q:p.pts.map(x => [E.dot(x, r), -E.dot(x, u)])}));
    l.sort((a, b) => (a.k || 0) - (b.k || 0)); const X = l.flatMap(p => p.q.map(q => q[0])), Y = l.flatMap(p => p.q.map(q => q[1])), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), pad = (y1 - y0)*.03;
    return svg([x0 - pad, y0 - pad, x1 - x0 + 2*pad, y1 - y0 + 2*pad].map(f).join(' '), l.map(p => poly(p.q, p.fill, p.k > 0 ? 0 : f(pad))).join('')); }
  const twisty = (P, th, ph) => solid(Dr.whole(P, P.stickers.map(s => P.colors[s.f])), th, ph);
  const BOX = '-1.85 -2.05 3.7 4.1', EYE = '<circle cx="1.32" cy="1.5" r=".52" fill="var(--ink)" stroke="var(--surface)" stroke-width=".12"/><path d="M1.02 1.5Q1.32 1.24 1.62 1.5Q1.32 1.76 1.02 1.5ZM1.06 1.78 1.58 1.22" fill="none" stroke="var(--bg)" stroke-width=".09" stroke-linecap="round"/>';
  const PIC = {'2':() => svg(BOX, cube(2)), '3':() => svg(BOX, cube(3)), '444':() => svg(BOX, cube(4)), '555':() => svg(BOX, cube(5)), '666':() => svg(BOX, cube(6)), '777':() => svg(BOX, cube(7)),
    '333oh':() => svg(BOX, cube(3) + '<circle cx="1.32" cy="1.5" r=".52" fill="var(--ink)" stroke="var(--surface)" stroke-width=".12"/><text x="1.32" y="1.74" text-anchor="middle" font-size=".7" font-weight="700" font-family="var(--f-body)" fill="var(--bg)">1</text>'),
    pyram:() => twisty(E.pyraminx(), .35, .3), minx:() => twisty(E.megaminx(), .3, .5), skewb:() => twisty(E.skewb(), .785, .6), fto:() => twisty(E.fto(), .25, .42), sq1:() => solid(Dr.sq1Polys(E.sq1Solved()), .6, .55),
    clock:() => Dr.clockIcon(E.clockApply('')),
    '333bf':() => svg(BOX, cube(3) + EYE), '444bf':() => svg(BOX, cube(4) + EYE),
    rmini:() => svg('-3.1 -2.05 6.2 4.1', cube(2, .62, -1.75, -.55) + cube(4, .62, 1.75, -.55) + cube(3, .78, 0, .5))};
  const roots = ['app2','app3','appM'].map(i => document.getElementById(i)); let el = null, from = null, first = false;
  const list = () => CubeLab.blindOn() ? [...LIST, ['333bf','3x3 Blind'], ['444bf','4x4 Blind']] : LIST;
  const pic = id => { try { return OLD[id] || (OLD[id] = PIC[id]()); } catch(e){ return ''; } };
  const flag = () => { try { localStorage.setItem('cube-lab-welcome', '1'); } catch(e){} };
  function open(isFirst){ if (el && !el.hidden) return; first = !!isFirst; from = document.activeElement; if (!el){ el = document.createElement('div'); el.id = 'welcome'; el.className = 'welc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'wTitle'); document.body.appendChild(el);
      el.addEventListener('click', e => { const t = e.target.closest('[data-wp]'); if (t) pick(t.dataset.wp); else if (e.target.closest('[data-wx]')) close(); }); }
    const at = CubeLab.where(), cur = first ? '' : /^r/.test(at) ? 'rmini' : at;
    el.innerHTML = `<div class="win"><div class="wtop"><div class="brand">${roots[0].querySelector('.mark').outerHTML}<span>Cube Lab</span></div>${first ? '' : '<button class="x" data-wx aria-label="Close">×</button>'}</div>
      <div><h2 id="wTitle" tabindex="-1">Pick your puzzle</h2><p class="wsub">${first ? 'Learn algs, drill cases and time solves. To switch later, tap the logo at the top.' : 'Each puzzle keeps its own progress and times.'}</p></div>
      <div class="wgrid">${list().map(([id, n], i) => `<button type="button" class="wtile" data-wp="${id}" style="--i:${i}"${id === cur ? ' aria-current="true"' : ''}>${pic(id)}<span>${n}</span></button>`).join('')}</div></div>`;
    el.hidden = false; el.classList.remove('closing'); el.classList.toggle('win1', CubeLab.animOn()); el.scrollTop = 0; roots.forEach(r => { r.inert = true; }); document.body.style.overflow = 'hidden'; el.querySelector('#wTitle').focus({preventScroll:true}); }
  function close(quiet){ if (!el || el.hidden) return; flag(); roots.forEach(r => { r.inert = false; }); document.body.style.overflow = ''; el.hidden = true;
    if (CubeLab.animOn()){ el.classList.add('closing'); setTimeout(() => el.classList.remove('closing'), 170); } if (!quiet && from && from.isConnected && from.offsetParent) from.focus({preventScroll:true}); }
  function pick(id){ close(true); if (first || /^#(case-|prefs)/.test(location.hash)) location.hash = '#learn'; if (id === '2' || id === '3') CubeLab.go(id); else CubeLab.go('m', id === 'rmini' ? CubeLab.relayNow() : id); scrollTo(0, 0); }
  document.addEventListener('click', e => { if (e.target.closest('[data-home]')) open(false); });
  // while it's open, keys are for the picker: Space must not start a timer behind it
  const keys = e => { if (!el || el.hidden) return; e.stopImmediatePropagation(); if (e.type === 'keydown' && e.key === 'Escape' && !first) close(); }; addEventListener('keydown', keys, true); addEventListener('keyup', keys, true);
  addEventListener('hashchange', () => { if (!first) close(true); });
  // ---- the end of the opening animation: the logo shrinks onto the one in the header ----
  function splash(){ const sp = document.getElementById('splash'); if (!sp) return; let done = false;
    const end = fast => { if (done) return; done = true; removeEventListener('keydown', key, true); sp.classList.add('out'); const c = sp.querySelector('.spc'), w = sp.querySelector('b'), on = el && !el.hidden ? el : roots.find(r => !r.hidden), m = on && on.querySelector('.mark'), r = m && m.getBoundingClientRect(), q = c.getBoundingClientRect();
      if (el && !el.hidden){ el.classList.remove('win1'); void el.offsetWidth; el.classList.add('win1'); }
      if (!c.animate){ sp.remove(); return; } const ms = fast ? 200 : 420, o = {duration:ms, easing:'cubic-bezier(.5,0,.15,1)', fill:'forwards'}; w.animate([{opacity:getComputedStyle(w).opacity}, {opacity:0}], {duration:ms*.35, fill:'forwards'});
      if (!fast && r && r.width && r.bottom > 0 && r.top < innerHeight){ m.style.visibility = 'hidden'; c.animate([{transform:'none'}, {transform:`translate(${r.left + r.width/2 - q.left - q.width/2}px,${r.top + r.height/2 - q.top - q.height/2}px) scale(${r.width/108})`}], o); }
      else c.animate([{opacity:1}, {opacity:0}], {...o, duration:ms*.6});
      const bg = getComputedStyle(sp).backgroundColor, clear = bg.replace(/^rgb\((.*)\)$/, 'rgba($1, 0)'); sp.style.animation = 'none'; sp.animate([{backgroundColor:bg}, {backgroundColor:clear}], {...o, easing:'ease-in-out'});
      setTimeout(() => { if (m) m.style.visibility = ''; sp.remove(); }, ms); };
    const key = e => { if (['Tab','Shift'].includes(e.key)) return; e.stopImmediatePropagation(); if (e.code === 'Space') e.preventDefault(); end(true); }; addEventListener('keydown', key, true); sp.addEventListener('pointerdown', () => end(true)); if (window.splashTap){ end(true); return; }
    requestAnimationFrame(() => setTimeout(() => end(false), Math.max(0, 1080 - (performance.now() - (window.splashAt || 0))))); }
  return {open, close, splash};
})();
CubeLab.ready(); if (document.documentElement.dataset.first) Welcome.open(true); Welcome.splash();
