// ---- what to work on next ----
// With 4+ cases in progress and one not solid yet, practice that one (least-timed, then weakest).
// Otherwise learn a new case: ones built from algs you know first, then sets you've started, then the usual order.
let nxNew = false;
const XSETS = () => [
  {box:'#gLEG', pref:'leg', g:'LEG-1', name:'LEG-1', need:['EG-1'], why:'You know EG-1', what:'43 algs: the EG-1 cases held with the bottom bar on the left, so you never turn the bottom first.'},
  {box:'#gTCLL', pref:'tcll', g:'TCLL+', name:'TCLL+ and TCLL-', need:['CLL','EG-1','EG-2'], why:'You know CLL, EG-1 and EG-2', what:'86 algs for when the bottom layer is done but one corner is twisted in place.'}];
function nextPick(){ const cs = CASES.filter(c=>c.g===learnGroup), st = c => status(c.id);
  // a "set" for finishing what you started
  const unit = c => c.set, unitName = c => `${SET_NAME[c.set]||c.set} set`;
  const learning = cs.filter(c=>st(c)==='learning');
  // CLL and EG: sets in the order Learn lists them (Sune, Anti-Sune, Pi, H, U, T, L, Oriented), cases in number order; the rest: their usual order
  const SO = ['Sune','Anti-Sune','Pi','H','U','T','L','O'], so = c => { const i = SO.indexOf(c.set); return i < 0 ? 99 : i; };
  const bySet = ['CLL','EG-1','EG-2'].includes(learnGroup);
  const order = c => bySet ? [so(c), CASES.indexOf(c)] : [learnRank(c), 0];
  // keep going in the set you touched last (the latest status change), not any set with one stray case marked
  const when = c => (D.stamp && D.stamp['status:'+c.id]) || 0;
  let cur = null, curT = 0; for (const c of cs) if (st(c)!=='new' && when(c) > curT){ curT = when(c); cur = unit(c); }
  const fresh = cs.filter(c=>st(c)==='new').map(c=>({c, k:[unit(c)===cur?0:1, ...order(c)]}))
    .sort((x,y)=>x.k[0]-y.k[0] || x.k[1]-y.k[1] || x.k[2]-y.k[2]);
  // a case whose alg is mostly algs you know is quick to learn, so those come first, then the set you're in, then the usual order
  const learns = fresh.map((x, r) => { const c = x.c, k = AlgParts.knownCov(algOf(c), AlgParts.known('2', c.id)), n = AlgParts.near(algOf(c), '2', c.id), nr = n && n.cov*.85 > k.cov ? n : null, sim = nr ? nr.cov*.85 : k.names.length ? k.cov : 0;
      return {c, s:.6*sim + (x.k[0]===0 ? .12 : 0) - r*.0005, why: sim >= .3 ? (nr ? AlgParts.nearText(nr, true) : sim >= .99 && k.names.length===1 ? `Same as your ${k.names[0]}` : `Uses your ${k.names.slice(0,2).join(' and ')}`) : x.k[0]===0 ? `Next in the ${unitName(c)} you're working on` : 'Next in the suggested order'}; })
    .sort((a,b)=>b.s-a.s).slice(0, 3), learn = learns[0] || null;
  const tries = c => (D.times[c.id]||[]).length + (D.recog[c.id]||[]).length;
  const prac = learning.map(c=>({c, nd:need(c), n:tries(c)})).sort((x,y)=>(x.n<5?0:1)-(y.n<5?0:1) || (y.nd.score||0)-(x.nd.score||0))[0];
  const practice = prac && learning.length >= 4 && (prac.n < 5 || prac.nd.tier !== 'strong')
    ? {c:prac.c, why: prac.n < 5 ? (prac.n ? `Only ${prac.n} timed so far` : 'Not timed yet') : prac.nd.tier==='weak' ? `Weak spot: ${prac.nd.why}` : 'Your slowest case in progress'} : null;
  return {learn, learns, practice, nLearning: learning.length}; }
