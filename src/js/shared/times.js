function fmtTime(ms){ if (ms===null || ms===undefined) return '–'; if (!isFinite(ms)) return 'DNF'; const c = Math.round(+(ms/10).toFixed(6)), m = Math.floor(c/6000), s = ((c - m*6000)/100).toFixed(2); return m ? m + ':' + s.padStart(5,'0') : s; }
// a typed time: 1234 is 12.34, 10523 is 1:05.23, a + at the end is a +2, and DNF works too (Solve and More)
function parseTyped(raw){ let t = raw.trim().toLowerCase().replace(/\s+/g,''); if (!t) return null;
  if (/^dnf/.test(t)){ const r = t.slice(3).replace(/[()]/g,''); const v = r ? parseTyped(r) : null; return {ms: v ? v.ms : 0, pen:2}; }
  let pen = 0; if (t.endsWith('+')){ pen = 1; t = t.replace(/\+2?$|\+$/,''); } if (t.endsWith('+2')){ pen = 1; t = t.slice(0,-2); }
  let ms;
  if (/^\d+$/.test(t)){ const d = t.padStart(3,'0'), cs = +d.slice(-2), sec = +d.slice(-4,-2) || 0, min = +d.slice(0,-4) || 0; if (sec >= 60 && min) return null; ms = ((min*60 + sec)*100 + cs)*10; }
  else { const m = t.match(/^(?:(\d+):)?(\d+(?:\.\d{1,3})?|\.\d{1,3})$/); if (!m) return null; const sec = parseFloat(m[2]); if (m[1] && sec >= 60) return null; ms = Math.round(((+m[1]||0)*60 + sec)*1000); }
  if (!(ms > 0) || ms > 3600000) return null; return {ms, pen}; }
// How to record times (Settings): one choice shared by every puzzle. Where a choice can't be used, that spot uses the timer.
const entryOpts = (splits, cube) => [['timer','Timer'], ...(splits ? [['split','Splits']] : []), ['type','Type'], ...(cube ? [['cube','Smart cube']] : [])];
const entryOn = (opts, v) => opts.some(([k])=>k===v) ? v : 'timer';
const entrySeg = (opts, v) => opts.map(([k,l])=>`<button aria-pressed="${entryOn(opts, v)===k}" data-en="${k}">${l}</button>`).join('');
const ENTRY_NOTE = {timer:`Hold, then let go to start. ${STOP_SAY}.`,
  split:'Tap as each step of a solve ends, to see where your time goes. The Case timer and drills use the plain timer.',
  type:'Type times from your own timer, on Solve, the Case timer and drills.',
  cube:'A Bluetooth smart cube starts and stops Solve and times Case timer algs. Drills use the timer.'};
// a typed time in the Case timer or a drill: counts like a timed one, with any +2 or DNF put on after
function caseTyped(o){ const i = o.input, m = o.msg, v = parseTyped(i.value);
  if (!o.ready()){ m.textContent = 'Wait for the case, then add your time.'; return; }
  if (!v){ m.textContent = "That isn't a time. Try 123 for 1.23, 1234 for 12.34, 1.23+ for a +2, or DNF."; return; }
  if (v.pen===2 && !o.pens()){ m.textContent = "Drills don't keep DNFs. Tap New scramble to skip this one."; return; }
  if (v.pen===2 && !v.ms){ m.textContent = 'Type the time with it, like DNF 1.85, so it still counts if you change it to OK.'; return; }
  i.value = ''; o.add(v.pen===1 && !o.pens() ? v.ms + 2000 : v.ms, o.pens() ? ['', '+2', 'DNF'][v.pen] : '');
  m.textContent = 'Added. Digits only: 123 is 1.23, 1234 is 12.34. Add + for a +2, or type DNF.'; i.focus(); }
