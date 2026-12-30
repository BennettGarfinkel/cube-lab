// ---- first side practice: random scrambles, timed, then the shortest first face or layer ----
// states here are as drawn (white on top, green in front)
const fsCn = () => !!D.prefs.cn;   // cnOn is defined later in this script
const FS_W = {U:'D',D:'U',R:'L',L:'R',F:'F',B:'B'}, FS_ORDER = ['D','U','F','B','L','R'], FS_HOLDS = ['', 'x2', "x'", 'x', 'z', "z'"];
const FS = (() => {
  // the 4 stickers of one color, tracked through every turn; distance tables are built once, the first time they're needed
  const MV = ['R','R2',"R'",'U','U2',"U'",'F','F2',"F'",'L','L2',"L'",'D','D2',"D'",'B','B2',"B'"], tables = {};
  let fwd = null, DPOS = null, SD = null;
  function init(){ if (fwd) return; const id = Array.from({length:24}, (_, i) => i);
    fwd = MV.map(m => { const r = Cube.apply(id, m), f = new Int8Array(24); r.forEach((src, pos) => { f[src] = pos; }); return f; });
    DPOS = Cube.ST.map((x, i) => x.f==='D' ? i : -1).filter(i => i >= 0); SD = Cube.solved().map(c => FS_W[c]); }
  const enc = a => ((a[0]*24 + a[1])*24 + a[2])*24 + a[3];
  const step = (m, a, sorted) => { const f = fwd[m], b = [f[a[0]], f[a[1]], f[a[2]], f[a[3]]]; return sorted ? b.sort((x, y) => x - y) : b; };
  function bfs(goals, sorted){ const T = new Uint8Array(331776).fill(255); let fr = [];
    for (const g of goals){ const e = enc(g); if (T[e]===255){ T[e] = 0; fr.push(g); } }
    for (let d = 1; fr.length; d++){ const nx = []; for (const a of fr) for (let m = 0; m < 18; m++){ const b = step(m, a, sorted), e = enc(b); if (T[e]===255){ T[e] = d; nx.push(b); } } fr = nx; }
    return T; }
  // face: where the color's stickers are; layer: where each of its corners sits, so the sides have to match too
  const faceProj = (s, c) => s.map((x, i) => x===c ? i : -1).filter(i => i >= 0);
  const ids = c => Cube.SLOTS.map(sl => sl.map(i => SD[i])).filter(cs => cs.includes(c)).map(cs => cs.filter(x => x!==c).sort().join('')).sort();
  function layerProj(s, c){ const at = {}; for (const sl of Cube.SLOTS){ const cs = sl.map(i => s[i]), k = cs.indexOf(c); if (k < 0) continue; at[cs.filter(x => x!==c).sort().join('')] = sl[k]; } return ids(c).map(k => at[k]); }
  function table(goal, c){ init(); if (goal==='face') return tables.face || (tables.face = bfs([DPOS.slice().sort((x, y) => x - y)], true));
    if (!tables[c]){ const gs = []; for (const a of FS_HOLDS) for (const b of ['', 'y', 'y2', "y'"]){ const q = (a + ' ' + b).trim(), t = q ? Cube.apply(SD, q) : SD; if (DPOS.every(i => t[i]===c)) gs.push(layerProj(t, c)); } tables[c] = bfs(gs, false); }
    return tables[c]; }
  function best(st, goal, cn){ const sorted = goal==='face'; let b = null;
    for (const c of (cn ? FS_ORDER : ['D'])){ const T = table(goal, c);
      for (const h of FS_HOLDS){ const s = h ? Cube.apply(st, h) : st, p = sorted ? faceProj(s, c) : layerProj(s, c), d = T[enc(p)]; if (d!==255 && (!b || d < b.n)) b = {c, h, n:d, p, T}; } }
    if (!b) return null;
    let p = b.p, last = -1; const out = [];
    for (let d = b.n; d > 0; d--) for (let m = 0; m < 18; m++){ if ((m/3|0)===last) continue; const q = step(m, p, sorted); if (b.T[enc(q)]===d-1){ out.push(MV[m]); last = m/3|0; p = q; break; } }
    return {col:b.c, rot:b.h, sol:out.join(' '), n:b.n}; }
  return { best };
})();
let fsGen = 0, fsCur = null, fsQ = null;
const fsWord = () => fsGoal==='face' ? 'face' : 'layer';
const fsKey = () => 'fs-' + (fsCn() ? 'cn-' : '') + fsGoal;
function fsRandom(){ let st; do { const cp = [0,1,2,3,4,5,6]; for (let i=6; i>0; i--){ const j = rnd(i+1); [cp[i], cp[j]] = [cp[j], cp[i]]; } cp.push(7);
    const co = [0,0,0,0,0,0].map(()=>rnd(3)); co.push((3 - co.reduce((a,b)=>a+b,0)%3)%3); co.push(0); st = Cube.fromCubies(cp, co); } while (Cube.prun[Cube.coordOf(st)] < 4); return st; }
