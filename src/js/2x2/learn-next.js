// ---- what to work on next ----
// With 4+ cases in progress and one not solid yet, practice that one (least-timed, then weakest).
// Otherwise learn a new case: finish sets you've started first; then the usual order (PLL, OLL) or the shortest alg.
let nxNew = false;
function nextPick(){ const cs = CASES.filter(c=>c.g===learnGroup), st = c => status(c.id);
  // a "set" for finishing what you started; ZBLL goes one corner group of 12 at a time
  const unit = c => c.g==='ZBLL' ? c.set+'#'+c.sub : c.set, unitName = c => c.g==='ZBLL' ? `${SET_SHORT[c.set]||c.set} group ${c.sub+1}` : `${SET_NAME[c.set]||c.set} set`;
  const learning = cs.filter(c=>st(c)==='learning');
  // CLL and EG: sets in the order Learn lists them (Sune, Anti-Sune, Pi, H, U, T, L, Oriented), cases in number order; F2L: shortest first; the rest: their usual order
  const SO = ['Sune','Anti-Sune','Pi','H','U','T','L','O'], so = c => { const i = SO.indexOf(c.set); return i < 0 ? 99 : i; };
  const byLen = learnGroup==='F2L', bySet = ['CLL','EG-1','EG-2'].includes(learnGroup);
  const order = c => bySet ? [so(c), CASES.indexOf(c)] : byLen ? [moveCount(algOf(c)), learnRank(c)] : [learnRank(c), 0];
  // keep going in the set you touched last (the latest status change), not any set with one stray case marked
  const when = c => (D.stamp && D.stamp['status:'+c.id]) || 0;
  let cur = null, curT = 0; for (const c of cs) if (st(c)!=='new' && when(c) > curT){ curT = when(c); cur = unit(c); }
  const fresh = cs.filter(c=>st(c)==='new').map(c=>({c, k:[unit(c)===cur?0:1, ...order(c)]}))
    .sort((x,y)=>x.k[0]-y.k[0] || x.k[1]-y.k[1] || x.k[2]-y.k[2]);
  const f0 = fresh[0];
  const learn = f0 ? {c:f0.c, why: f0.k[0]===0 ? `Next in the ${unitName(f0.c)} you're working on` : byLen ? `Short alg, ${moveCount(algOf(f0.c))} moves` : 'Next in the suggested order'} : null;
  const tries = c => (D.times[c.id]||[]).length + (D.recog[c.id]||[]).length;
  const prac = learning.map(c=>({c, nd:need(c), n:tries(c)})).sort((x,y)=>(x.n<5?0:1)-(y.n<5?0:1) || (y.nd.score||0)-(x.nd.score||0))[0];
  const practice = prac && learning.length >= 4 && (prac.n < 5 || prac.nd.tier !== 'strong')
    ? {c:prac.c, why: prac.n < 5 ? (prac.n ? `Only ${prac.n} timed so far` : 'Not timed yet') : prac.nd.tier==='weak' ? `Weak spot: ${prac.nd.why}` : 'Your slowest case in progress'} : null;
  return {learn, practice, nLearning: learning.length}; }
// a learned case you haven't practiced for a while comes back as a quick review. Timing it, flashcards, Attack and
// marking it learned all count as practice, and so does saying you still know it
const REVIEW_MS = 21*864e5;
const practicedAt = c => { let t = 0; for (const id of [c.id]) t = Math.max(t, (D.rev||{})[id]||0, ...['status','times','cstat','recog','cards'].map(f=>(D.stamp||{})[f+':'+id]||0)); return t; };
function reviewPick(){ const now = Date.now(); let b = null; for (const c of CASES) if (c.g===learnGroup && isOn(status(c.id))){ const t = practicedAt(c); if (t && now - t > REVIEW_MS && (!b || t < b.t)) b = {c, t}; }
  return b && {c:b.c, why:`Not practiced in ${Math.floor((now - b.t)/6048e5)} weeks`}; }
