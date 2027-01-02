// ---- what to work on next ----
// With 4+ cases in progress and one not solid yet, practice that one (least-timed, then weakest).
// Otherwise suggest 3 new cases to learn: ones built from algs you know come first, then the common ones
// and the ones that help your other algs most, with the set you're working on and the usual order (PLL, OLL) or the shortest alg breaking ties.
let nxNew = false;
const XSETS = () => { const ZB = {box:'#gZB', pref:'zbll', g:'ZBLL', name:'ZBLL', what:'472 algs for the whole last layer when the edges are already oriented. Go one set at a time.'},
    WV = {box:'#gWV', pref:'wv', g:'WV', name:'Winter Variation', what:'27 last-slot algs that orient the top corners as the pair goes in, when the edges are already oriented.'},
    SV = {box:'#gSV', pref:'sv', g:'SV', name:'Summer Variation', what:'27 more last-slot algs like Winter Variation, for the pair that goes in with R U R\'.'};
  if (isRoux()) return [{box:'#gEOLR', pref:'eolr', name:'EOLR and EOLRb drills', need:['LSE'], why:'You know every LSE case', what:'Drills for the last six edges: a random case, then the shortest solution.'}];
  if (isZZ()) return [{...ZB, need:['COLL','PLL'], why:'You know COLL and EPLL'}, {...WV, need:['ZZ F2L','COLL'], why:'You know ZZ F2L and COLL'}, {...SV, need:['ZZ F2L','COLL','WV'], why:'You know Winter Variation'},
    // three ways to do the last slot: once one is on, the other two aren't offered
    ...(['zzC','zzD','zzCT'].some(k=>D.prefs[k]) ? [] : [
    {box:'#gZD', pref:'zzD', g:'CPLS', name:'ZZ-D', need:['ZZ F2L','COLL'], why:'You know ZZ F2L and COLL', what:'CPLS: 114 last-slot algs that put the pair in and get the top corners in order, then 2GLL, 80 algs with only R and U turns.'},
    {box:'#gZT', pref:'zzCT', g:'TSLE', name:'ZZ-CT', need:['ZZ F2L','COLL'], why:'You know ZZ F2L and COLL', what:'TSLE: 98 algs that put the last edge in and orient the corners, then TTLL, 72 algs for the last corner and the top.'},
    {box:'#gZC', pref:'zzC', g:'OCLS', name:'ZZ-C', need:['ZZ F2L','COLL'], why:'You know ZZ F2L and COLL', what:'OCLS: 502 last-slot algs that put the pair in and orient the top corners, then a PLL.'}])];
  return [{box:'#gCOLL', pref:'coll', g:'COLL', name:'COLL', need:['OLL','PLL'], why:'You know OLL and PLL', what:'40 algs that solve the top corners when the edges are already oriented, leaving an edges-only PLL.'},
    {...WV, need:['F2L','OLL','PLL'], why:'You know F2L, OLL and PLL'}, {...SV, need:['F2L','OLL','PLL','WV'], why:'You know Winter Variation'}, {box:'#gAF', pref:'af2l', g:'Adv F2L', name:'Advanced F2L', need:['F2L'], why:'You know every F2L case', what:'Keyhole, pseudoslotting, multislotting, edge control and back-slot inserts, shown on real positions.'},
    {...ZB, need:['OLL','PLL','COLL'], why:'You know OLL, PLL and COLL'},
    {box:'#gZS', pref:'zbls', g:'ZBLS', name:'ZBLS', need:['F2L','OLL','PLL','COLL'], why:'You know F2L, OLL, PLL and COLL', what:'302 last-slot algs that put the pair in and orient the top edges, so ZBLL or COLL comes next. Go one F2L case at a time.'}]; };