const fsMake = (goal, cn) => new Promise(res => whenReady(() => setTimeout(() => { let scr, st, best; for (let t=0; t<20; t++){ scr = wcaScramble(fsRandom()); st = Cube.apply(S0, scr).map(c=>FS_W[c]); best = FS.best(st, goal, cn); if (best && best.n >= 2) break; } res({scr, st, goal, best, key:'fs-' + (cn ? 'cn-' : '') + goal}); }, 20)));  // skip the rare scramble that's already done
const fsFetch = () => (fsQ = {key: fsKey(), p: fsMake(fsGoal, fsCn())});
function fsSetup(){ const my = ++fsGen; tCase = null; $('#tScr').closest('.scrbox').classList.remove('keep');
  $('#tScrLabel').textContent = 'Scramble'; $('#tNext').textContent = 'New scramble';
  const th = $('#tHold'); th.hidden = false; th.textContent = fsCn() ? `White on top, green in front. Build a ${fsWord()} on any color, then time it.` : `White on top, green in front. Build the white ${fsWord()}, then time it.`;
  $('#tScr').innerHTML = '<span class="loading sk" role="status">Building a scramble…</span>'; if (tState==='idle') $('#tHint').textContent = HINTS.idle;
  const q = fsQ && fsQ.key===fsKey() ? fsQ : fsFetch(); fsQ = null;
  q.p.then(r => { if (my!==fsGen || tPrac==='algs') return; fsCur = r; tCase = {id:'fs'}; $('#tScr').textContent = r.scr; if (tState==='idle') setTState('idle'); fsFetch(); }); }
const fmtF = v => fmtTime(v*1000);
function fsStats(key){ const a = (D.prac[key]||[]).map(x=>x[0]); if (!a.length) return null;
  const ao = k => { if (a.length < k) return null; const w = a.slice(-k).sort((x,y)=>x-y).slice(1, k-1); return w.reduce((p,q)=>p+q,0)/w.length; };
  return [`best ${fmtF(Math.min(...a))}`, ao(5)!==null ? `ao5 ${fmtF(ao(5))}` : '', ao(12)!==null ? `ao12 ${fmtF(ao(12))}` : '', `${a.length} timed`].filter(Boolean).join(' · '); }
function fsStop(ms){ const r = fsCur; if (!r) return; const key = fsKey(), a = D.prac[key] || (D.prac[key] = []), t = +(ms/1000).toFixed(2), ts = Math.round(Date.now()/1000), prior = a.map(x=>x[0]);
  const b = r.best || {col:'D', rot:'', sol:'', n:0};
  a.push([t, ts, r.scr, b.sol || '', b.col, b.rot || '']); if (a.length > 200) a.shift(); touchDay(); save(); PC.render(); fsLast = {key, goal:r.goal, cn:fsCn(), scr:r.scr, st:r.st, col:b.col, rot:b.rot, sol:b.sol, n:b.n, t, ts, rated:false, pb: prior.length>0 && t < Math.min(...prior)}; if (fsLast.pb) setTimeout(()=>celebrate($('#tTime')||$('#tResult')), 60);
  fsCur = null; renderFsRes(); newScramble(); }
function fsNote(withStats){ const m = D.crs[fsKey()];
  $('#pracNote').textContent = [fsCn() ? `Shortest ${fsWord()} on any color` : `Shortest white ${fsWord()}`, withStats===false ? '' : fsStats(fsKey()) || '', m && m.n ? `shortest found ${m.c} of ${m.n} times` : ''].filter(Boolean).join(' · '); }