function renderNext(){ const box=$('#nextUp'); if(!box) return; const p = nextPick();
  const atkBest = () => { let b = null; for (const [k, a] of Object.entries(D.atk||{})){ if (k.split('|')[0]!==learnGroup || !a.length) continue; const n = a[a.length-1][1], t = Math.min(...a.map(x=>x[0])); if (!b || n > b.n || (n===b.n && t < b.t)) b = {n, t}; }
    if (!b) return ''; const f = b.t<60 ? b.t.toFixed(2) : Math.floor(b.t/60)+':'+(b.t%60).toFixed(2).padStart(5,'0'); return `<span class="stats" title="Your best Attack time in the Case timer">Attack best ${f} · ${b.n} algs</span>`; };
  const head = t => `<div class="row" style="justify-content:space-between"><span class="label">${t}</span>${atkBest()}</div>`;
  box.hidden=false;
  const row = (c, why, btns) => `<div class="nxrow">${diagBtn(c,{tag:false})}<div><b>${esc(c.full)}</b><span class="nxwhy">${esc(why)}</span><div class="alg">${esc(algOf(c))}</div><div class="row">${btns}<a class="btn alt sm" href="#case-${c.id}">Details</a></div></div></div>`;
  const rv = reviewPick(), review = rv ? `<span class="label nxrv">Quick review</span>` + row(rv.c, rv.why, `<button class="btn sm" data-nxdrill="${rv.c.id}">Drill it</button><button class="btn alt sm" data-nxknow="${rv.c.id}">Still know it</button>`) : '';
  if (p.practice && !nxNew){
    box.innerHTML = head('Practice next in '+esc(learnGroup)) + row(p.practice.c, p.practice.why, `<button class="btn sm" data-nxdrill="${p.practice.c.id}">Drill it</button>`)
      + (p.learn ? `<button class="linkbtn" data-nxnew>You have ${p.nLearning} in progress. Learn a new one anyway</button>` : ''); return; }
  if (!p.learn){ const gc = CASES.filter(c=>c.g===learnGroup), sv = gc.map(c=>status(c.id)), n = gc.length;
    const mst = sv.filter(v=>v==='mastered').length, known = mst + sv.filter(v=>v==='learned').length;
    // the next group (in the order shown above) that still has cases to learn
    const order = [...document.querySelectorAll('#groups [data-g]')].map(b=>b.dataset.g).filter(g=>g!==learnGroup);
    const nextG = order.find(g=>CASES.some(c=>c.g===g && !['learned','mastered'].includes(status(c.id))));
    const go = nextG ? `<div class="row"><button class="btn sm" data-nxgroup="${esc(nextG)}">Start ${esc(nextG)}</button></div>` : '';
    const msg = mst===n ? `Every ${esc(learnGroup)} case is mastered.`
      : known===n ? `You've learned all ${n} ${esc(learnGroup)} cases, ${mst} mastered. Keep drilling them to master the rest.`
      : `You've started every ${esc(learnGroup)} case. ${known} of ${n} learned so far; mark each one Learned once it sticks.`;
    box.innerHTML=`${head(known===n ? esc(learnGroup)+' done' : 'Learn next')}<p class="rec">${msg}</p>${known===n ? go : ''}${review}`; return; }
  box.innerHTML = head('Learn next in '+esc(learnGroup)) + row(p.learn.c, p.learn.why, `<button class="btn sm" data-nxstart="${p.learn.c.id}">Start learning</button>`) + review
    + (p.practice ? `<button class="linkbtn" data-nxprac>Back to practicing</button>` : ''); }
$('#nextUp').addEventListener('click', e=>{
  { const g = e.target.closest('[data-nxgroup]'); if (g){ const b = $('#groups [data-g="'+g.dataset.nxgroup+'"]'); if (b) b.click(); return; } }
  if (e.target.closest('[data-nxnew]')){ nxNew = true; renderNext(); return; }
  if (e.target.closest('[data-nxprac]')){ nxNew = false; renderNext(); return; }
  const k = e.target.closest('[data-nxknow]'); if (k){ (D.rev = D.rev || {})[k.dataset.nxknow] = Date.now(); save(); const box = $('#nextUp'), was = NextFx.ids(box); NextFx.out(k, ()=>{ renderNext(); NextFx.enter(box, was); }); return; }
  const d = e.target.closest('[data-nxdrill]'); if (d){ drillCase(d.dataset.nxdrill); location.hash = '#timer'; return; }
  const b=e.target.closest('[data-nxstart]'); if(!b) return; const id = b.dataset.nxstart; nxNew=false; nxWas = NextFx.ids($('#nextUp')); markLearning(id);
  NextFx.done(b, 'Learning ✓', ()=>{ if ($('#v-learn').hidden) return; startOn(id); }); });
