// ---- scrambles ----
let scr = null, genId = 0;
function scramble2(){ const o = []; let l = ''; while (o.length < 11){ const f = 'RUF'[Math.floor(Math.random()*3)]; if (f===l) continue; l = f; o.push(f + ['', "'", '2'][Math.floor(Math.random()*3)]); } return o.join(' '); }
function makeScramble(ev){ if (ev in RELAY) return relList().map(p => `${PART[p]}) ${makeScramble(p)}`).join('\n'); if (ev==='222') return scramble2(); if (ev==='sq1') return E.sq1Scramble(); if (ev==='clock') return E.clockScramble(); return model(ev).scramble(); }
function newScramble(){ const my = ++genId; scr = null; $('#mScr').innerHTML = '<span class="loading sk" role="status">Building a scramble…</span>'; $('#mPrev').innerHTML = ''; $('#mAgain').hidden = true;
  if (rel() && relList().length < 2){ $('#mScr').className = 'scramble mscr'; $('#mScr').innerHTML = '<span class="loading">Add two or more puzzles above.</span>'; $('#mRelPrev').hidden = true; if (state==='idle') setS('idle'); return; }
  // building a puzzle's model takes a moment the first time, so it happens just after the page updates
  setTimeout(() => { if (my !== genId) return; try { showScramble(makeScramble(D.ev)); } catch(e){ $('#mScr').innerHTML = '<span class="loading">Couldn\'t build a scramble. Tap New scramble.</span>'; } }, 30); }
// each move stays whole when a line wraps (so R-- or (3,-2) never splits at the minus sign)
// a Square-1 slash stays with its turn. A scramble that comes in lines (Megaminx) is sized so each line fits on one
const scrCls = s => s.includes('\n') ? ' lines' : s.length > 160 ? ' xlong' : s.length > 70 ? ' long' : '';
const scrHTML = s => s.split('\n').map(l => '<span class="ml">' + l.trim().replace(/\) \/(?= |$)/g, ')\u00a0/').split(/[ \t]+/).map(t => `<span class="mv">${esc(t.replace('\u00a0', ' '))}</span>`).join(' ') + '</span>').join('<br>');
function showScramble(s){ scr = s; const el = $('#mScr'), ps = rel() ? relParts(s) : []; relAt = 0;
  if (ps.length){ el.className = 'scramble mscr mrel'; el.innerHTML = ps.map(p => `<label class="rrow"><input type="checkbox" aria-label="${p.name} is scrambled"><b>${p.name}</b><span class="rs${scrCls(p.scr) === ' lines' ? ' lines' : ''}">${scrHTML(p.scr)}</span></label>`).join(''); renderPrev(true); if (state==='idle') setS('idle'); return; }
  el.innerHTML = scrHTML(s); el.className = 'scramble mscr' + scrCls(s);
  renderPrev(true); if (state==='idle') setS('idle'); }
let relAt = 0;   // which puzzle of a relay the picture shows
// the scrambled puzzle: a flat net or a 3D model you can drag
let prevView = D.prefs.prevView==='3d' ? '3d' : 'net';
function stateOf(ev, s){ if (ev==='sq1') return E.sq1Apply(s); if (ev==='clock') return E.clockApply(s); return E.applyTwisty(model(ev), s.replace(/\n/g, ' ')); }
function renderPrevSeg(){ $('#mPrevView').innerHTML = [['net','Net'],['3d','3D']].map(([v,l])=>`<button aria-pressed="${prevView===v}" data-pv="${v}">${l}</button>`).join(''); }
function renderPrev(){ const box = $('#mPrev'); const ps = rel() ? relParts(scr) : [], ev = ps.length ? ps[relAt].id : D.ev, sc = ps.length ? ps[relAt].scr : scr, nm = ps.length ? PART[ev] : EV[ev].name; renderPrevSeg(); $('#mHold').textContent = HOLD[ev] || '';
  $('#mRelPrev').hidden = !ps.length; $('#mRelPrev').innerHTML = ps.map((p, i) => `<button class="chip" aria-pressed="${i===relAt}" data-rp="${i}">${p.name}</button>`).join('');
  $('#mPrevWrap').querySelector('summary').textContent = `Show the scrambled ${/^\d/.test(D.ev) ? 'cube' : 'puzzle'}`;
  if (!scr || !$('#mPrevWrap').open){ box.innerHTML = ''; return; }
  let st; try { st = stateOf(ev, sc); } catch(e){ box.innerHTML = '<p class="rec">Couldn\'t draw this scramble.</p>'; return; }
  if (prevView==='net'){ box.innerHTML = ev==='sq1' ? Dr.sq1Net(st) : ev==='clock' ? Dr.clockNet(st) : Dr.twistyNet(model(ev), st, 'Scrambled ' + nm); return; }
  box.innerHTML = '<div class="mprev"><div class="m3dwrap"></div><p class="stats" style="text-align:center">Drag to turn it.' + (HOLD[ev] ? ' ' + HOLD[ev] : '') + '</p></div>'; $('#mHold').textContent = '';
  const polys = ev==='sq1' ? Dr.sq1Polys(st) : ev==='clock' ? Dr.clockPolys(st) : Dr.twisty3D(model(ev), st);
  const start = ev==='clock' ? {theta:.35, phi:.25} : ev==='pyram' ? {theta:.5, phi:.25} : null;
  Dr.mount3D(box.querySelector('.m3dwrap'), polys, start); }
$('#mRelPrev').addEventListener('click', e=>{ const b = e.target.closest('[data-rp]'); if (!b) return; relAt = +b.dataset.rp; renderPrev(); });
$('#mPrevView').addEventListener('click', e=>{ const b = e.target.closest('[data-pv]'); if (!b) return; prevView = b.dataset.pv; D.prefs.prevView = prevView; save(); renderPrev(); });
$('#mPrevWrap').addEventListener('toggle', ()=>renderPrev());