// Recent solves under the Case timer, the same on every puzzle: v is the times in seconds, newest first
const recentSum = v => { const l = v.slice(0, 12); return l.length ? `Average ${(l.reduce((a,b)=>a+b,0)/l.length).toFixed(2)} · best ${Math.min(...v).toFixed(2)}` : ''; };
const recentRow = (n, time, what, del, more = '') => `<div><span><span class="num">${n}.</span><span class="mono">${time}</span></span><span class="row" style="gap:10px"><span class="stats">${what}</span>${more}<button class="x sm" ${del} aria-label="Delete solve ${n}">×</button></span></div>`;
// The best average of n (or mo3) in a list of solves, WCA style: solves is [[ms, penalty], ...]. dnfs: they count as the worst time
// (competition) or are left out (practice). Kept for each list and only worked out again when it changes. When solves were only added,
// the windows already checked still stand; a deleted solve or a changed penalty starts the count over.
const bestAvg = (() => { const memo = new WeakMap(), val = x => x[1]===2 ? Infinity : x[0] + (x[1]===1 ? 2000 : 0), need = n => n==='mo3' ? 3 : n;
  const mean = l => l.reduce((a,b)=>a+b,0)/l.length;
  // the window is kept sorted and slid one solve at a time, instead of sorting it again for every solve
  function slide(src, n, from, b){ const t = Math.ceil(n*0.05), w = src.slice(from-n+1, from+1).map(val).sort((x,y)=>x-y);
    const at = v => { let lo = 0, hi = w.length; while (lo < hi){ const m = (lo+hi)>>1; if (w[m] < v) lo = m+1; else hi = m; } return lo; };
    for (let i=from; i<src.length; i++){
      if (i > from){ const out = val(src[i-n]), j = at(out); w.splice(j, 1); const v = val(src[i]); w.splice(at(v), 0, v); }
      if (!isFinite(w[n-t-1])) continue; const a = mean(w.slice(t, n-t)); if (b===null || a<b) b = a; }
    return b; }
  return (so, n, dnfs) => { let mm = memo.get(so); if (!mm) memo.set(so, mm = {});
    const key = (dnfs ? 'c' : 'p') + n, k = need(n), src = dnfs ? so : so.filter(x=>x[1]!==2), L = src.length; let e = mm[key], h = 0, hAt = 0;
    for (let i=0; i<L; i++){ if (e && i===e.len) hAt = h; const x = src[i]; h = (h*31 + x[0] + x[1]*7919) % 1000000007; } if (e && e.len===L) hAt = h;
    if (e && e.len <= L && hAt===e.sig){ if (e.len===L) return e.best; } else e = {len:0, best:null};
    let b = e.best; const from = Math.max(k-1, e.len);
    if (n==='mo3'){ for (let i=from; i<L; i++){ const a = mean(src.slice(i-2, i+1).map(val)); if (isFinite(a) && (b===null || a<b)) b = a; } } else if (from < L) b = slide(src, n, from, b);
    mm[key] = {len:L, sig:h, best:b}; return b; }; })();
// TPS bar color: red at 2 or slower, yellow at 6, green from 11 up, blended in between (follows light/dark theme)
const tpsColor = t => { const mix = (a, b, f) => `color-mix(in oklab, var(${b}) ${Math.round(f*100)}%, var(${a}))`;
  return t <= 2 ? 'var(--bad)' : t < 6 ? mix('--bad', '--accent', (t-2)/4) : t < 11 ? mix('--accent', '--good', (t-6)/5) : 'var(--good)'; };
// turns per second after an Alg only solve, and a bar that fills up at top (a pro's speed, or your own best)
const tpsBar = (tps, moves, what, top, col) => `<div class="tpsrow"><span><b style="color:var(--ink);font-size:15px">${tps.toFixed(1)} TPS</b> · ${moves} moves</span><span>${what}</span></div><div class="tpsbar" aria-hidden="true"><i style="width:${Math.min(100,tps/top*100).toFixed(0)}%;background:${col}"></i></div>`;
// how much longer than your usual a case may take: an alg longer than the group's average gets more time. About a quarter of a solve is seeing the
// case and starting, which is the same for every alg, so only the rest grows with the moves. Shorter algs are held to the plain usual
const lenTime = (mv, usual, both) => mv && usual ? Math.max(both ? 0 : 1, .25 + .75*mv/usual) : 1;   // both: a short alg gets less time too, for the Expected box
const exTile = (t, avg) => `<div class="cstat"><span>Expected</span><b class="${avg && avg <= t ? 'good' : ''}">${t.toFixed(2)}s</b></div>`, exNote = say => `<p class="stats exnote">Expected is ${say}, from your own times.</p>`;