// how often a last-layer case comes up: count the distinct ways it can look with a U turn before and after,
// against the same count for every case in its group plus the skip. Groups that aren't last-layer cases get none.
// ZBLL and COLL leave out the states where the corners are already oriented (those are PLLs), so their odds are out of
// everything that can come up: 27 corner twists x 288 arrangements with edges oriented, or 27 x 24 corner states for COLL
const FREQ_ALL = {'ZBLL|zb': 7776, 'COLL|coll': 648};
const FREQ_G = ['PLL','OLL','2-look','ZBLL','COLL','CMLL',C2], freqC = new Map(), freqT = new Map(), freqM = new Map(), AUF4 = ['', 'U', 'U2', "U'"];
const TOPI = Cube.ST.map((_,i)=>i).filter(i=>{ const f = Math.floor(i/9); return f===0 || ([1,2,4,5].includes(f) && i%9 < 3); });
// from the case as stored: turning the whole cube (and renaming the colors back) gives the other angles, a U turn the other AUFs
const Y4 = ['', 'y', 'y2', "y'"];
function orbit(c, st){ const mode = c.g==='COLL' ? 'coll' : modeOf(c), seen = new Set();
  try { for (const r of Y4){ const x = r ? recolor(Cube.apply(st, r)) : st; for (const a of AUF4){ const f = topColor(c, a ? Cube.apply(x, a) : x, mode); seen.add(TOPI.map(f).join('')); } } } catch(e){ return 0; }
  return seen.size; }
function freqOf(c){ if (!FREQ_G.includes(c.g)) return null; const ep = epllOnly() && c.g==='PLL', pool = c.g + '|' + (c.g==='COLL' ? 'coll' : modeOf(c)) + (ep ? '|e' : '');
  if (!freqT.has(pool)){ let t = orbit(c, S0); for (const x of ALL_CASES) if (x.g===c.g && (!ep || x.set==='Edges only') && (x.g==='COLL' ? 'coll' : modeOf(x))===pool.split('|')[1]){ const n = orbit(x, x.state); freqC.set(x.id, n); t += n; freqM.set(pool, Math.max(freqM.get(pool)||0, n)); } freqT.set(pool, FREQ_ALL[pool] || t); }
  const n = freqC.get(c.id), t = freqT.get(pool); return n && t ? {n, t, pool, one: Math.round(t/n), common: n >= freqM.get(pool)} : null; }