const markLearning = id => { D.status[id] = 'learning'; save(); };
// open a case you just started, with an Undo in case it was the wrong one (after the page change, which clears old messages)
function startOn(id){ if (!$('#v-case').hidden) location.replace('#case-' + id);   // from one case to the next: Learn stays one step back
  else { if ($('#v-learn').hidden) caseFromLearn = false; openCase(id); }
  setTimeout(()=>{ if (caseId===id) Toast.show(`${BYID[id].full} marked learning`, ()=>{ delete D.status[id]; save(); stRefresh(BYID[id]); }); }, 80); }
// the top suggestion in a case's group, for the Next button after it's learned
function nextAfter(c){ const g = learnGroup; try { learnGroup = c.g; const p = nextPick(); return p.learn && p.learn.c; } catch(e){ return null; } finally { learnGroup = g; } }
let nxWas = null;   // what Learn next showed before Start learning opened a case: on the way back, whatever's new comes in
const LEARN_SETS=['Sune','Anti-Sune','Pi','H','U','T','L','O','OLL','PBL'], learnRank=c=>LEARN_SETS.indexOf(c.set)*1000+CASES.indexOf(c);
// days you practiced, for the streak (kept for about a year)
const dayKeyOf = t => { const d=new Date(t); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
function touchDay(){ const k=dayKeyOf(Date.now()); D.act[k]=(D.act[k]||0)+1; const ks=Object.keys(D.act); if(ks.length>400) for(const x of ks.sort().slice(0, ks.length-400)) delete D.act[x]; }
function actDays(){ const set=new Set(Object.keys(D.act||{})); for(const ss of (D.sessions||[])) for(const x of (ss.solves||[])) if(x[2]) set.add(dayKeyOf(x[2]*1000)); return [...set]; }
// progress
let learnGroup=GROUPS.includes(D.prefs.learnGroup)?D.prefs.learnGroup:'CLL', learnFilter=D.prefs.learnFilter||'All';
function renderProgress(){ renderStart();
  const learned = CASES.filter(c=>isOn(status(c.id))).length;
  { const prev = +($('#overall b')||{}).textContent; $('#overall').innerHTML = `<b>${learned}</b> / ${CASES.length} learned`; if (prev && learned > prev){ const b = $('#overall b'); requestAnimationFrame(()=>{ b.classList.add('bump'); setTimeout(()=>b.classList.remove('bump'), 320); }); } }
  const sk = CubeLab.streak(); $('#progtxt').textContent = (sk.n ? `${sk.n}-day streak · ` : '') + `${CASES.filter(c=>status(c.id)==='learning').length} learning`; $('#progtxt').title = sk.n ? (sk.today ? 'Days in a row with practice on either puzzle.' : 'Practice today to keep your streak going.') : '';
  renderNext();
  { const gs = [$('#groups'), $('#prog')], old = gs.map(barsOf); queueMicrotask(()=>gs.forEach((g,i)=>growBars(g, old[i]))); }
  $('#groups').innerHTML = GROUPS.map(g=>{ const cs=CASES.filter(c=>c.g===g), n=cs.length, a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<button class="gsum" data-g="${g}" aria-pressed="${g===learnGroup}" title="${a}/${n} learned, ${mOf(cs)} mastered, ${b} learning"><strong>${g}</strong><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div><span>${a}/${n}${n>99 ? '' : ' learned'}</span></button>`; }).join('');
  $('#prog').innerHTML = `<span class="label psethead">${esc(learnGroup)} sets</span>` + SETS.filter(s=>CASES.some(c=>c.g===learnGroup&&c.set===s)).map(set=>{ const cs=CASES.filter(c=>c.g===learnGroup&&c.set===set), n=cs.length;
    const a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<div class="pset"><span>${SET_NAME[set]||set}<i>${a}/${n}</i></span><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div></div>`; }).join('');
}