function renderFsRes(){ const box = $('#tResult'), r = fsLast;
  if (!r || r.key!==fsKey()){ box.hidden = true; fsNote(); return; }
  fsNote(false); box.hidden = false; const w = r.goal==='face' ? 'face' : 'layer', col = CNAME[r.col], n = r.n;
  box.innerHTML = `<div class="rhead"><h3>First ${w}</h3>${r.pb ? '<span class="tag pb">New best</span>' : ''}</div>
    <div class="rtime"><span class="rbig">${fmtF(r.t)}</span><span class="stats">${fsStats(r.key)}</span></div>
    <p class="stats rscr">Scramble you solved: <span class="mono">${esc(r.scr)}</span></p>
    <span class="label">Shortest ${w} · ${n} move${n===1?'':'s'} · ${col}</span><div class="alg">${esc(r.sol || 'Already done')}</div>
    <p class="rec">${r.rot ? `From the scramble hold, turn the cube ${r.rot} first. The ${col} ${w} ends up on the bottom.` : `No turn first: the ${col} ${w} ends up on the bottom.`}</p>
    ${r.rated ? '' : `<div class="ractions" style="flex-wrap:wrap"><span class="stats">Did you find ${n===8 || n===11 || n===18 ? 'an' : 'a'} ${n}-move ${w}?</span><span class="row"><button class="btn good sm" data-pr="1">Yes</button><button class="btn alt sm" data-pr="0">Longer</button></span></div>`}
    <div class="ractions"><button class="linkbtn" data-pv3="1">Watch it in 3D</button><button class="linkbtn ghost" data-pdel="1">Delete</button></div>`; }
$('#tResult').addEventListener('click', e=>{ const r = fsLast; if (tPrac==='algs' || !r) return;
  const h = e.target.closest('[data-pr]'); if (h && !r.rated){ r.rated = true; const m = D.crs[r.key] || (D.crs[r.key] = {n:0, c:0}); m.n++; if (h.dataset.pr==='1') m.c++; save(); renderFsRes(); return; }
  if (e.target.closest('[data-pv3]')){ fsView(r); return; }
  if (e.target.closest('[data-pdel]')){ const a = D.prac[r.key]; let gone = [r.t, r.ts]; if (a){ const i = a.findIndex(x=>x[1]===r.ts && x[0]===r.t); if (i>=0) gone = a.splice(i,1)[0]; if (!a.length) delete D.prac[r.key]; } fsLast = null; save(); renderFsRes(); PC.render();
    Toast.show(`Deleted ${fmtF(r.t)}`, ()=>{ const b = D.prac[r.key] || (D.prac[r.key] = []); b.push(gone); b.sort((x,y)=>x[1]-y[1]); fsLast = r; save(); renderFsRes(); PC.render(); }); } });
// the 3D view, shared by the result card and the drill catalog
function fsView(r){ const w = r.goal==='face' ? 'face' : 'layer', st = mv => ({n: mv ? Cube.parse(mv).length : 0, cnt: mv ? moveCount(mv) : 0}), n = r.sol ? Cube.parse(r.sol).length : 0;
  Viewer.openSolve(`First ${w}: ` + r.scr, `Shortest · ${n} move${n===1?'':'s'}`, r.st, [...(r.rot ? [{label:'Turn the cube', moves:r.rot, ...st(r.rot)}] : []), ...(r.sol ? [{label:`First ${w} (${CNAME[r.col]})`, moves:r.sol, ...st(r.sol)}] : [])]); }
const fsRec = (rec, key) => ({scr:rec[2], st:Cube.apply(S0, rec[2]).map(c=>FS_W[c]), sol:rec[3] || '', col:rec[4] || 'D', rot:rec[5] || '', goal:/layer$/.test(key) ? 'layer' : 'face'});
const PC = makePracCat({$, D, save, esc, fmt:fmtF, key:()=>fsKey(), toast:t=>Toast.show(t), undo:(t, fn)=>Toast.show(t, fn),
  name:k=>{ const m = /^fs-(cn-)?(face|layer)$/.exec(k); return m ? `First ${m[2]}${m[1]?' any color':''}` : null; },
  solLine:(r, key)=>{ const w = /layer$/.test(key) ? 'layer' : 'face', n = r[3] ? Cube.parse(r[3]).length : 0;
    return `<span class="label">Shortest ${w} · ${n} move${n===1?'':'s'} · ${CNAME[r[4]] || 'white'}</span><div class="alg">${esc(r[3] || 'Already done')}</div>${r[5] ? `<p class="rec">Turn the cube ${r[5]} first.</p>` : ''}`; },
  canView:()=>true, viewLabel:()=>'Watch it in 3D', view:(rec, key)=>fsView(fsRec(rec, key)),
  again:rec=>{ ++fsGen; const r = fsRec(rec, fsKey()); fsCur = {scr:r.scr, st:r.st, goal:fsGoal, best:{col:r.col, rot:r.rot, sol:r.sol, n:r.sol ? Cube.parse(r.sol).length : 0}, key:fsKey()}; tCase = {id:'fs'}; $('#tScr').textContent = r.scr; if (tState==='idle') setTState('idle'); },
  changed:gone=>{ if (gone && fsLast && fsLast.ts===gone[1] && fsLast.t===gone[0]){ fsLast = null; renderFsRes(); } else fsNote(); } });
