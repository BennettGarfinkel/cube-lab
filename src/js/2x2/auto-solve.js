// ortega cases live in Learn now; ORT stays for old 3D links
const ORT = {};

// ---------- auto solve: first layer or face (any color), then your CLL / EG alg ----------
// distance tables to "some layer solved" and "some face solved", built once in a worker
// the goal positions for the auto solver's first side tables; the worker runs the same lines
const AUTO_SRC = () => CubeLab.src('auto2');
function autoGoals(){ /*<auto2*/
function rec(s){ var sl=Cube.SLOTS[7], map={}; sl.forEach(function(i){ map[s[i]]=Cube.ST[i].f; }); var OPP={F:'B',B:'F',R:'L',L:'R',U:'D',D:'U'}; Object.keys(map).forEach(function(c){ map[OPP[c]]=OPP[map[c]]; }); return s.map(function(c){ return map[c]; }); }
function perms(a){ if(a.length<2) return [a]; var o=[]; a.forEach(function(x,i){ perms(a.slice(0,i).concat(a.slice(i+1))).forEach(function(p){ o.push([x].concat(p)); }); }); return o; }
var AID=Cube.ST.map(function(_,i){ return i; }), ROTS=[], seen={};
['','x','x2',"x'",'z',"z'"].forEach(function(a){ ['','y','y2',"y'"].forEach(function(b){ var q=(a+' '+b).trim(), P=q?Cube.apply(AID,q):AID, k=P.join(); if(!seen[k]){ seen[k]=1; ROTS.push(P); } }); });
function goals(face){ var set=new Set(), bps=face?perms([4,5,6,7]):[[4,5,6,7]], tps=perms([0,1,2,3]);
  bps.forEach(function(bp){ tps.forEach(function(tp){ for(var k=0;k<27;k++){ var c0=k%3,c1=((k/3)|0)%3,c2=((k/9)|0)%3,c3=(3-(c0+c1+c2)%3)%3;
    var T=Cube.fromCubies(tp.concat(bp),[c0,c1,c2,c3,0,0,0,0]);
    ROTS.forEach(function(P){ set.add(Cube.coordOf(rec(P.map(function(i){ return T[i]; })))); }); } }); });
  return Array.from(set); }
// a layer whose front-right corner is in place but twisted, for TCLL. Every other corner and side is a rotation of this one
function twists(){ var set=new Set(), tps=perms([0,1,2,3]);
  tps.forEach(function(tp){ for(var tw=1;tw<3;tw++) for(var k=0;k<27;k++){ var c0=k%3,c1=((k/3)|0)%3,c2=((k/9)|0)%3,c3=(6-(c0+c1+c2)%3-tw)%3;
    var T=Cube.fromCubies(tp.concat([4,5,6,7]),[c0,c1,c2,c3,tw,0,0,0]);
    ROTS.forEach(function(P){ set.add(Cube.coordOf(rec(P.map(function(i){ return T[i]; })))); }); } });
  return Array.from(set); }
/*auto2>*/ return {goals, twists}; }
const AutoSolve = (() => {
  let PL = null, PF = null, PT = null, building = false; const waiting = [], waitT = []; let buildT = false;
  // TCLL needs one more table (a layer with a twisted corner), built the first time you solve with TCLL on
  const ready = cb => base(() => D.prefs.tcll && !PT ? twist(cb) : cb());
  function twist(cb){ waitT.push(cb); if (buildT) return; buildT = true; const done = (t, fresh) => { if (fresh) TCache.put('auto-t1', {t}); PT = new Uint8Array(t); waitT.splice(0).forEach(f=>f()); }, local = () => setTimeout(() => done(Cube.buildPrun(autoGoals().twists()).buffer, true), 30);
    TCache.get('auto-t1').then(v => { if (v && goodTable(v.t)) return done(v.t, false);
      try { const w = new Worker(URL.createObjectURL(new Blob([ENGINE_SRC() + '\n' + AUTO_SRC() + '\nonmessage=function(){var t=Cube.buildPrun(twists());postMessage(t.buffer,[t.buffer]);};'], {type:'text/javascript'})));
        w.onmessage = e => { w.terminate(); done(e.data, true); }; w.onerror = e => { if (e.preventDefault) e.preventDefault(); w.terminate(); local(); }; w.postMessage(0); } catch(e){ local(); } }); }
  function base(cb){ if (PL) return cb(); waiting.push(cb); if (building) return; building = true;
    const done = (a, b, fresh) => { if (fresh) TCache.put('auto-v1', {a, b}); PL = new Uint8Array(a); PF = new Uint8Array(b); waiting.splice(0).forEach(f=>f()); };
    TCache.get('auto-v1').then(v => { if (v && goodTable(v.a) && goodTable(v.b)) done(v.a, v.b, false); else build(); }); }
  function build(){
    const done = (a, b) => { TCache.put('auto-v1', {a, b}); PL = new Uint8Array(a); PF = new Uint8Array(b); waiting.splice(0).forEach(f=>f()); };
    const local = () => setTimeout(() => { const g = autoGoals().goals; const a = Cube.buildPrun(g(false)), b = Cube.buildPrun(g(true)); done(a.buffer, b.buffer); }, 30);
    try { const w = new Worker(URL.createObjectURL(new Blob([ENGINE_SRC() + '\n' + AUTO_SRC() + '\nonmessage=function(){var a=Cube.buildPrun(goals(false)),b=Cube.buildPrun(goals(true));postMessage([a.buffer,b.buffer],[a.buffer,b.buffer]);};'], {type:'text/javascript'})));
      w.onmessage = e => { w.terminate(); done(e.data[0], e.data[1]); };
      w.onerror = e => { if (e.preventDefault) e.preventDefault(); w.terminate(); local(); };
      w.postMessage(0);
    } catch(e){ local(); } }
  const bottomUniform = t => t[12]===t[13] && t[12]===t[14] && t[12]===t[15];
  const bottomLayer = t => bottomUniform(t) && [[6,7],[10,11],[18,19],[22,23]].every(([a,b])=>t[a]===t[b]);
  // after the first step: which side got solved, and the rotation that puts it on the bottom
  function sideDone(st, layer){ for (const f of ['D','U','F','B','R','L']){ const q = FACE_ROT[f], t = q ? Cube.apply(st, q) : st; if (layer ? bottomLayer(t) : bottomUniform(t)) return {q, t}; } return null; }
  const combos = (parts) => { let out = ['']; for (const p of parts){ const nx = []; for (const o of out) for (const k of ['', p, p+"'", p+'2']) nx.push((o+' '+k).trim()); out = nx; } return out; };
  const PRE = combos(['y','U','D']).sort((a,b)=>moveCount(a)-moveCount(b) || a.length-b.length);
  const POST = combos(['U','D']).sort((a,b)=>moveCount(a)-moveCount(b));
  // last step from a cube with its bottom side solved: your alg for the case, any turns to line it up, then the final turn
  // moves are parsed once up front, so trying lineups is just array work
  const PRE_P = PRE.map(q => q ? Cube.parse(q) : []), POST_P = POST.map(q => q ? Cube.parse(q) : []), ALG_P = new Map();
  const parsedAlg = a => { if (!ALG_P.has(a)){ let p = null; try { p = Cube.parse(a); } catch(e){} ALG_P.set(a, p); } return ALG_P.get(a); };
  // fast case lookup: every case under every top / bottom / view turn, normalized for color, mapped to its id
  const VIEWS = combos(['y','U','D']).map(q => q ? Cube.parse(q) : []), CMAPS = {};
  const mapOf = k => { if (CMAPS[k]) return CMAPS[k]; const M = CMAPS[k] = new Map(); for (const c of ALL_CASES2) if (k==='ll' ? isLL(c) : k==='leg' ? c.g==='LEG-1' : /^TCLL/.test(c.g)) for (const v of VIEWS){ const h = Cube.coordOf(recolor(v.length ? Cube.apply(c.state, v) : c.state)); if (!M.has(h)) M.set(h, c); } return M; };
  // a miss means the pieces are labeled from a different top/bottom offset: relabel through each of the 16 offsets and look again
  const caseOf = (t, k) => { const n = recolor(t), M = mapOf(k); let c = M.get(Cube.coordOf(n));
    if (c === undefined){ const Lg = toLabels(n); for (const H of H1){ c = M.get(Cube.coordOf(recolor(Lg.map(l => COLOF[H[l]])))); if (c !== undefined) break; } }
    return c || null; };   // not one of these cases (e.g. a PBL after a face): no match
  const lined = (t, c) => { if (!c) return null; const algs = [...new Set([algOf(c), ...algList(c).map(x=>x.alg)])];
    for (const a of algs){ const ap = parsedAlg(a); if (!ap) continue;
      for (let i=0; i<PRE.length; i++){ const u = Cube.apply(t, PRE_P[i].concat(ap));
        for (let j=0; j<POST.length; j++) if (uniform(POST_P[j].length ? Cube.apply(u, POST_P[j]) : u)) return {c, pre:PRE[i], alg:a, post:POST[j]}; } }
    return null; };
  const cost = f => moveCount(simp((f.pre + ' ' + f.alg).trim())) + moveCount(f.post||'') + (/y/.test(f.pre) ? .5 : 0);   // turning the whole cube costs a little too
  function finishFor(t, kind){
    if (kind==='twist') return lined(t, caseOf(t, 'tcll'));
    for (let j=0; j<POST.length; j++) if (uniform(POST_P[j].length ? Cube.apply(t, POST_P[j]) : t)) return {post:POST[j]};
    const f = lined(t, caseOf(t, 'll')); if (!D.prefs.leg || (f && f.c.g!=='EG-1')) return f;
    const l = lined(t, caseOf(t, 'leg')); return l && (!f || cost(l) < cost(f)) ? l : f; }
  // the layer is done but for one corner, twisted where it sits
  const twistDone = st => { for (const f of ['D','U','F','B','R','L']){ const q = FACE_ROT[f], t = q ? Cube.apply(st, q) : st; const v = [12,13,14,15].map(i => t[i]); if (v.some(x => v.filter(y => y===x).length===3) && caseOf(t, 'tcll')) return {q, t}; } return null; };
  // several shortest first steps are usually possible and each leaves a different case, so try a few of each and keep the shortest whole solve
  function plan(st, tries){ let best = null; const by = {}; tries = tries || 12;
    for (const [kind, table] of [['layer', PL], ['face', PF], ...(D.prefs.tcll && PT ? [['twist', PT]] : [])]) for (let k=0; k<tries; k++){
      const m1 = Cube.solve(recolor(st), table), s1 = m1 ? Cube.apply(st, m1) : st;
      const sd = kind==='twist' ? twistDone(s1) : sideDone(s1, kind==='layer'); if (!sd) continue;
      const fin = finishFor(sd.t, kind); if (!fin) continue;
      const mid = fin.c ? simp((fin.pre+' '+fin.alg).trim()) : '';
      const total = moveCount(m1) + moveCount(mid) + moveCount(fin.post||'');
      const meth = !fin.c ? 'none' : fin.c.g==='LEG-1' ? 'EG-1' : fin.c.g; if (kind!=='twist' && (by[meth]===undefined || total < by[meth])) by[meth] = total;   // sessions by method don't count the extra sets
      if (!best || total < best.total) best = {kind, m1, sd, fin, mid, total}; }
    if (!best) return null;
    const {kind, m1, sd, fin, mid, total} = best, dn = [12,13,14,15].map(i => sd.t[i]), col = CNAME[dn.find(x => dn.filter(y => y===x).length > 1)] || 'bottom', steps = [];
    const add = (label, moves) => { if (moves) steps.push({label, moves, n: Cube.parse(moves).length, cnt: moveCount(moves)}); };
    if (!m1 && !sd.q && !fin.c && !fin.post) return {steps:[], total:0, method:'none', summary:'Already solved'};
    add(kind==='twist' ? `First layer, one corner twisted (${col})` : `First ${kind==='layer'?'layer':'face'} (${col})`, m1);
    add(`Turn ${col} to the bottom`, sd.q);
    if (fin.c) add(fin.c.full + (fin.pre ? ' (lined up first)' : ''), mid);
    const fp = moveCount(fin.post||'')>1 ? 'Final turns' : 'Final turn';
    add(fin.c ? fp : 'Last layer already done: ' + fp.toLowerCase(), fin.post);
    const route = !fin.c ? (kind==='layer' ? 'First layer' : 'First face') : fin.c.g==='CLL' ? 'Layer + CLL' : kind==='twist' ? `Twisted layer + ${fin.c.g}` : `Face + ${fin.c.g}`;
    return {steps, total, by, method: fin.c ? fin.c.g : 'none', summary: `${route} · ${total} move${total===1?'':'s'}`}; }
  // solve a position (in display colors) and show it on the 3D cube; btn shows progress while the tables build
  function run(st, title, btn){ const old = btn ? btn.textContent : '';
    if (btn && (!PL || (D.prefs.tcll && !PT))){ btn.textContent = 'Working…'; btn.disabled = true; }
    ready(() => { if (btn){ btn.textContent = old; btn.disabled = false; }
      const p = plan(st); if (!p){ alert("Couldn't find a solution for that position."); return; }
      Viewer.openSolve(title, p.summary, st, p.steps); }); }
  return { ready, plan, run };
})();