// for a case page: how often it comes up (ZBLL cases are all about the same, so just the odds there)
const freqText = c => { const f = freqOf(c); return !f ? '' : c.g==='ZBLL' ? `1 in ${f.one} solves` : `${f.common ? 'Common' : 'Less common'}, 1 in ${f.one} solves`; };
// how much one more alg helps the algs you already have work together. There are 7,776 last layers with edges oriented;
// a U turn before or after doesn't change how many algs one needs, which leaves 494 to check. For each, find the fewest
// algs that solve it with what you know, then see how far the average falls with the new alg. It only nudges Learn next.
const Helps = (() => {
  const GS = ['PLL','OLL','2-look','COLL'], NOPE = 7;   // NOPE: what a last layer you can't solve yet counts as
  // a last layer is an array of its 21 stickers (0 to 20); three corners and three edges are enough to tell any two apart
  const cls = new Map(), rep = [], pre = [], wt = [], TB = new Map(), at = new Map(TOPI.map((v,i)=>[v,i])); let U4 = null;
  const id = Cube.ST.map((_,i)=>i), KEY = [0, 2, 6, 1, 3, 5].map(v=>at.get(v)), code = s => { let k = 0; for (const i of KEY) k = k*21 + s[i]; return k; };
  const by = (s, g) => { const o = new Uint8Array(21); for (let i = 0; i < 21; i++) o[i] = s[g[i]]; return o; };
  const ctr = s => HOME.every((_,i)=>s[i*9+4]===i*9+4);
  // an alg as a rearrangement of those stickers, with the cube turned back upright if the alg leaves it tipped
  // (null if it touches the first two layers)
  function perm(alg){ try { const x = Cube.apply(id, alg); for (const a of ['','x','x2',"x'",'z',"z'"]) for (const b of Y4){ const r = (a+' '+b).trim(), t = r ? Cube.apply(x, r) : x;
      if (ctr(t)) return t.every((v,i)=>v===i || at.has(i)) ? Uint8Array.from(TOPI, i=>at.get(t[i])) : null; } } catch(e){} return null; }
  const add = s => { if (cls.has(code(s))) return; const seen = new Set(), sides = U4.map(a=>by(s, a)); for (const x of sides) for (const b of U4) seen.add(code(Uint8Array.from(x, v=>b[v]))); for (const k of seen) cls.set(k, rep.length); rep.push(s); pre.push(sides); wt.push(seen.size); };
  function init(){ const e = Uint8Array.from(TOPI, (_,i)=>i); U4 = AUF4.map(a=>a ? perm(a) : e); add(e); const g = ["R U2 R2 U' R2 U' R2 U2 R", "r U R' U' r' F R F'"].map(perm); for (let i = 0; i < rep.length; i++) for (const x of pre[i]) for (const h of g) add(by(x, h)); }
  // where an alg takes each last layer, from each of the 4 angles (null if it flips edges)
  function table(alg){ if (!TB.has(alg)){ const g = perm(alg); let t = null; if (g && cls.has(code(g))){ t = new Int16Array(rep.length*4); pre.forEach((l,i)=>l.forEach((x,k)=>{ t[i*4+k] = cls.get(code(by(x, g))); })); } TB.set(alg, t); } return TB.get(alg); }
  function avg(ts){ const n = rep.length, d = new Uint8Array(n).fill(NOPE); d[0] = 0;
    for (let L = 1, more = true; more && L < NOPE; L++){ more = false; for (let i = 0; i < n; i++) if (d[i]===NOPE) out: for (const t of ts) for (let k = i*4; k < i*4+4; k++) if (d[t[k]]===L-1){ d[i] = L; more = true; break out; } }
    let a = 0; for (let i = 0; i < n; i++) a += d[i]*wt[i]; return a/7776; }
  // case id → 0 to 1, against the most helpful of these cases (all near 0 once nothing helps much)
  return cs => { const out = new Map(); if (!cs.length || !GS.includes(cs[0].g)) return out;
    try { if (!U4) init(); const have = [...new Set(ALL_CASES.filter(c=>GS.includes(c.g) && ['learned','mastered'].includes(status(c.id))).map(algOf))].map(table).filter(Boolean), a0 = avg(have);
      let mx = .1; for (const c of cs){ const t = table(algOf(c)), g = t ? a0 - avg([...have, t]) : 0; out.set(c.id, g); mx = Math.max(mx, g); } for (const [k, g] of out) out.set(k, g/mx); } catch(e){ out.clear(); }
    return out; };
})();
function nextPick(){ const cs = CASES.filter(c=>c.g===learnGroup), st = c => status(c.id);
  // a "set" for finishing what you started; ZBLL goes one corner group of 12 at a time, ZBLS one F2L case
  const unit = c => c.g==='ZBLL' || c.g==='ZBLS' ? c.set+'#'+c.sub : c.set, unitName = c => c.g==='ZBLS' ? `F2L ${c.sub} group` : c.g==='ZBLL' ? `${SET_SHORT[c.set]||c.set} group ${c.sub+1}` : `${SET_NAME[c.set]||c.set} set`;
  const learning = cs.filter(c=>st(c)==='learning');
  // CLL and EG: sets in the order Learn lists them (Sune, Anti-Sune, Pi, H, U, T, L, Oriented), cases in number order; F2L: shortest first; the rest: their usual order
  const SO = ['Sune','Anti-Sune','Pi','H','U','T','L','O'], so = c => { const i = SO.indexOf(c.set); return i < 0 ? 99 : i; };
  // ZZ F2L, Advanced F2L and ZBLS go in their own order (ZBLS starts with the pairs that are already joined, F2L 3 and 4): how alike two algs look says nothing there
  const zzF = learnGroup==='ZZ F2L' || learnGroup==='Adv F2L' || learnGroup==='ZBLS', byLen = learnGroup==='F2L' || zzF, bySet = ['CLL','EG-1','EG-2'].includes(learnGroup);
  const order = c => bySet ? [so(c), CASES.indexOf(c)] : byLen && !zzF ? [moveCount(algOf(c)), learnRank(c)] : [learnRank(c), 0];
  // keep going in the set you touched last (the latest status change), not any set with one stray case marked
  const when = c => (D.stamp && D.stamp['status:'+c.id]) || 0;
  let cur = null, curT = 0; for (const c of cs) if (st(c)!=='new' && when(c) > curT){ curT = when(c); cur = unit(c); }
  const fresh = cs.filter(c=>st(c)==='new').map(c=>({c, k:[unit(c)===cur?0:1, ...order(c)]}))
    .sort((x,y)=>x.k[0]-y.k[0] || x.k[1]-y.k[1] || x.k[2]-y.k[2]);
  // similarity counts most (a case whose alg is mostly algs you know is quick to learn), then how common it is
  // and how much it helps the algs you know solve more last layers in fewer algs
  const help = Helps(fresh.map(x=>x.c));
  const scored = fresh.map((x, r) => { const c = x.c, k = byLen ? {cov:0, names:[]} : AlgParts.knownCov(algOf(c), AlgParts.known('3', canon(c))), nr = byLen ? null : AlgParts.near(algOf(c), '3', canon(c)),
      // almost a whole alg you know counts a little less than one that's all there
      byNear = !!nr && nr.cov*.85 > k.cov, sim = byNear ? nr.cov*.85 : k.names.length ? k.cov : 0, fr = byLen ? null : freqOf(c);
    return {...x, k2:k, nr:byNear ? nr : null, sim, fr, score: .6*sim + (fr ? .3*fr.n/freqM.get(fr.pool) : 0) + .15*(help.get(c.id)||0) + (x.k[0]===0 ? .12 : 0) - r*.0005}; });
  if (!byLen) scored.sort((a,b)=>b.score-a.score);
  // ZBLL cases are all about as common as each other, so there the group you're in says more
  const whyOf = x => { const c = x.c, nm = x.k2.names, fr = c.g==='ZBLL' ? null : x.fr;
    if (x.sim >= .3) return (x.nr ? AlgParts.nearText(x.nr, true) : x.sim >= .99 && nm.length===1 ? `Same as your ${nm[0]}` : `Uses your ${nm.slice(0,2).join(' and ')}`) + (fr ? (fr.common ? ', common' : ', rare') : '');
    if (fr) return `${fr.common ? 'Common' : 'Less common'}, 1 in ${fr.one} solves`;
    return x.k[0]===0 ? `Next in the ${unitName(c)} you're working on` : byLen && !zzF ? `Short alg, ${moveCount(algOf(c))} moves` : 'Next in the suggested order'; };
  const learns = scored.slice(0, 3).map(x=>({c:x.c, why:whyOf(x)}));
  const learn = learns[0] || null;
  const tries = c => (D.times[c.id]||[]).length + (D.recog[c.id]||[]).length;
  const prac = learning.map(c=>({c, nd:need(c), n:tries(c)})).sort((x,y)=>(x.n<5?0:1)-(y.n<5?0:1) || (y.nd.score||0)-(x.nd.score||0))[0];
  const practice = prac && learning.length >= 4 && (prac.n < 5 || prac.nd.tier !== 'strong')
    ? {c:prac.c, why: prac.n < 5 ? (prac.n ? `Only ${prac.n} timed so far` : 'Not timed yet') : prac.nd.tier==='weak' ? `Weak spot: ${prac.nd.why}` : 'Your slowest case in progress'} : null;
  return {learn, learns, practice, nLearning: learning.length}; }