function renderPrac(){ $('#tPrac').innerHTML = [['algs','Algs'],['first','First side']].map(([v,l])=>`<button aria-pressed="${tPrac===v}" data-tp="${v}">${l}</button>`).join('');
  const on = tPrac!=='algs'; $('#tKind').hidden = on; $('#tSettings').hidden = on; $('#tGroups').hidden = on; $('#tRecent').hidden = on; $('#csPanel').hidden = on; $('#tFocusRow').hidden = on || !tFocus; $('#pracOpts').hidden = !on;
  $('#pracCat').hidden = !on; if (on){ PC.reset(); PC.render(); }
  $('#fsGoal').innerHTML = [['face','Face'],['layer','Layer']].map(([v,l])=>`<button aria-pressed="${fsGoal===v}" data-fg="${v}">${l}</button>`).join('');
  if (on) fsNote(); }
function setPrac(v){ tPrac = v; D.prefs.tPrac = v; save(); fsLast = null; tCase = null; renderPrac(); renderTRes(); newScramble(); }
$('#tPrac').addEventListener('click', e=>{ const b = e.target.closest('[data-tp]'); if (!b || b.dataset.tp===tPrac || (tState!=='idle' && tState!=='stopped')) return; setPrac(b.dataset.tp); });
// first face/layer practice: the same "Show the scrambled cube" row as Solve (starts closed, stays open between scrambles, Net or 3D remembered with Solve's)
function drillSt(){ if (tPrac!=='algs' || tKind==='atk' || !tCase || $('#tScr').querySelector('.loading')) return null; try { return {st:Cube.apply(S0, $('#tScr').textContent.trim()), alg:true}; } catch(e){ return null; } }
function tPrevRender(fresh){ const w = $('#tPrevWrap'), box = $('#tPrev'), r = tPrac!=='algs' && tCase && tCase.id==='fs' && fsCur && fsCur.scr===$('#tScr').textContent ? fsCur : drillSt();
  w.hidden = !r; const v = D.prefs.sPrevView==='3d' ? '3d' : 'net';
  $('#tPrevView').innerHTML = [['net','Net'],['3d','3D']].map(([k,l])=>`<button aria-pressed="${v===k}" data-pv="${k}">${l}</button>`).join('');
  if (!r || !w.open){ box.innerHTML = ''; return; }
  if (v==='net'){ box.innerHTML = netSVG(r.st); return; }
  box.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:100%"><div class="stage3d" id="t3d" style="max-width:260px"></div><p class="stats" style="text-align:center">Drag to turn it.' + (r.alg ? '' : ' White on top, green in front.') + '</p></div>';
  OL3D.mount($('#t3d'), r.st, fresh!==false); }
new MutationObserver(()=>tPrevRender(true)).observe($('#tScr'), {childList:true, characterData:true, subtree:true});
$('#tPrevWrap').addEventListener('toggle', ()=>tPrevRender(true));
$('#tPrevView').addEventListener('click', e=>{ const b = e.target.closest('[data-pv]'); if (!b) return; D.prefs.sPrevView = b.dataset.pv; save(); tPrevRender(true); });
$('#fsGoal').addEventListener('click', e=>{ const b = e.target.closest('[data-fg]'); if (!b || b.dataset.fg===fsGoal || (tState!=='idle' && tState!=='stopped')) return; fsGoal = b.dataset.fg; D.prefs.fsGoal = fsGoal; save(); renderPrac(); renderFsRes(); newScramble(); });
renderPrac();