// a learned case you haven't practiced for a while comes back as a quick review. Timing it, flashcards, Attack and
// marking it learned all count as practice, and so does saying you still know it
const REVIEW_MS = 21*864e5;
const practicedAt = c => { let t = 0; for (const id of [c.id]) t = Math.max(t, (D.rev||{})[id]||0, ...['status','times','cstat','recog','cards'].map(f=>(D.stamp||{})[f+':'+id]||0)); return t; };
function renderNext(){ const box=$('#nextUp'); if(!box) return; const p = nextPick();
  const atkBest = () => { let b = null; for (const [k, a] of Object.entries(D.atk||{})){ if (k.split('|')[0]!==learnGroup || !a.length) continue; const n = a[a.length-1][1], t = Math.min(...a.map(x=>x[0])); if (!b || n > b.n || (n===b.n && t < b.t)) b = {n, t}; }
    if (!b) return ''; const f = b.t<60 ? b.t.toFixed(2) : Math.floor(b.t/60)+':'+(b.t%60).toFixed(2).padStart(5,'0'); return `<span class="stats" title="Your best Attack time in the Case timer">Attack best ${f} · ${b.n} algs</span>`; };
  const head = t => `<div class="row" style="justify-content:space-between"><span class="label">${t}</span>${atkBest()}</div>`;
  box.hidden=false;
  const row = (c, why, btns) => `<div class="nxrow">${diagBtn(c,{tag:false})}<div><b>${esc(c.full)}</b><span class="nxwhy">${esc(why)}</span><div class="alg">${algHTML(algOf(c))}</div><div class="row">${btns}<a class="btn alt sm" href="#case-${c.id}">Details</a></div></div></div>`;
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
    box.innerHTML=`${head(known===n ? esc(learnGroup)+' done' : 'Learn next')}<p class="rec">${msg}</p>${known===n ? go + extraHTML(extraNext()) : ''}${review}`; return; }
  box.innerHTML = head('Learn next in '+esc(learnGroup)) + `<div class="nxlist">${p.learns.slice(0, rv ? 2 : 3).map(x=>row(x.c, x.why, `<button class="btn sm" data-nxstart="${x.c.id}">Start learning</button>`)).join('')}</div>` + review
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
const LEARN_SETS=['Sune','Anti-Sune','Pi','H','U','T','L','O','OLL','PBL'], learnRank=c=>LEARN_SETS.indexOf(c.set)*1000+CASES.indexOf(c);
// progress
let learnGroup=GROUPS.includes(D.prefs.learnGroup)?D.prefs.learnGroup:'CLL', learnFilter=D.prefs.learnFilter||'All';
function renderProgress(){ renderStart();
  const learned = CASES.filter(c=>isOn(status(c.id))).length;
  { const prev = +($('#overall b')||{}).textContent; $('#overall').innerHTML = `<b>${learned}</b> / ${CASES.length} learned`; if (prev && learned > prev){ const b = $('#overall b'); requestAnimationFrame(()=>{ b.classList.add('bump'); setTimeout(()=>b.classList.remove('bump'), 320); }); } }
  const sk = CubeLab.streak(); $('#progtxt').textContent = (sk.n ? `${sk.n}-day streak · ` : '') + `${CASES.filter(c=>status(c.id)==='learning').length} learning`; $('#progtxt').title = sk.n ? (sk.today ? 'Days in a row with practice on either puzzle.' : 'Practice today to keep your streak going.') : '';
  { const gs = [$('#groups'), $('#prog')], old = gs.map(barsOf); queueMicrotask(()=>gs.forEach((g,i)=>growBars(g, old[i]))); }
  $('#groups').innerHTML = GROUPS.map(g=>{ const cs=CASES.filter(c=>c.g===g), n=cs.length, a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<button class="gsum" data-g="${g}" aria-pressed="${g===learnGroup}" title="${a}/${n} learned, ${mOf(cs)} mastered, ${b} learning"><strong>${g}</strong><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div><span>${a}/${n}<i class="lw${n>99 ? ' n100' : ''}"> learned</i></span></button>`; }).join('');
  renderNext();   // after the groups: it offers the next one of them
  $('#prog').innerHTML = `<span class="label psethead">${esc(learnGroup)} sets</span>` + SETS.filter(s=>CASES.some(c=>c.g===learnGroup&&c.set===s)).map(set=>{ const cs=CASES.filter(c=>c.g===learnGroup&&c.set===set), n=cs.length;
    const a=cs.filter(c=>isOn(status(c.id))).length, b=cs.filter(c=>status(c.id)==='learning').length;
    return `<div class="pset"><span>${SET_NAME[set]||set}<i>${a}/${n}</i></span><div class="bar"><i style="width:${mOf(cs)/n*100}%"></i><b style="width:${(a-mOf(cs))/n*100}%"></b><em style="width:${b/n*100}%"></em></div></div>`; }).join('');
}