const TWINS = {}; for (const c of ALL_CASES) (TWINS[canon(c)] = TWINS[canon(c)] || []).push(c.id);   // the same case in two groups
// a learned case you haven't practiced for a while comes back as a quick review. Timing it, flashcards, Attack and
// marking it learned all count as practice, and so does saying you still know it
const REVIEW_MS = 21*864e5;
const practicedAt = c => { let t = 0; for (const id of TWINS[canon(c)]) t = Math.max(t, (D.rev||{})[id]||0, ...['status','times','cstat','recog','cards'].map(f=>(D.stamp||{})[f+':'+id]||0)); return t; };
function renderNext(){ const box=$('#nextUp'); if(!box) return; const p = nextPick();
  const atkBest = () => { let b = null; for (const [k, a] of Object.entries(D.atk||{})){ if (k.split('|')[0]!==learnGroup || !a.length) continue; const n = a[a.length-1][1], t = Math.min(...a.map(x=>x[0])); if (!b || n > b.n || (n===b.n && t < b.t)) b = {n, t}; }
    if (!b) return ''; const f = b.t<60 ? b.t.toFixed(2) : Math.floor(b.t/60)+':'+(b.t%60).toFixed(2).padStart(5,'0'); return `<span class="stats" title="Your best Attack time in the Case timer">Attack best ${f} · ${b.n} algs</span>`; };
  const head = t => `<div class="row" style="justify-content:space-between"><span class="label">${t}</span>${atkBest()}</div>`;
  box.hidden=false;
  const row = (c, why, btns) => `<div class="nxrow">${diagBtn(c,{tag:false})}<div><b>${esc(c.full)}</b><span class="nxwhy">${esc(why)}</span><div class="alg">${algHTML(algOf(c))}</div><div class="row">${btns}<a class="btn alt sm" href="#case-${c.id}">Details</a></div></div></div>`;
  const rv = reviewPick(), review = rv ? `<span class="label nxrv">Quick review</span>` + row(rv.c, rv.why, `<button class="btn sm" data-nxdrill="${rv.c.id}">Drill it</button><button class="btn alt sm" data-nxknow="${rv.c.id}">Still know it</button>`) : '';
  if (p.practice && !nxNew){
    box.innerHTML = head('Practice next in '+esc(gLab(learnGroup))) + row(p.practice.c, p.practice.why, `<button class="btn sm" data-nxdrill="${p.practice.c.id}">Drill it</button>`)
      + (p.learn ? `<button class="linkbtn" data-nxnew>You have ${p.nLearning} in progress. Learn a new one anyway</button>` : ''); return; }
  if (!p.learn){ const gc = CASES.filter(c=>c.g===learnGroup), sv = gc.map(c=>status(c.id)), n = gc.length;
    const mst = sv.filter(v=>v==='mastered').length, known = mst + sv.filter(v=>v==='learned').length;
    // the next group (in the order shown above) that still has cases to learn
    const order = [...document.querySelectorAll('#groups [data-g]')].map(b=>b.dataset.g).filter(g=>g!==learnGroup);
    const nextG = order.find(g=>CASES.some(c=>c.g===g && !['learned','mastered'].includes(status(c.id))));
    const go = nextG ? `<div class="row"><button class="btn sm" data-nxgroup="${esc(nextG)}">Start ${esc(gLab(nextG))}</button></div>` : '';
    const msg = mst===n ? `Every ${esc(gLab(learnGroup))} case is mastered.`
      : known===n ? `You've learned all ${n} ${esc(gLab(learnGroup))} cases, ${mst} mastered. Keep drilling them to master the rest.`
      : `You've started every ${esc(gLab(learnGroup))} case. ${known} of ${n} learned so far; mark each one Learned once it sticks.`;
    box.innerHTML=`${head(known===n ? esc(gLab(learnGroup))+' done' : 'Learn next')}<p class="rec">${msg}</p>${known===n ? go + extraHTML(extraNext()) : ''}${review}`; return; }
  box.innerHTML = head('Learn next in '+esc(gLab(learnGroup))) + `<div class="nxlist">${p.learns.slice(0, rv ? 2 : 3).map(x=>row(x.c, x.why, `<button class="btn sm" data-nxstart="${x.c.id}">Start learning</button>`)).join('')}</div>${review}`
    + (p.practice ? `<button class="linkbtn" data-nxprac>Back to practicing</button>` : ''); }
