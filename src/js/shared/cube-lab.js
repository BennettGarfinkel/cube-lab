const CubeLab = (() => {
  const apps = {}, roots = { '2': document.getElementById('app2'), '3': document.getElementById('app3'), 'm': document.getElementById('appM') };
  const KEY = 'cube-lab-puzzle';
  let cur = '2'; try { const v = localStorage.getItem(KEY); if (v === '2' || v === '3' || v === 'm') cur = v; } catch (e) {}
  const show = pz => { for (const [k, r] of Object.entries(roots)) r.hidden = k !== pz;
    names(); };
  // the header says which puzzle you're on; tapping it opens the picker
  function names(){ for (const [k, r] of Object.entries(roots)){ const n = k === 'm' ? (apps.m ? apps.m.eventName() : '') : k + 'x' + k, b = r.querySelector('[data-home]'); if (!b) continue; r.querySelector('[data-pzn]').textContent = n; { const m = r.querySelector('.mark'), ev = k === 'm' ? apps.m ? apps.m.getEvent() : '444' : k; if (m.dataset.pz !== ev){ m.dataset.pz = ev; m.innerHTML = CubeMark.html(ev); } } r.querySelector('.pzn').hidden = !n; b.setAttribute('aria-label', `Cube Lab${n ? `, ${n}` : ''}. Switch puzzle`); } }
  show(cur);
  const POINTER = new Set(['click', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'input', 'change', 'toggle', 'contextmenu', 'focusin', 'focusout']);
  const FREE = new Set(['visibilitychange', 'pagehide', 'resize']);
  function scope(pz){
    const root = roots[pz], active = () => cur === pz, wrapped = new WeakMap();
    const gate = (type, fn) => { if (!fn || FREE.has(type)) return fn; if (wrapped.has(fn)) return wrapped.get(fn);
      const g = function (e) { if (!active()) return; if (POINTER.has(type) && e.target && e.target.nodeType === 1 && !root.contains(e.target)) return; return typeof fn === 'function' ? fn.call(this, e) : fn.handleEvent(e); };
      wrapped.set(fn, g); return g; };
    const listen = t => ({ add: (type, fn, o) => t.addEventListener(type, gate(type, fn), o), remove: (type, fn, o) => t.removeEventListener(type, wrapped.get(fn) || fn, o) });
    const prox = (t, extra) => new Proxy(t, {
      get(target, p){ if (p in extra) return extra[p]; const v = Reflect.get(target, p); return typeof v === 'function' ? v.bind(target) : v; },
      set(target, p, v){ target[p] = v; return true; } });
    const dl = listen(document), wl = listen(window);
    return {
      document: prox(document, { addEventListener: dl.add, removeEventListener: dl.remove, querySelector: s => root.querySelector(s), querySelectorAll: s => root.querySelectorAll(s) }),
      window: prox(window, { addEventListener: wl.add, removeEventListener: wl.remove }),
      active };
  }
  function register(pz, api){ apps[pz] = api; }
  // the 3D library (three.js r128, MIT) is served with the page and loaded the first time a 3D view opens
  let threeP = null;
  function loadThree(){ if (window.THREE) return Promise.resolve(); if (threeP) return threeP;
    threeP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '/vendor/three-r128.min.js';
      sc.onload = () => window.THREE ? res() : rej(new Error('three.js did not load')); sc.onerror = () => { threeP = null; sc.remove(); rej(new Error('three.js did not load')); }; document.head.appendChild(sc); });
    return threeP; }
  // fetched quietly once the page has settled, so the first 3D view opens right away. Never in the middle of a timed solve
  const warm3D = () => { if (window.THREE) return; if (document.body.classList.contains('focus')) return void setTimeout(warm3D, 4000); (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { loadThree().catch(() => {}); }); };
  if (document.readyState === 'complete') setTimeout(warm3D, 1500); else window.addEventListener('load', () => setTimeout(warm3D, 1500), {once:true});
  // what a 3D view shows until the library is here: the same puzzle in gray, drawn at the size and angle the real one opens at.
  // polys: [{pts, n}] in 3D, d: how far away the camera is
  function skel3D(polys, d, view){ const th = view ? view.theta : .62, ph = view ? view.phi : .5, st = Math.sin(th), ct = Math.cos(th), sp = Math.sin(ph), cp = Math.cos(ph), cam = [d*cp*st, d*sp, d*cp*ct], f = 1/Math.tan(Math.PI/12);
    const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], x = [ct, 0, -st], y = [-sp*st, cp, -sp*ct], z = [cp*st, sp, cp*ct], at = p => { const k = f/(d - dot(p, z)); return (dot(p, x)*k*100).toFixed(1) + ',' + (-dot(p, y)*k*100).toFixed(1); };
    const mid = p => p.reduce((a, q) => [a[0] + q[0]/p.length, a[1] + q[1]/p.length, a[2] + q[2]/p.length], [0, 0, 0]);
    const l = polys.map(p => ({...p, m:mid(p.pts)})).filter(p => dot(p.n, [cam[0]-p.m[0], cam[1]-p.m[1], cam[2]-p.m[2]]) > 0).sort((a, b) => dot(a.m, z) - dot(b.m, z));
    return `<div class="err sk3d" role="status" aria-label="Loading 3D"><svg viewBox="-100 -100 200 200" aria-hidden="true">${l.map(p => `<polygon points="${p.pts.map(at).join(' ')}"/>`).join('')}</svg></div>`; }
  function skelCube(n, d){ const h = n/2, w = .42, out = []; for (const [N, U, V] of [[[0,1,0],[1,0,0],[0,0,1]], [[0,0,1],[1,0,0],[0,1,0]], [[1,0,0],[0,0,1],[0,1,0]]])
      for (let i=0;i<n;i++) for (let k=0;k<n;k++){ const a = i - h + .5, b = k - h + .5, at = (u, v) => [0,1,2].map(j => N[j]*h + U[j]*(a+u) + V[j]*(b+v)); out.push({n:N, pts:[at(-w,-w), at(w,-w), at(w,w), at(-w,w)]}); }
    return skel3D(out, d); }
  // worker code is the same code the page runs, cut out of the page between /*<name*/ and /*name>*/ markers
  const srcs = {};
  function src(name){ if (srcs[name]) return srcs[name]; const a = '/*<' + name + '*/', b = '/*' + name + '>*/';
    for (const sc of document.scripts){ const t = sc.text, i = t.indexOf(a); if (i < 0) continue; const j = t.indexOf(b, i); if (j > i) return srcs[name] = t.slice(i + a.length, j); }
    throw new Error('missing worker source ' + name); }

  // ---- motion ----
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animOn = () => !reduce() && !(apps[cur] && apps[cur].prefs().anim === false);
  function applyAnim(){ document.body.classList.toggle('noanim', !animOn()); document.body.classList.toggle('nogroups', !!apps[cur] && apps[cur].prefs().groups === false); }
  // something that just got hidden plays its way out (CSS .closing), without holding anything up
  function leave(el){ if (!animOn() || vtNow) return; el.classList.add('closing'); clearTimeout(el._bye); el._bye = setTimeout(() => el.classList.remove('closing'), 175); }
  function sheetOut(el){ if (el.hidden) return; el.hidden = true; leave(el); }
  // new content in the same spot fades in
  function fade(el){ if (!el || !animOn()) return; el.classList.remove('fadein'); void el.offsetWidth; el.classList.add('fadein'); }
  // panels that redraw in place when you tap something (a set, a drill, Mine, a One-look screen) come in softly instead of jumping.
  // Never while a solve is running, and not when the whole tab is already coming in
  const SWAPS = '#nextUp,#sets,#tHold,#tPrev,#sPrev,#mPrev,#mScr,#pracCat,#algCat,#sRenameRow,#caseBody,#cardStage,#rdStage,#o3Stage,#olStage,#lpNext,#lpSets,#ldHold,#ldPrev,#mRelPrev,#mRenameRow,#lsDrillBody,#lkBody,#lcStage,#loStage', STAGES = ['o3Stage', 'olStage', 'loStage'];
  let tapAt = 0; document.addEventListener('click', () => { tapAt = performance.now(); }, true);
  const swapObs = new MutationObserver(ms => { if (!animOn() || vtNow || document.body.classList.contains('focus')) return; const seen = new Set();
    for (const m of ms){ const el = m.target; if (seen.has(el) || el.hidden || (m.type === 'childList' && !m.addedNodes.length)) continue; seen.add(el);
      if (!STAGES.includes(el.id) && performance.now() - tapAt > 150) continue;
      const v = el.closest('section.view'); if (!v || v.hidden || !el.animate || [v, el].some(x => x.getAnimations().some(a => a.playState === 'running'))) continue;
      el.animate([{opacity:.2}, {opacity:1}], {duration:220, easing:'ease-out'}); } });
  // fold-out sections slide open and shut
  const folds = new WeakMap();
  document.addEventListener('click', e => { const sm = e.target.closest && e.target.closest('summary'), d = sm && sm.parentElement; if (!d || d.tagName !== 'DETAILS' || !d.animate || e.defaultPrevented || !animOn()) return;
    const inside = e.target.closest('a,button,input,select,label'); if (inside && sm.contains(inside)) return;
    e.preventDefault();
    const cs = getComputedStyle(d), sum = ks => ks.reduce((a, k) => a + (parseFloat(cs[k]) || 0), 0), now = d.getBoundingClientRect().height, old = folds.get(d);
    const shut = sm.offsetHeight + sum(['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth']), closing = d.open && !(old && old.closing);
    if (old){ old.over = true; old.a.cancel(); }
    d.open = true; d.style.overflow = ''; const to = closing ? shut : d.getBoundingClientRect().height, st = {closing, over:false};
    d.style.overflow = 'hidden'; d.style.boxSizing = 'border-box'; d.style.flexShrink = '0';   // or a scrolling sheet squeezes it flat while it opens
    st.a = d.animate([{height:now + 'px'}, {height:to + 'px'}], {duration: Math.min(300, 160 + Math.abs(to-now)/6), easing:'cubic-bezier(.2,.8,.2,1)', fill:'forwards'}); folds.set(d, st);
    const end = () => { if (st.over) return; st.over = true; folds.delete(d); if (closing) d.open = false; d.style.overflow = d.style.boxSizing = d.style.flexShrink = ''; st.a.cancel(); };
    st.a.onfinish = end; setTimeout(end, 450); });
  // Learn <-> a case's page: where the browser supports view transitions, the case diagram flies between its card and
  // the case page while the rest cross-fades. Elsewhere (or with animations off) the usual fade is used.
  let vtNow = false;
  // The app sets the scroll itself (top of a case page, back to where you were on Learn). If the browser also restored it
  // when going back, the case page would jump down to Learn's spot for a moment before Learn showed up.
  try { history.scrollRestoration = 'manual'; } catch(e){}
  let vtLast = null;
  // from one case page to another (the links at the bottom, Details in 3D), the new case takes the old one's place, so going back still leads to Learn
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#case-"]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !/^#case-/.test(location.hash)) return;
    e.preventDefault(); location.replace(a.getAttribute('href')); });
  function navigate(route, root, $){ const to = location.hash.slice(1), toCase = /^case-/.test(to);
    const from = root && !root.hidden ? (root.querySelector('section.view:not([hidden])') || {}).id : null;
    // from the 3D viewer's Details button, the cube itself flies to the diagram on the case page
    const view3d = root && !root.hidden && toCase ? root.querySelector('#sheet:not([hidden]) #vStage') : null;
    const pair = !!view3d || (from === 'v-learn' && toCase) || (from === 'v-case' && !toCase && (to === 'learn' || to === ''));
    if (!pair || !document.startViewTransition || !animOn()){ route(); return; }
    const id = toCase ? to.slice(5) : (root.querySelector('#caseBody .chero [data-v3]') || {dataset:{}}).dataset.v3;
    const inView = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };
    const cardPic = () => [...root.querySelectorAll('#v-learn [data-v3="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]')].find(inView);
    const heroPic = () => root.querySelector('#caseBody .chero [data-v3]');
    const named = []; const name = el => { if (el){ el.style.viewTransitionName = 'casepic'; named.push(el); } };
    name(view3d || (toCase ? cardPic() : heroPic()));
    vtNow = true; let y = null;
    // keep the browser from shifting the page while the transition plays (the app puts Learn's scroll back itself)
    const de = document.documentElement; de.style.overflowAnchor = 'none';
    const vt = document.startViewTransition(() => { named.forEach(el => { el.style.viewTransitionName = ''; }); named.length = 0; route(); y = scrollY; if (id) name(toCase ? heroPic() : cardPic()); });
    const mine = vtLast = vt; vt.ready.catch(() => {});   // a quick second tap skips this one, which is fine
    vt.finished.finally(() => { named.forEach(el => { el.style.viewTransitionName = ''; }); if (vtLast !== mine) return; vtNow = false; de.style.overflowAnchor = ''; if (y !== null && Math.abs(scrollY - y) > 1) scrollTo(0, y); }); }
  // while timing or inspecting, the page can't be scrolled (touch, trackpad, mouse wheel or keys)
  // (Attack's alg list is the exception: it scrolls while the clock runs)
  const noScroll = e => { if (!document.body.classList.contains('focus')) return; const l = document.body.classList.contains('atkrun') && e.target.closest && e.target.closest('.atklist');
    if (l && l.scrollHeight > l.clientHeight) return; if (e.cancelable) e.preventDefault(); };
  const noScrollKey = e => { if (document.body.classList.contains('focus') && ['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)) e.preventDefault(); };
  function scrollLock(on){ const f = on ? addEventListener : removeEventListener;
    f('wheel', noScroll, {passive:false}); f('touchmove', noScroll, {passive:false}); f('keydown', noScrollKey, true); }
  // the clock always sits in the middle of the screen while inspecting or solving, however tall the scramble above it is
  function midClock(el){ const st = el.closest('.stage'), t = el.querySelector('.t'); if (!st || !t) return; st.style.transition = 'none'; st.style.setProperty('--fy', '0px'); const r = t.getBoundingClientRect(), y = Math.round(innerHeight/2 - r.top - r.height/2); void st.offsetWidth; st.style.transition = ''; st.style.setProperty('--fy', y + 'px'); }
  addEventListener('resize', () => { if (focusMode.el && document.body.classList.contains('focus')) midClock(focusMode.el); });
  function focusMode(on, timerEl){ const was = document.body.classList.contains('focus');
    // another tab's timer getting its next scramble mustn't bring the page back while this one runs
    if (!on && was && timerEl && focusMode.el && focusMode.el !== timerEl) return;
    document.body.classList.toggle('focus', !!on);
    if (!!on !== was) scrollLock(!!on);
    clearTimeout(focusMode.t); document.body.classList.remove('focusdone');
    if (on) focusMode.t = setTimeout(()=>{ if (document.body.classList.contains('focus')) document.body.classList.add('focusdone'); }, 260);
    if (!on || was || !timerEl) return; const r = timerEl.getBoundingClientRect(), top = 70, bottom = innerHeight - 20;
    if (r.top < top || r.bottom > bottom) window.scrollBy(0, r.top + r.height/2 - innerHeight/2); focusMode.el = timerEl; midClock(timerEl); }
  // the tab underline glides to the active tab; the view fades up
  // on a sideways phone, a tab with a timer opens at its scramble and timer. The tabs and options are a swipe up
  let toStage = 0; function showTimer(nav){ cancelAnimationFrame(toStage); if (innerHeight > 500 || innerWidth < 600 || !matchMedia('(pointer:coarse)').matches) return;
    toStage = requestAnimationFrame(() => { const st = [...nav.closest('.wrap').querySelectorAll('section.view:not([hidden]) .stage')].find(x => x.offsetParent), t = st && st.querySelector('.timer'); if (!t || !t.offsetParent || t.getBoundingClientRect().bottom <= innerHeight) return; window.scrollTo(0, st.getBoundingClientRect().top + scrollY - nav.offsetHeight - 6); }); }
  function tabs(nav, quiet){ if (!nav) return; showTimer(nav); nav.classList.add('ind'); let ind = nav.querySelector('.tabind'); if (!ind){ ind = document.createElement('i'); ind.className = 'tabind'; nav.appendChild(ind); }
    const a = nav.querySelector('a[aria-current="page"]'), root = nav.closest('#app2,#app3,#appM');
    const place = () => { if (!a){ ind.style.width = '0px'; return; } const pd = parseFloat(getComputedStyle(a).paddingLeft) || 0; ind.style.width = Math.max(0, a.offsetWidth - 2*pd) + 'px'; ind.style.transform = `translateX(${a.offsetLeft + pd}px)`; ind.style.backgroundColor = getComputedStyle(a).getPropertyValue('--tc') || ''; };
    if (!ind.dataset.placed){ ind.style.transition = 'none'; place(); ind.offsetWidth; ind.style.transition = ''; ind.dataset.placed = '1'; } else place();
    if (!quiet && !vtNow && root && !root.hidden && animOn()){ const v = root.querySelector('section.view:not([hidden])'); if (v){ v.classList.remove('vin'); void v.offsetWidth; v.classList.add('vin'); } } }
  window.addEventListener('resize', () => { for (const r of Object.values(roots)) if (!r.hidden) tabs(r.querySelector('nav.tabs'), true); });
  // segmented controls: when a choice is tapped, the selected background slides from the old choice to the new one.
  // The page may redraw the control on the tap, so the old spot is noted on pointerdown and a ghost makes the trip.
  let segFrom = null;
  const pressedIn = seg => seg.querySelector(':scope > button[aria-pressed="true"]');
  document.addEventListener('pointerdown', e => { segFrom = null; const b = e.target.closest && e.target.closest('.seg > button'); if (!b || !animOn()) return;
    const seg = b.parentElement; const old = pressedIn(seg); if (!old || old === b) return;
    const sr = seg.getBoundingClientRect(), r = old.getBoundingClientRect(); segFrom = {seg, x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height, t: Date.now()}; }, true);
  document.addEventListener('click', e => { const f = segFrom; segFrom = null; if (!f || Date.now() - f.t > 1500) return;
    requestAnimationFrame(() => { const seg = f.seg; if (!seg.isConnected) return; const now = pressedIn(seg); if (!now) return;
      const sr = seg.getBoundingClientRect(), r = now.getBoundingClientRect(), x = r.left - sr.left, y = r.top - sr.top;
      if (Math.abs(x - f.x) < 1 && Math.abs(y - f.y) < 1) return;
      seg.querySelectorAll(':scope > .segghost').forEach(g => g.remove()); seg.querySelectorAll(':scope > .segin').forEach(b => b.classList.remove('segin'));
      const g = document.createElement('i'); g.className = 'segghost'; g.setAttribute('aria-hidden', 'true'); seg.appendChild(g); now.classList.add('segin');
      const a = g.animate([{transform:`translate(${f.x}px,${f.y}px)`, width:f.w + 'px', height:f.h + 'px'}, {transform:`translate(${x}px,${y}px)`, width:r.width + 'px', height:r.height + 'px'}],
        {duration:280, easing:'cubic-bezier(.3,1.25,.5,1)', fill:'forwards'});
      // a backup timer cleans up too, so a stalled slide (tab in the background, busy phone) never leaves the choice without its background
      let done = false; const end = () => { if (done) return; done = true; g.remove(); now.classList.remove('segin'); }; a.onfinish = end; a.oncancel = end; setTimeout(end, 700); }); });
  // the answer side of a flashcard flips into view
  function flip(el, fn){ if (!el || !animOn() || !el.animate){ fn(); return; }
    // the turn keeps the same speed through the halfway point (the curves' slopes match across the 260 / 390 ms halves)
    // first half: turn the question side away; second half: the answer side turns in while the card eases to its new height
    const P = 'perspective(1600px)', h0 = el.offsetHeight; el.style.height = h0 + 'px'; el.style.overflow = 'hidden';
    const out = el.animate([{transform:`${P} rotateY(0deg) scale(1)`, filter:'brightness(1)', boxShadow:'0 1px 2px rgba(0,0,0,.05)'},{transform:`${P} rotateY(90deg) scale(.97)`, filter:'brightness(.82)', boxShadow:'0 26px 40px -18px rgba(0,0,0,.35)'}], {duration:260, easing:'cubic-bezier(.5,0,.75,.5)', fill:'forwards'});
    out.onfinish = () => { fn(); el.style.height = ''; const h1 = el.offsetHeight; el.style.height = h0 + 'px'; out.cancel();
      const inn = el.animate([{transform:`${P} rotateY(-90deg) scale(.97)`, height:h0 + 'px', filter:'brightness(.82)', boxShadow:'0 26px 40px -18px rgba(0,0,0,.35)'},{transform:`${P} rotateY(0deg) scale(1)`, height:h1 + 'px', filter:'brightness(1)', boxShadow:'0 1px 2px rgba(0,0,0,.05)'}], {duration:390, easing:'cubic-bezier(.25,.75,.6,1)'});
      const done = () => { el.style.height = ''; el.style.overflow = ''; }; inn.onfinish = done; inn.oncancel = done; }; }
  // timer: the final time settles when a solve stops; a new best bursts
  let lastStop = 0;
  function burst(from, big){ if (from) celebrate(from, big); }
  const timerObs = new MutationObserver(ms => { for (const m of ms){ const el = m.target, was = (m.oldValue || '').split(' ').includes('running');
      if (!(m.oldValue || '').split(' ').includes('ready') && el.classList.contains('ready')) haptic('ready');
      if (was && !el.classList.contains('running')){ lastStop = Date.now(); const t = el.querySelector('.t'); if (t && animOn()){ t.classList.remove('land'); void t.offsetWidth; t.classList.add('land'); } } } });
  const pbSeen = new WeakMap();
  const lastObs = new MutationObserver(ms => { for (const m of ms){ const el = m.target, pb = el.querySelector('.pbmsg'); if (!pb || el.hidden) continue;
      const key = el.textContent; if (pbSeen.get(el) === key) continue; pbSeen.set(el, key);
      const typed = document.activeElement && /^sTypeIn/.test(document.activeElement.id || '');
      if (Date.now() - lastStop < 2500 || typed) burst(el.querySelector('.big') || pb, (+el.dataset.pbn || 1) > 1); } });
  function watch(){ for (const r of Object.values(roots)){ r.querySelectorAll(SWAPS).forEach(e => swapObs.observe(e, {childList:true, attributes:true, attributeFilter:['hidden']})); r.querySelectorAll('.timer').forEach(t => timerObs.observe(t, {attributes:true, attributeFilter:['class'], attributeOldValue:true})); const sl = r.querySelector('#sLast'); if (sl) lastObs.observe(sl, {childList:true, subtree:true, characterData:true}); } }

  // practice settings are shared (color neutral isn't: each puzzle has its own): the most recently changed value wins and is copied to the other puzzle
  const SHARED = ['insp', 'alerts', 'wake', 'theme', 'anim', 'multi', 'parts', 'hints', 'groups', 'hideT', 'entry', 'scHide', 'gLetters'];
  function syncShared(){ const list = Object.entries(apps); if (list.length < 2) return; const dirty = new Set();
    for (const k of SHARED){ let best = null;
      for (const [pz, a] of list){ const p = a.prefs(), t = (p.sharedT || {})[k] || 0; if (!best || t > best.t || (t === best.t && pz === cur)) best = {t, v:p[k], pz}; }
      for (const [pz, a] of list){ if (pz === best.pz) continue; const p = a.prefs(), t = (p.sharedT || {})[k] || 0;
        if (p[k] !== best.v || t !== best.t){ if (best.v === undefined) delete p[k]; else p[k] = best.v; (p.sharedT = p.sharedT || {})[k] = best.t; dirty.add(a); } } }
    for (const a of dirty){ try { a.save(); a.afterShared(); } catch (e) {} } }
  function switchTo(pz){ if (pz === cur || !apps[pz]) return; try { apps[cur] && apps[cur].leave && apps[cur].leave(); } catch (e) {} syncShared(); const prev = cur; cur = pz; try { localStorage.setItem(KEY, pz); } catch (e) {}
    document.body.classList.remove('focus'); show(pz); applyAnim();
    // the page fades in
    const r = roots[pz]; r.classList.remove('pzin'); void r.offsetWidth; if (animOn()) r.classList.add('pzin');
    apps[pz].show(); window.scrollTo(0, 0); }
  const go = (pz, ev) => { switchTo(pz); if (ev && apps[pz].event) apps[pz].event(ev); }, where = () => cur === 'm' && apps.m ? apps.m.getEvent() : cur;
  function ready(){ syncShared(); applyAnim(); names(); watch(); const a = apps[cur]; if (a){ a.applyTheme(); a.show(); }
    // the puzzles you aren't looking at draw their pages once the phone is idle, so switching to them is quick
    (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { for (const [pz, x] of Object.entries(apps)) if (pz !== cur && x.prewarm) try { x.prewarm(); } catch (e) {} }, {timeout: 4000}); }
  // one backup code and one csTimer file cover every puzzle
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))), dec = t => JSON.parse(decodeURIComponent(escape(atob(t))));
  // CUBELAB2 codes are the same data compressed (deflate), in URL-safe base64: usually 4-5 times shorter than CUBELAB1
  const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  // a damaged or hostile code can't make the page decompress without end: output past 64 MB is refused
  const squeeze = async (u8, T, cap = 64e6) => { const rd = new Blob([u8]).stream().pipeThrough(T).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > cap) { rd.cancel().catch(() => {}); throw new Error('too big'); } parts.push(value); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
  // CUBELAB3: before compressing, solve history is stored by column (all times together, all dates as gaps,
  // each scramble move as one letter). Same data, laid out so deflate shrinks it much further. Lossless:
  // anything that doesn't fit the pattern is kept exactly as it was.
  const MOVES = []; for (const f of 'RUFLDB') for (const m of ['', "'", '2']) MOVES.push(f + m);
  const MCH = 'abcdefghijklmnopqr', M2C = Object.fromEntries(MOVES.map((m, i) => [m, MCH[i]]));
  const packScr = s => { if (typeof s !== 'string') return null; if (s === '') return '';
    const t = s.split(' '), o = t.map(m => M2C[m]); return o.every(Boolean) && o.length === t.length ? o.join('') : null; };
  const unpackScr = p => p === '' ? '' : [...p].map(c => MOVES[MCH.indexOf(c)]).join(' ');
  function packSolves(list){
    if (!Array.isArray(list) || !list.every(r => Array.isArray(r) && r.length >= 4 && typeof r[0] === 'number' && typeof r[2] === 'number')) return null;
    const out = { t: [], p: [], d: [], s: [], x: {} }; let prev = 0;
    list.forEach((r, i) => { out.t.push(r[0]); out.p.push(r[1]); out.d.push(r[2] - prev); prev = r[2];
      const ps = packScr(r[3]); out.s.push(ps === null ? ['~', r[3]] : ps);
      if (r.length > 4) out.x[i] = r.slice(4); });
    if (!Object.keys(out.x).length) delete out.x;
    return out; }
  function unpackSolves(c){ let prev = 0;
    return c.t.map((t, i) => { prev += c.d[i]; const s = c.s[i];
      const r = [t, c.p[i], prev, Array.isArray(s) ? s[1] : unpackScr(s)];
      return c.x && c.x[i] ? r.concat(c.x[i]) : r; }); }
  function pack3(o){ const c = JSON.parse(JSON.stringify(o));
    for (const k of Object.keys(c)) { const d = c[k]; if (!d || typeof d !== 'object' || !Array.isArray(d.sessions)) continue;
      d.sessions.forEach(s => { const p = s && packSolves(s.solves); if (p) { delete s.solves; s.cols = p; } }); }
    return c; }
  function unpack3(c){
    for (const k of Object.keys(c)) { const d = c[k]; if (!d || typeof d !== 'object' || !Array.isArray(d.sessions)) continue;
      d.sessions.forEach(s => { if (s && s.cols) { s.solves = unpackSolves(s.cols); delete s.cols; } }); }
    return c; }
  // Lists of numbers (times, dates, splits) go into a binary stream as whole numbers (scaled and, where it
  // helps, stored as gaps), each in 1-3 bytes instead of 5-7 characters of text.
  const NUMK = '§';
  function toBin(o){ const bytes = [];
    const vput = n => { let z = n >= 0 ? n * 2 : -n * 2 - 1; while (z >= 128) { bytes.push((z % 128) | 128); z = Math.floor(z / 128); } bytes.push(z); };
    const walk = v => {
      if (Array.isArray(v)) {
        if (v.length >= 6 && v.every(x => typeof x === 'number' && isFinite(x))) {
          for (let e = 0; e <= 3; e++) { const sc = 10 ** e, ints = v.map(x => Math.round(x * sc));
            if (ints.every((n, i) => n / sc === v[i] && Math.abs(n) < 2 ** 50)) {
              const gaps = ints.map((n, i) => i ? n - ints[i - 1] : n), useGap = gaps.reduce((a, n) => a + Math.abs(n), 0) < ints.reduce((a, n) => a + Math.abs(n), 0);
              (useGap ? gaps : ints).forEach(vput); return { [NUMK]: [v.length, e, useGap ? 1 : 0] }; } } }
        return v.map(walk); }
      if (v && typeof v === 'object') { const r = {}; for (const k of Object.keys(v)) r[k] = walk(v[k]); return r; }
      return v; };
    const j = new TextEncoder().encode(JSON.stringify(walk(o)));
    const head = []; let L = j.length * 2; while (L >= 128) { head.push((L % 128) | 128); L = Math.floor(L / 128); } head.push(L);
    const out = new Uint8Array(head.length + j.length + bytes.length); out.set(head); out.set(j, head.length); out.set(bytes, head.length + j.length); return out; }
  function fromBin(u){ let i = 0;
    const vget = () => { let z = 0, m = 1, b; do { b = u[i++]; if (b === undefined || m > 2 ** 56) throw new Error('short'); z += (b & 127) * m; m *= 128; } while (b & 128); return z % 2 ? -(z + 1) / 2 : z / 2; };
    const L = vget(); const j = JSON.parse(new TextDecoder().decode(u.subarray(i, i + L))); i += L;
    const walk = v => {
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') { const h = v[NUMK];
        if (Array.isArray(h) && Object.keys(v).length === 1) { const [n, e, g] = h; if (!(Number.isInteger(n) && n >= 0 && n <= u.length - i && [0, 1, 2, 3].includes(e))) throw new Error('bad list');
          const sc = 10 ** e, out = []; let acc = 0;
          for (let k = 0; k < n; k++) { const x = vget(); acc = g ? acc + x : x; out.push(acc / sc); } return out; }
        const r = {}; for (const k of Object.keys(v)) if (k !== '__proto__') r[k] = walk(v[k]); return r; }
      return v; };
    return walk(j); }
  async function backupCode(){ const o = {v:1}; for (const [pz, a] of Object.entries(apps)) o['p' + pz] = a.exportData();
    try { return 'CUBELAB3:' + b64u(await squeeze(toBin(pack3(o)), new CompressionStream('deflate-raw'))); }
    catch (e) { return 'CUBELAB1:' + enc(o); } }   // a browser that can't compress still gets a working code
  // Short codes: the full code is kept online for 24 hours under 6 letters and digits (Firestore, REST API).
  // No 0, 1, I, L or O, so a code can't be misread.
  const FS = 'https://firestore.googleapis.com/v1/projects/cube-lab-e56a7/databases/(default)/documents/backups', FS_KEY = '';
  const SC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', SC_RE = new RegExp('^[' + SC + ']{6}$');
  const fsUrl = (path, q) => FS + path + '?' + [q, FS_KEY && 'key=' + FS_KEY].filter(Boolean).join('&');
  let bkErr = '';
  const shortOf = raw => { const t = String(raw || '').toUpperCase().replace(/[\s-]/g, ''); return SC_RE.test(t) ? t : null; };
  async function shortCode(){ bkErr = '';
    const full = await backupCode(), exp = new Date(Date.now() + 24 * 3600e3).toISOString();
    for (let tries = 0; tries < 4; tries++) {
      let id = ''; while (id.length < 6) for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 248 && id.length < 6) id += SC[b % SC.length];
      let res; try { res = await fetch(fsUrl('', 'documentId=' + id), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { d: { stringValue: full }, exp: { timestampValue: exp } } }) }); }
      catch (e) { bkErr = "Couldn't reach Cube Lab. Short codes need internet; the backup file and full code work offline."; return null; }
      if (res.ok) return { code: id.slice(0, 3) + '-' + id.slice(3), exp: new Date(exp) };
      if (res.status === 409) continue;   // that code is taken, pick another
      bkErr = res.status === 413 || res.status === 400 ? 'Your progress is too big for a short code. Use the backup file instead.'
        : "Short codes aren't working right now. Use the backup file or the full code instead.";
      return null; }
    bkErr = "Couldn't make a short code. Try again."; return null; }
  async function fetchShort(id){
    let res; try { res = await fetch(fsUrl('/' + id), { cache: 'no-store' }); }
    catch (e) { bkErr = "Couldn't reach Cube Lab. Entering a short code needs internet."; return null; }
    if (res.status === 404 || res.status === 403) { bkErr = 'No backup has that code. Codes last 24 hours, so it may have run out. Make a new one on the other device.'; return null; }
    if (!res.ok) { bkErr = "Short codes aren't working right now. Use the backup file or the full code instead."; return null; }
    try { return (await res.json()).fields.d.stringValue; } catch (e) { bkErr = "That backup couldn't be read. Make a new code on the other device."; return null; } }
  async function parseBackup(raw){ bkErr = '';
    const sid = shortOf(raw); if (sid) { const full = await fetchShort(sid); if (!full) return null; raw = full; }
    raw = String(raw || '').replace(/\s+/g, '').replace(/^(cubelab[123]|2x2lab1|3x3lab1):/i, m => m.toUpperCase()); const ok = d => !!d && typeof d === 'object' && !!d.status && typeof d.status === 'object';
    const both = o => { const out = {}; for (const pz of ['2', '3']) if (o && ok(o['p' + pz])) out[pz] = o['p' + pz];
      if (o && o.pm && typeof o.pm === 'object' && o.pm.events && typeof o.pm.events === 'object') out.m = o.pm;   // More (other events)
      return Object.keys(out).length ? out : null; };
    try {
      if (raw.startsWith('CUBELAB3:')) return both(unpack3(fromBin(await squeeze(unb64u(raw.slice(9)), new DecompressionStream('deflate-raw')))));
      if (raw.startsWith('CUBELAB2:')) return both(JSON.parse(new TextDecoder().decode(await squeeze(unb64u(raw.slice(9)), new DecompressionStream('deflate-raw')))));
      if (raw.startsWith('CUBELAB1:')) return both(dec(raw.slice(9)));
      if (raw.startsWith('2X2LAB1:')){ const d = dec(raw.slice(8)); return ok(d) ? {'2': d} : null; }
      if (raw.startsWith('3X3LAB1:')){ const d = dec(raw.slice(8)); return ok(d) ? {'3': d} : null; }
    } catch (e) {}
    return null; }
  // a "__proto__" key in a restored code would swap out the prototype of the data it's merged into, so it's dropped
  // what a backup holds, in names: the puzzles with any progress or solves in it
  function backupSays(parts){ const has = o => !!o && Object.keys(o).length > 0, l = []; for (const pz of ['2', '3']) if (parts[pz]) l.push(pz + 'x' + pz);
    const m = parts.m; if (m) for (const e of events()) if (((m.events || {})[e.id] || {sessions:[]}).sessions?.some(s => (s.solves || []).length) || ['status','times','cstat','notes','custom','own','prac'].some(f => has(m[f]) && Object.keys(m[f]).some(k => k.startsWith(e.id + '-')))) l.push(e.name);
    const n = l.length > 6 ? `${l.slice(0, 5).join(', ')} and ${l.length - 5} more puzzles` : l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length-1] : l[0] || 'no progress yet', whole = parts['2'] && parts['3'] && m;
    return {ask: whole ? `This backup has ${n}. Restoring it replaces everything on this device, for every puzzle. To keep both, tap Merge instead.` : `This replaces ${m ? `your progress on ${n}${l.length ? ', and any other puzzle except 2x2 and 3x3,' : ''}` : `your ${n} progress`} on this device.` + ' To keep both, tap Merge instead.', done:`Restored ${n}.`}; }
  const clean = o => JSON.parse(JSON.stringify(o), (k, v) => k === '__proto__' ? undefined : v);
  function restoreBackup(parts){ for (const [pz, d] of Object.entries(parts)) if (apps[pz]) apps[pz].importData(clean(d)); }
  // Merge adds a backup to what's here (js/shared/merge-saves.js). Gives back what came in, and undo(), which keeps anything done since. Nothing new: null
  function mergeBackup(parts){ const was = {}, now = {}, count = d => { const l = d.events ? Object.values(d.events).flatMap(e => e.sessions || []) : d.sessions || [], len = o => Object.values(o || {}).reduce((n, a) => n + a.length, 0);
      return {solves: l.reduce((n, s) => n + s.solves.length, 0), drills: len(d.times) + len(d.prac) + len(d.atk), learned: Object.entries(d.status || {}).sort().join()}; }, got = {solves: 0, drills: 0, learned: false};
    for (const [pz, d] of Object.entries(parts)) if (apps[pz]){ const a = apps[pz], mine = a.exportData(), theirs = a.clean(Object.assign({prefs: {}}, clean(d))), out = a.clean(MergeSaves.merge(pz, mine, theirs, {cap: SESS_CAP, own: a.ownMax}));
      if (MergeSaves.same(out, a.clean(JSON.parse(JSON.stringify(mine))))) continue; const x = count(mine), y = count(out); was[pz] = mine; now[pz] = out; got.solves += Math.max(0, y.solves - x.solves); got.drills += Math.max(0, y.drills - x.drills); got.learned = got.learned || x.learned !== y.learned; }
    if (!Object.keys(now).length) return null; setData(now); const after = {}; for (const pz of Object.keys(now)) after[pz] = apps[pz].exportData();
    return {...got, undo(){ const back = {}; for (const pz of Object.keys(was)) back[pz] = apps[pz].merge(after[pz], apps[pz].exportData(), was[pz]); setData(back); }}; }
  // when this device last saved a backup file (kept out of the backup itself, since it's about this device)
  const BK = 'cube-lab-backup-v1', bkGet = () => { try { const o = JSON.parse(localStorage.getItem(BK)); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const bkSet = o => { try { localStorage.setItem(BK, JSON.stringify(Object.assign(bkGet(), o))); } catch (e) {} };
  // the reminder on Learn: 30 days since the last backup file (or since the first practice), with practice since then
  function backupDue(){ const b = bkGet(), now = Date.now(), DAY = 864e5, at = d => { const [y, m, k] = d.split('-').map(Number); return new Date(y, m - 1, k).getTime(); };
    if (b.later > now) return ''; const days = [...allDays()].map(at).filter(isFinite); if (!days.length) return '';
    const from = b.at || Math.min(...days); if (now - from < 30 * DAY || !days.some(d => d > from)) return '';
    return b.at ? `Last backup file was ${Math.floor((now - b.at) / (7 * DAY))} weeks ago.` : 'Your progress is only on this device.'; }
  // Reset data (js/page/reset.js) reads a whole save, changes it and puts it back. Linked cases on the other puzzle don't follow along
  const dataOf = pz => apps[pz].exportData(), events = () => apps.m.events(), extras = () => apps.m.extras();
  function setData(parts){ StatusLink.hush(() => { for (const [pz, d] of Object.entries(parts)) apps[pz].importData(clean(d)); }); }
  // any saved data as a short text (the way backup codes do it), and back
  async function pack(o){ try { return 'Z' + b64u(await squeeze(toBin(pack3(o)), new CompressionStream('deflate-raw'))); } catch (e) { return 'J' + JSON.stringify(o); } }
  async function unpack(t){ return clean(t[0] === 'J' ? JSON.parse(t.slice(1)) : unpack3(fromBin(await squeeze(unb64u(t.slice(1)), new DecompressionStream('deflate-raw'))))); }
  function cstFile(){ const o = {}, meta = {}; let k = 0;
    for (const pz of ['2', '3', 'm']){ const a = apps[pz]; if (!a) continue; for (const x of a.cstSessions()){ k++; o['session' + k] = x.solves; meta[k] = {name: (pz === 'm' ? '' : pz + 'x' + pz + ' ') + x.name, opt: {scrType: x.type}, rank: k}; } }
    o.properties = {sessionN: k, sessionData: JSON.stringify(meta)}; return JSON.stringify(o); }
  // days in a row with any practice, on either puzzle (today can still be coming)
  // every day with any practice, on any puzzle, as YYYY-MM-DD
  const allDays = () => { const set = new Set(); for (const a of Object.values(apps)) try { for (const d of a.days()) set.add(d); } catch (e) {} return set; };
  function streak(){ const set = allDays();
    const key = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const d = new Date(), today = set.has(key(d)); if (!today) d.setDate(d.getDate() - 1); let n = 0; while (set.has(key(d))){ n++; d.setDate(d.getDate() - 1); } return {n, today}; }
  // a tap that stops a timer must not also press whatever reappears under the finger
  let eat = 0; const eatClick = () => { eat = Date.now() + 4000; };
  window.addEventListener('pointerup', () => { if (eat) eat = Math.min(eat, Date.now() + 150); }, true);
  window.addEventListener('pointercancel', () => { if (eat) eat = Math.min(eat, Date.now() + 150); }, true);
  window.addEventListener('click', e => { if (eat && Date.now() < eat){ e.stopPropagation(); e.preventDefault(); } }, true);
  // the step an example or solve is on, and why it's done that way
  const escN = t => String(t).replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  // the top of the 3D view for anything solved step by step: what it is, then its scramble in full (long ones fold to two lines)
  const solveHead = (title, group) => { const m = /^(?:(.+?): )?((?:\d?[RUFLDBMESrufldbxyz]w?['2]?(?:\s+|$))+)$/.exec(title); return !m ? {title, group, scr:''} : m[1] ? {title: m[1] === 'Scramble' ? 'Auto solve' : m[1], group, scr:m[2]} : {title:group, group:'Example', scr:m[2]}; };
  function showScr(el, scr){ el.hidden = !scr; if (!scr) return; const t = scr.replace(/\s+/g, ' ').trim(); el.innerHTML = `<span class="label">Scramble</span><code>${escN(t)}</code><button class="linkbtn" hidden>Show all</button>`; const c = el.querySelector('code'), b = el.querySelector('button');
    requestAnimationFrame(() => { b.hidden = c.scrollHeight <= c.clientHeight + 2; }); b.addEventListener('click', () => { b.textContent = el.classList.toggle('open') ? 'Show less' : 'Show all'; }); el.classList.remove('open'); }
  const stepNow = (steps, k, off) => { const s = steps && steps[k]; return !s || steps.length < 2 && !s.why || off ? '' : `<span class="stats vtop"><span>Step ${k+1} of ${steps.length}</span><span class="vclock"></span></span><b>${escN(s.label || s.k)}</b>${s.why ? `<span>${escN(s.why)}</span>` : ''}`; };
  // the small timer in a solve's step box: how long the turns so far took at the speed it's playing, out of the whole solve.
  // lens: each move's length in ms. While it plays, it counts through the move being turned, and waits there if the turn runs late
  const makeClock = box => { let key = '', t0 = 0, raf = 0; const f = ms => (ms/1000).toFixed(2) + 's';
    return (lens, at, on) => { cancelAnimationFrame(raf); const el = box.querySelector('.vclock'); if (!el){ key = ''; return; } const sum = l => l.reduce((a, b) => a + b, 0), done = sum(lens.slice(0, at)), all = sum(lens), put = ms => { el.textContent = ms >= all - 1 || !ms ? f(all) : `${f(ms)} / ${f(all)}`; }; if (!on || at >= lens.length){ key = ''; put(done); return; }
      const k = at + ' ' + all; if (k !== key){ key = k; t0 = performance.now(); } const tick = () => { if (!el.isConnected) return; const d = performance.now() - t0; el.textContent = `${f(done + Math.min(d, lens[at]))} / ${f(all)}`; if (d < lens[at]) raf = requestAnimationFrame(tick); }; tick(); }; };
  // My pace in the speed menu: your usual turns per second, once at least 3 cases have times. Without it, a saved My pace plays at Normal
  function paceMenu(sel, tps, saved){ const o = sel.querySelector('[value="mine"]'); if (tps && !o) sel.insertAdjacentHTML('beforeend', '<option value="mine">My pace</option>'); else if (!tps && o){ if (sel.value === 'mine') sel.value = '240'; o.remove(); }
    if (saved && [...sel.options].some(x => x.value === String(saved))) sel.value = String(saved); }
  // the length of a quarter turn that makes the whole thing take moves / tps. lens: each turn's length next to a quarter turn
  const paceMs = (moves, tps, lens) => { const all = lens.reduce((a, b) => a + b, 0); return tps && moves && all ? 1000*moves/tps/all : 240; };
  // My pace: steady turning with no pauses, each step at your speed on it. steps: [{t:moves, tps}]. Gives ms for every move
  const PROT = /^[xyz]/;
  const paceOf = (steps, half) => steps.flatMap(({t, tps}) => { const n = t.filter(x => !PROT.test(x)).length, w = t.map(half), all = w.reduce((a, b) => a + b, 0), total = 1000*(n + .7*(t.length - n))/tps; return w.map(x => x/all*total); });
  // Your own solve with splits next to Auto solve's, step by step, at the speed it's playing, so it always adds up to the timer.
  // PARTS: for each list of splits, what a solver step that starts split 1, 2, ... is called. A step that starts nothing belongs to the split before it
  const PARTS = {'V':[/^(?!V$)/], 'First layer':[/^(?!First layer)/], 'First side':[/^(?!First |Turn )/], 'Centers':[/edge pairing/i, /^(?!.*(centers|edge pairing))/i], 'First two centers':[/cross edges/i, /last four centers/i, /^(?!.*(centers|cross edges))/i, /^(OLL|PLL|X-cross|Double|Cross|Pair)/],
    'First two layers':[/^(Second layer|Last pairs)/, /^(?!Star|First|Second|Last pairs)/], 'Cubeshape':[/^Orient/, /^(?!Cubeshape|Orient)/], 'First center':[/^First two triples/, /^Last three triples/]};
  const KINDS = {rot:0, cross:0, f2l:1, free:1, oll:2, zbll:3, pll:3, auf:3};
  // steps: [{label, kind, n}], n moves each. Gives each step's split
  const partsOf = (names, steps) => { const re = PARTS[names[0]]; let at = 0; return steps.map(s => { if (!re) return KINDS[s.kind] ?? at; re.forEach((r, i) => { if (r.test(s.label)) at = Math.max(at, i + 1); }); return at; }); };
  function makeCompare(el){ let sol = null, steps = [], parts = [], was = '';
    return {set(solve, list){ sol = solve && list && solve.mine.length === solve.names.length ? solve : null; steps = list || []; parts = sol ? partsOf(sol.names, steps) : []; was = ''; el.hidden = !sol; if (!sol) el.innerHTML = ''; },
      // lens: each move's length in ms, the same as the timer's
      draw(lens){ if (!sol) return; const key = lens.join(); if (key === was) return; was = key; const {names, mine} = sol, its = names.map(() => 0); let k = 0; steps.forEach((s, j) => { for (let i=0;i<s.n;i++) its[parts[j]] += lens[k++]/1000; });
        const f = x => x.toFixed(2), gaps = mine.map((v, i) => v - its[i]), big = gaps.indexOf(Math.max(...gaps)), sum = l => l.reduce((a, b) => a + b, 0), sg = x => (x < 0 ? '−' : '+') + f(Math.abs(x)), first = steps.map(s => s.label).find(l => /^(Double )?X-cross/.test(l)) || '';
        el.innerHTML = `<span class="label">Your solve next to this one</span><table><thead><tr><th>Step</th><th>You</th><th>This solve</th><th>Gap</th></tr></thead><tbody>${names.map((n, i) => `<tr class="${i === big && gaps[i] > .3 ? 'most' : ''}"><td>${escN(n)}</td><td>${mine[i] ? f(mine[i]) : '–'}</td><td>${its[i] ? f(its[i]) : '–'}</td><td class="gap">${sg(gaps[i])}</td></tr>`).join('')}<tr class="sum"><td>Total</td><td>${f(sum(mine))}</td><td>${f(sum(its))}</td><td class="gap">${sg(sum(gaps))}</td></tr></tbody></table><p class="stats">${gaps[big] > .3 ? `Most of the difference is in ${escN(names[big])}. ` : ''}This solve is turning only, at the speed you pick. Your times include looking.${names[1] !== 'F2L' || !first ? '' : /^Double/.test(first) ? ' Its cross already includes two pairs.' : ' Its cross already includes one pair.'}</p>`; }}; }
  // a tap that came before the scramble was ready goes through once it is, if you're still on the page
  const whenReady = (ready, btn, go) => { if (ready()) return go(); const end = Date.now() + 10000, t = setInterval(() => { const ok = ready(); if (!ok && Date.now() < end && btn.offsetParent) return; clearInterval(t); if (ok && btn.offsetParent) go(); }, 60); };
  // turning the cube to hold it isn't a step of its own: it joins the step after it
  const foldTurns = (steps, label, moves, join) => { const out = []; let pre = ''; steps.forEach((s, i) => { const m = moves(s).trim(); if (i < steps.length - 1 && m && /^(Hold|Turn) .*bottom/.test(label(s)) && m.split(/\s+/).every(t => PROT.test(t))){ pre = (pre + ' ' + m).trim(); return; } out.push(pre ? join(s, (pre + ' ' + m).trim()) : s); pre = ''; }); return out; };
  // the step card is as tall as its tallest step, so the buttons under it stay put while a solve plays
  function cardRoom(card, list){ card.style.minHeight = ''; if (list.length < 2) return; const c = card.cloneNode(true), n = c.querySelector('.vnow'), t = c.querySelector('.toks'); c.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); n.hidden = false; Object.assign(c.style, {position:'absolute', visibility:'hidden', left:0, top:0, width:card.offsetWidth + 'px'}); card.parentNode.appendChild(c); let h = 0;
    list.forEach((s, k) => { n.innerHTML = stepNow(list, k, 0); t.innerHTML = s.toks.map(x => `<span>${escN(x)}</span>`).join(''); h = Math.max(h, c.offsetHeight); }); c.remove(); if (h) card.style.minHeight = h + 'px'; }
  return { foldTurns, cardRoom, paceMenu, paceMs, paceOf, makeCompare, partsOf, whenReady, makeClock, stepNow, solveHead, showScr, go, where, names, blindOn: () => !!(apps.m && apps.m.blindOn()), relayNow: () => apps.m.relay(), animOn, leave, sheetOut, fade, backupDue, bkSet,  scope, register, src, loadThree, skel3D, skelCube, ready, syncShared, tabs, navigate, focusMode, flip, applyAnim, backupCode, parseBackup, restoreBackup, mergeBackup, backupSays, dataOf, setData, pack, unpack, events, extras, SHARED, applyTheme: () => apps[cur].applyTheme(), shortCode, backupError: () => bkErr, cstFile, cstIn: pz => apps[pz].cstIn, streak, eatClick, get current(){ return cur; } };
})();