$('#nextUp').addEventListener('click', e=>{
  { const g = e.target.closest('[data-nxgroup]'); if (g){ const b = $('#groups [data-g="'+g.dataset.nxgroup+'"]'); if (b) b.click(); return; } }
  if (e.target.closest('[data-nxnew]')){ nxNew = true; renderNext(); return; }
  if (e.target.closest('[data-nxprac]')){ nxNew = false; renderNext(); return; }
  const k = e.target.closest('[data-nxknow]'); if (k){ (D.rev = D.rev || {})[k.dataset.nxknow] = Date.now(); save(); const box = $('#nextUp'), was = NextFx.ids(box); NextFx.out(k, ()=>{ renderNext(); NextFx.enter(box, was); }); return; }
  const d = e.target.closest('[data-nxdrill]'); if (d){ drillCase(d.dataset.nxdrill); location.hash = '#timer'; return; }
  const b=e.target.closest('[data-nxstart]'); if(!b) return; const id = b.dataset.nxstart; nxNew=false; nxWas = NextFx.ids($('#nextUp')); markLearning(id);
  NextFx.done(b, 'Learning ✓', ()=>{ if ($('#v-learn').hidden) return; startOn(id); }); });
let nxWas = null;   // what Learn next showed before Start learning opened a case: on the way back, whatever's new comes in
const PLL_ORDER=['Ua','Ub','H','Z','Aa','Ab','T','Jb','Ja','Y','F','Ra','Rb','V','E','Na','Nb','Ga','Gb','Gc','Gd'], OLL_SETS=['OCLL','T','Square','C','W','Corners oriented','P','I-shape','Fish','Knight move','L-shape','Lightning','Awkward','Dot'];
const learnRank=c=>c.g==='ZBLS' ? (c.sub===3 || c.sub===4 ? 0 : 1000)+CASES.indexOf(c)-CASES.length*2 : c.g==='PLL' ? PLL_ORDER.indexOf(c.name) : c.g==='OLL' ? OLL_SETS.indexOf(c.set)*1000+CASES.indexOf(c) : c.g==='Adv F2L' ? GSETS['Adv F2L'].indexOf(c.set)*1000+CASES.indexOf(c) : CASES.indexOf(c);
let learnGroup = GROUPS.includes(D.prefs[mKey('learnGroup')]) ? D.prefs[mKey('learnGroup')] : GROUPS[0], learnFilter = D.prefs.learnFilter||'All';
function renderProgress(){ renderStart();
  const learned = CASES.filter(c=>isOn(status(c.id))).length;
  { const prev = +($('#overall b')||{}).textContent; $('#overall').innerHTML = `<b>${learned}</b> / ${CASES.length} learned`; if (prev && learned > prev){ const b = $('#overall b'); requestAnimationFrame(()=>{ b.classList.add('bump'); setTimeout(()=>b.classList.remove('bump'), 320); }); } }
  const sk = CubeLab.streak(); $('#progtxt').textContent = (sk.n ? `${sk.n}-day streak · ` : '') + `${CASES.filter(c=>status(c.id)==='learning').length} learning`; $('#progtxt').title = sk.n ? (sk.today ? 'Days in a row with practice on either puzzle.' : 'Practice today to keep your streak going.') : '';
  { const gs = [$('#groups'), $('#prog')], old = gs.map(barsOf); queueMicrotask(()=>gs.forEach((g,i)=>growBars(g, old[i]))); }
  $('#groups').innerHTML = GROUPS.map(g=>{ const cs=CASES.filter(c=>c.g===g), n=cs.length, a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<button class="gsum" data-g="${g}" aria-pressed="${g===learnGroup}" title="${a}/${n} learned, ${mOf(cs)} mastered, ${b} learning"><strong>${gLab(g)}</strong><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div><span>${a}/${n}<i class="lw${n>99 ? ' n100' : ''}"> learned</i></span></button>`; }).join('');
  renderNext();   // after the groups: it offers the next one of them
  $('#prog').innerHTML = `<span class="label psethead">${esc(gLab(learnGroup))} sets</span>` + GSETS[learnGroup].filter(set=>learnGroup!=='OCLS' || set===learnFilter || CASES.some(c=>c.set===set && status(c.id)!=='new')).map(set=>{ const cs=CASES.filter(c=>c.set===set), n=cs.length;
    const a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<div class="pset"><span>${SET_SHORT[set]||set}<i>${a}/${n}</i></span><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div></div>`; }).join('');
}

