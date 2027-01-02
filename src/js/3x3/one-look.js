// ---------- One-look: see the last pair (or the OLL) and predict the next case; or time lookahead in real solves ----------
const O3 = (() => {
  const TIERS = {easy:{name:'Easy', sec:10}, medium:{name:'Medium', sec:15}, hard:{name:'Hard', sec:20}};
  // Easy / Medium / Hard: how many moves your alg for the step you track takes
  const CUT = {pair:[7,10], oll:[8,11], ocll:[7,9], sbp:[3,5]};
  // Roux: the last second-block pair goes in with one of these (each keeps the first block), as pretend cases so the round works like Pair → OLL
  const SB_INS = ["R U R'","R U' R'","R' U R","R' U' R","R U2 R'","R' U2 R","r U r'","r U' r'","r' U r","r' U' r","U R U' R'","U' R' U R","R U R' U' R U R'","R' U' R U R' U' R","r U2 r'","M' U R U' r'"]
    .map((alg,i)=>({id:'sbp-'+i, g:'SB', set:'SB', name:'Last pair', full:'Last pair: '+alg, nick:'', alg, src:'', alts:[], goal:'blk', state:Cube.apply(S0, Cube.invert(alg))}));
  const MODES_CFOP = [['oll','Pair → OLL'],['pll','OLL → PLL'],['zb','Pair → ZBLL'],['solve','Lookahead']], MODES_ROUX = [['cmll','Pair → CMLL']], MODES_ZZ = [['coll','Pair → COLL'],['zb','Pair → ZBLL']];
  const modesNow = () => isRoux() ? MODES_ROUX : isZZ() ? MODES_ZZ : MODES_CFOP, ONE = ['zb','coll'];   // ONE: no 2-look version
  let MODES = modesNow();
  const NOTE = {
    oll: a => a==='2lk' ? 'F2L is done but the last pair. Plan the insert and predict the edge shape it leaves.' : 'F2L is done but the last pair. Plan the insert and predict the OLL it leaves.',
    pll: a => a==='2lk' ? 'Edges are oriented. Predict the corner swap your corner alg leaves.' : 'An OLL case on a solved F2L. Predict the PLL your OLL alg leaves.',
    zb: () => 'The last pair goes in with the edges already oriented. Predict the ZBLL case.',
    coll: () => 'ZZ: F2L is done but the last pair, with every edge oriented. Plan the insert and predict the COLL it leaves.',
    cmll: a => 'Roux: both blocks are done but the last second-block pair. Plan the insert and predict ' + (a==='2lk' ? 'which way it leaves the top corners.' : 'the CMLL it leaves.'),
    solve: () => 'Real solves on your own cube. Tap when F2L is done, then pick each case as you reach it. It times F2L and your recognition.'};
  const sk = (id, name, test) => ({id, name, test});
  // what each round asks you to name, and how to tell which one a position is
  const ANS = {
    oll:  {cases:()=>CASES.filter(c=>c.g==='OLL'), q:'Which OLL?'},
    oll2: {cases:()=>CASES.filter(c=>c.set==='Orient edges'), skip:sk('skip-eo','Edges already oriented', eoDone), q:'Which edge shape?'},
    pll:  {cases:()=>CASES.filter(c=>c.g==='PLL'), q:'Which PLL?'},
    pll2: {cases:()=>CASES.filter(c=>c.set==='Permute corners'), skip:sk('skip-cp','Corners already solved', cpDone), q:'Which corner swap?'},
    zb:   {cases:()=>CASES.filter(c=>c.g==='ZBLL'), q:'Which ZBLL?'},
    coll: {cases:()=>CASES.filter(c=>c.g==='COLL'), skip:sk('skip-coll','COLL skip', cpDone), q:'Which COLL?'},
    cmll: {cases:()=>CASES.filter(c=>c.g==='CMLL'), skip:sk('skip-cmll','CMLL skip', s=>cmllDone(s)), q:'Which CMLL?'},
    cmll2:{cases:()=>CASES.filter(c=>c.set==='C2 orient'), skip:sk('skip-cmo','Corners already up', s=>cmoDone(s)), q:'Which corner case?'},
    // lookahead solves also ask for the steps 2-look skips over
    oc:   {cases:()=>CASES.filter(c=>c.set==='Orient corners'), skip:sk('skip-oc','Corners already oriented', ollDone), q:'Which corner case?'},
    ep:   {cases:()=>CASES.filter(c=>c.set==='Permute edges'), skip:sk('skip-ep','Already solved', fullDone), q:'Which edge swap?'}};
  const SKIP_ALL = {oll:sk('skip-oll','OLL skip', ollDone), pll:sk('skip-pll','PLL skip', fullDone)};
  const nameOf = id => BYID[id] ? BYID[id].full : (Object.values(ANS).map(a=>a.skip).concat(Object.values(SKIP_ALL)).find(x=>x && x.id===id)||{name:id}).name;
  function classify(s, k){ s = recolor(s); const A = ANS[k]; if (A.skip && A.skip.test(s)) return A.skip.id;
    const c = A.cases().find(c=>preFor(s, c.alg, c.goal)!==null); return c ? c.id : null; }

  let mode, algs, diff, from, stF, view, ol = null, raf = 0;
  function load(){ const p = D.prefs;
    MODES = modesNow();
    mode = ['oll','pll','zb','solve'].includes(p.o3Mode) ? p.o3Mode : 'oll'; if (mode==='zb' && !zbOn()) mode = 'oll'; if (isRoux()) mode = 'cmll'; if (isZZ()) mode = p.o3Mode==='zb' && zbOn() ? 'zb' : 'coll';
    algs = p.o3Algs==='2lk' ? '2lk' : 'full'; diff = ['easy','medium','hard','mixed'].includes(p.o3Diff) ? p.o3Diff : 'mixed';
    from = p.o3Start==='scr' ? 'scr' : 'cross'; stF = p.o3St ? stParse(p.o3St) : 'all';
    view = ['scramble','net','3d'].includes(p.o3View) ? p.o3View : 'scramble'; }
  load();
  const store = () => { if (!D.ol || typeof D.ol!=='object') D.ol = {n:0, c:0}; return D.ol; };
  const kindOf = () => mode==='coll' ? mode : mode==='solve' ? 'solve' : mode==='zb' ? 'zb' : mode + (algs==='2lk' ? '2' : '');
  const savePrefs = () => { Object.assign(D.prefs, {o3Mode:mode==='cmll' || (mode==='coll' && D.prefs.o3Mode!=='zb') ? (D.prefs.o3Mode || 'oll') : mode==='coll' ? 'oll' : mode, o3Algs:algs, o3Diff:diff, o3Start:from, o3St:stF, o3View:view}); save(); };

  // ---- options ----
  function renderOpts(){ const two = algs==='2lk' && !ONE.includes(mode);
    $('#o3Mode').innerHTML = MODES.filter(([v])=>v!=='zb' || zbOn()).map(([v,l])=>`<button aria-pressed="${mode===v}" data-o3m="${v}">${l}</button>`).join('');
    $('#o3ModeNote').textContent = NOTE[mode](algs);
    $('#o3AlgsBox').hidden = ONE.includes(mode); $('#o3Algs').innerHTML = [['full','Full'],['2lk','2-look']].map(([v,l])=>`<button aria-pressed="${algs===v}" data-o3a="${v}">${l}</button>`).join('');
    $('#o3DiffBox').hidden = mode==='solve'; $('#o3DiffLabel').textContent = timeOnly() ? 'Time' : 'Difficulty'; $('#o3Diff').innerHTML = Object.entries(DIFF_LBL()).map(([v,l])=>`<button aria-pressed="${diff===v}" data-o3d="${v}">${l}</button>`).join('');
    $('#o3DiffNote').textContent = mode==='cmll' ? 'Goes by how many moves the last-pair insert takes. Easy gives 10 seconds, Medium 15, Hard 20.' : mode==='pll' ? 'How long you get to look before the cube hides. Mixed changes it each round.' : 'Goes by how many moves your F2L alg takes. Easy gives 10 seconds, Medium 15, Hard 20.';
    $('#o3StartBox').hidden = mode!=='solve'; $('#o3Start').innerHTML = [['cross','Cross solved'],['scr','Scramble']].map(([v,l])=>`<button aria-pressed="${from===v}" data-o3s="${v}">${l}</button>`).join('');
    $('#o3StBox').hidden = mode==='solve' || two; $('#o3StLabel').textContent = mode==='cmll' ? 'CMLL cases to include' : mode==='coll' ? 'COLL cases to include' : mode==='pll' ? 'OLL cases to start from' : mode==='zb' ? 'ZBLL cases to include' : 'OLL cases to include';
    $('#o3St').innerHTML = stChipsHTML(stF, 'o3st');
    $('#o3Summary').textContent = [MODES.find(x=>x[0]===mode)[1], two ? '2-look' : '', mode==='solve' ? (from==='cross' ? 'Cross solved' : 'Scramble') : DIFF_LBL()[diff], mode==='solve' || two || stF==='all' ? '' : stLabel(stF)].filter(Boolean).join(' · '); }
  const changed = () => { savePrefs(); renderOpts(); stop(); ol = null; render(); stats(); };
  $('#o3Mode').addEventListener('click', e=>{ const b = e.target.closest('[data-o3m]'); if (b){ mode = b.dataset.o3m; changed(); } });
  $('#o3Algs').addEventListener('click', e=>{ const b = e.target.closest('[data-o3a]'); if (b){ algs = b.dataset.o3a; changed(); } });
  $('#o3Diff').addEventListener('click', e=>{ const b = e.target.closest('[data-o3d]'); if (b){ diff = b.dataset.o3d; changed(); } });
  $('#o3Start').addEventListener('click', e=>{ const b = e.target.closest('[data-o3s]'); if (b){ from = b.dataset.o3s; changed(); } });
  $('#o3St').addEventListener('click', e=>{ const b = e.target.closest('[data-o3st]'); if (b){ stF = stToggle(stF, b.dataset.o3st); changed(); } });

  // ---- building a round ----
  const tierOf = (n, cut) => n <= cut[0] ? 'easy' : n <= cut[1] ? 'medium' : 'hard';
  // OLL → PLL has no move-based tiers: you just pick how long you get (Easy/Medium/Hard keep their 10/15/20s)
  const timeOnly = () => mode==='pll';
  const DIFF_LBL = () => timeOnly() ? {easy:'10s', medium:'15s', hard:'20s', mixed:'Mixed'} : {easy:'Easy', medium:'Medium', hard:'Hard', mixed:'Mixed'};
  // Mixed: Easy, Medium or Hard at random, every round
  const pickTier = () => diff==='mixed' ? pickOne(['easy','medium','hard']) : diff;
  const lenMine = c => moveCount(fitAlg(c, algOf(c)));
  function byTier(list, cut, tier){ const l = list.filter(c=>tierOf(lenMine(c), cut)===tier); return l.length ? l : list; }
  function pickMissed(list){ const miss = store().miss || {}, w = list.map(c=>1 + 2*(miss[c.id]||0)); let t = Math.random()*w.reduce((a,b)=>a+b,0);
    for (let i=0; i<list.length; i++){ t -= w[i]; if (t < 0) return list[i]; } return list[list.length-1]; }
  // undo case c's alg from a position where c's step is done; centers go back home so the scramble works.
  // Returns null when your alg doesn't solve the result (rare: algs that rotate the cube)
  function setupFrom(base, c){ const st = Cube.apply(undoOnto(base, fitAlg(c, algOf(c))), pickOne(AUF));
    return preFor(st, algOf(c), c.goal)!==null ? st : null; }
  // where each listed alg for case c (plus your own, if you typed one) leaves the next step
  function outcomes(st, c, k){ const list = algList(c).map(a=>({n:a.n, alg:a.alg}));
    if (!list.some(a=>a.alg===algOf(c))) list.unshift({n:0, alg:algOf(c)});
    return list.map(a=>{ const pre = preFor(st, a.alg, c.goal); if (pre===null) return null;
      return {n:a.n, alg:a.alg, mine:a.alg===algOf(c), id:classify(Cube.apply(Cube.apply(st, pre), a.alg), k)}; }).filter(x=>x && x.id); }
  function newPredict(k){
    const tier = pickTier(), pair = k==='oll' || k==='oll2' || k==='zb' || k==='coll', A = ANS[k];
    if (k==='cmll' || k==='cmll2') for (let tries=0; tries<12; tries++){ const targets = k==='cmll2' ? A.cases() : A.cases().filter(c=>stPass(c.id, stF)); if (!targets.length) return null;
      const from_ = pickOne(byTier(SB_INS, CUT.sbp, tier)), base = Math.random() < 1/12 ? (k==='cmll2' ? variant(pickOne(CASES.filter(c=>c.set==='C2 permute'))) : lseVariantSolved()) : variant(pickMissed(targets)), st = setupFrom(base, from_); if (!st) continue;
      const outs = outcomes(st, from_, k), mine = outs.find(o=>o.mine); if (!mine) continue;
      return {k, tier, st, from:from_, outs, ids:[...new Set(outs.map(o=>o.id))], right:mine.id, cm: cnOn() ? pickOne(CN_MAPS) : CN_MAPS[0]}; }
    for (let tries=0; tries<12; tries++){
      let from_, base;
      if (pair){
        let targets = A.cases(); if (k!=='oll2') targets = targets.filter(c=>stPass(c.id, stF)); if (!targets.length) return null;
        from_ = pickOne(byTier(CASES.filter(c=>isZZ() ? c.goal==='zf' : c.g==='F2L'), CUT.pair, tier));   // ZZ: pairs whose pieces aren't stuck in another slot
        base = k==='oll2' && Math.random() < 1/8 ? variant(pickOne(CASES.filter(c=>c.set==='Orient corners'))) : k==='coll' && Math.random() < 1/12 ? variant(pickOne(EPS())) : variant(pickMissed(targets));
      } else if (k==='pll'){
        const starts = CASES.filter(c=>c.g==='OLL' && stPass(c.id, stF)); if (!starts.length) return null;
        from_ = pickOne(timeOnly() ? starts : byTier(starts, CUT.oll, tier)); base = variant(pickMissed(A.cases()));
      } else { // pll2: orient the corners, then which corner swap
        from_ = pickOne(timeOnly() ? CASES.filter(c=>c.set==='Orient corners') : byTier(CASES.filter(c=>c.set==='Orient corners'), CUT.ocll, tier));
        base = Math.random() < 1/6 ? variant(pickOne(CASES.filter(c=>c.set==='Permute edges'))) : variant(pickMissed(A.cases()));
      }
      const st = setupFrom(base, from_); if (!st) continue;
      const outs = outcomes(st, from_, k), mine = outs.find(o=>o.mine); if (!mine) continue;
      return {k, tier, st, from:from_, outs, ids:[...new Set(outs.map(o=>o.id))], right:mine.id, cm: cnOn() ? pickOne(CN_MAPS) : CN_MAPS[0]};
    }
    return null; }
  // lookahead start: cross solved, the four pairs and the last layer mixed up by undoing real F2L algs
  function crossState(){ const f2ls = CASES.filter(c=>c.g==='F2L');
    for (let tries=0; tries<20; tries++){ let s = undoSteps(S0, [pickOne(PLLS()).alg, pickOne(OLLS()).alg]);
      // mix up each slot in turn: turn the cube so that slot is front-right, undo an F2L alg there, turn back
      for (const y of ['', 'y', 'y2', "y'"]){ if (y) s = recolor(Cube.apply(s, y)); s = undoOnto(s, pickOne(f2ls).alg); if (y) s = recolor(Cube.apply(s, Cube.invert(y))); s = Cube.apply(s, pickOne(AUF)); }
      const cross = [28,30,32,34].every(i=>s[i]==='D') && [1,2,4,5].every(f=>s[f*9+7]===s[f*9+4]);
      if (cross && !f2lSolved(s)) return s; }
    return Cube.apply(S0, "R U R' U' F' U' F"); }
  const LOOKS = {full:['oll','pll'], '2lk':['oll2','oc','pll2','ep']};

  function start(){ stop(); const k = kindOf(), my = {};
    if (k==='solve'){
      ol = Object.assign(my, {k, phase:'ready', looks:LOOKS[algs].slice(), li:0, rec:[], picks:[], scr:null, cm: cnOn() && from==='cross' ? pickOne(CN_MAPS) : CN_MAPS[0]});
      (from==='cross' ? Scr.forState(crossState()) : Scr.random()).then(scr=>{ if (ol!==my) return; my.scr = scr || ''; render(); });
      render(); return; }
    const r = newPredict(k);
    if (!r){ ol = null; $('#o3Stage').innerHTML = `<p class="lede" style="text-align:center">No cases match. Mark some as Learning in the Learn tab, or change Cases to include in Options.</p><button class="btn" id="o3Go">Try again</button>`; return; }
    ol = Object.assign(my, r, {t0:0, armed:false, done:false, scr:null, pickSet:null, pickSub:null, limit:TIERS[r.tier].sec*1000, fresh3d:true});
    Scr.forState(r.st).then(scr=>{ if (ol!==my) return; my.scr = scr || ''; document.querySelectorAll('#o3Stage .o3Scr').forEach(el=>el.textContent = my.scr || 'Couldn\'t build a scramble. Use the net or 3D view.'); const b = $('#o3Arm'); if (b && view==='scramble') b.disabled = !my.scr; });
    render(); }

  // ---- drawing ----
  const holdLine = cm => `${cap(CNAME[cm.U])} on top, ${CNAME[cm.F]} in front.`;
  const viewSeg = () => `<div class="row" style="justify-content:space-between"><span class="label">Show the cube as</span><div class="seg" role="group" aria-label="How to show the cube">${[['scramble','Scramble'],['net','Net'],['3d','3D']].map(([v,l])=>`<button aria-pressed="${view===v}" data-o3v="${v}">${l}</button>`).join('')}</div></div>`;
  const preStart = () => ol && !ol.armed && !ol.done;
  const shownNow = () => preStart() ? Array(54).fill('X') : ol.st.map(v=>ol.cm[v]);
  function cubeHTML(){ const shown = shownNow(), scr = ol.scr===null ? 'Building a scramble…' : (ol.scr || 'Couldn\'t build a scramble. Use the net or 3D view.');
    const what = ol.k==='cmll' || ol.k==='cmll2' ? 'Both blocks are done but the last pair on the right.' : ol.k==='pll' || ol.k==='pll2' ? 'F2L is solved; the top is the case.' : 'The last pair goes in the front-right slot.';
    if (view==='scramble') return `<div class="olscrbox"><span class="label">${holdLine(ol.cm).replace(/\.$/, '')}</span><div class="scramble o3Scr">${esc(scr)}</div><span class="stats">${what}</span></div>${ol.done ? `<div class="netwrap">${netSVG(shown)}</div>` : ''}`;
    if (view==='net') return `<div class="netwrap"${preStart() ? ' style="opacity:.55"' : ''}>${netSVG(shown)}</div><p class="stats" style="text-align:center">${cap(CNAME[ol.cm.U])} on top, ${CNAME[ol.cm.F]} in front. ${what}</p>`;
    return `<div class="stage3d" id="o33d" aria-label="3D cube, drag to turn it"></div><p class="stats" style="text-align:center">Drag to turn it. ${what}</p>`; }
  const caseBtn = o => `<button data-o3p="${o.id}">${topSVG(o, o.state, {arrows:[]})}<span>${esc(o.name)}</span></button>`;
  const skipBtn = x => `<button data-o3p="${x.id}"><span style="font-family:var(--f-body);padding:18px 2px">${esc(x.name)}</span></button>`;
  // the answer picker: sets first when there are many cases
  function picker(k, st, withSkip){ const A = ANS[k], all = A.cases(), skip = A.skip || (withSkip ? SKIP_ALL[k] : null);
    let h = `<span class="label">${A.q}</span>`;
    if (k==='pll') return h + `<div class="names">${GSETS.PLL.map(s=>`<div class="nrow"><span class="label">${esc(SET_SHORT[s]||s)}</span><div class="nbtns">${all.filter(x=>x.set===s).map(o=>`<button data-o3p="${o.id}">${esc(o.name)}</button>`).join('')}</div></div>`).join('')}${skip ? `<div class="nrow"><div class="nbtns"><button data-o3p="${skip.id}">${esc(skip.name)}</button></div></div>` : ''}</div>`;
    if (all.length <= 8) return h + `<div class="pick">${all.map(caseBtn).join('')}${skip ? skipBtn(skip) : ''}</div>`;
    const sets = [...new Set(all.map(x=>x.set))];
    h += `<div class="chips">${sets.map(s=>`<button class="chip" aria-pressed="${s===st.pickSet}" data-o3ps="${esc(s)}">${esc(k==='zb' ? s.replace('ZBLL ','') : SET_SHORT[s]||s)}</button>`).join('')}${skip ? `<button class="chip" data-o3p="${skip.id}">${esc(skip.name)}</button>` : ''}</div>`;
    if (!st.pickSet) return h;
    let inSet = all.filter(x=>x.set===st.pickSet);
    if (k==='zb'){ const subs = [...new Set(inSet.map(x=>x.sub))];
      h += `<span class="label">Which corner group?</span><div class="pick">${subs.map(n=>{ const o = inSet.find(x=>x.sub===n); return `<button data-o3sub="${n}" aria-pressed="${n===st.pickSub}">${topSVG(o, o.state, {mode:'coll', arrows:[]})}<span>Group ${n+1}</span></button>`; }).join('')}</div>`;
      if (st.pickSub===null) return h; inSet = inSet.filter(x=>x.sub===st.pickSub); }
    return h + `<div class="pick">${inSet.map(caseBtn).join('')}</div>`; }
  // start screen: a picture of where each round starts, what to do, and one clear button
  const INTRO_PIC = {pair:"R U' R'", ll:"R U2 R' U' R U' R'", solve:"R U F' L2 B D' R2 U' F"};
  function intro(){ const k = kindOf(), pic = k==='solve' ? 'solve' : mode==='pll' ? 'll' : 'pair';
    const title = MODES.find(x=>x[0]===mode)[1] + (algs==='2lk' && !ONE.includes(mode) ? ' (2-look)' : '');
    const sub = k==='solve' ? (from==='cross' ? 'Starts from a solved cross' : 'Starts from a full scramble') : `${diff==='mixed' ? '10 to 20' : TIERS[diff].sec} seconds a round`;
    return `<div class="o3intro"><div class="o3pic" aria-hidden="true">${isoSVG(null, Cube.apply(S0, INTRO_PIC[pic]), {mode:'all'})}</div>
      <h2>${esc(title)}</h2><p class="lede">${NOTE[mode](algs)}</p><span class="stats">${sub} · ${k==='solve' ? 'change it in Options' : (timeOnly() ? 'set by Time in Options' : 'set by Difficulty in Options')}</span>
      <button class="btn" id="o3Go">${k==='solve' ? 'Start a solve' : 'Start a round'}</button><span class="stats o3key">or press space</span></div>`; }
  // this session: rounds answered, right, skipped. Shown after End; starting again from the intro resets it
  let sess = {n:0, c:0, s:0};
  const sessHTML = () => !sess.n && !sess.s ? '' : `<div class="olsess"><span class="label">Session</span><b>${sess.c}/${sess.n} correct${sess.n ? ` (${Math.round(sess.c/sess.n*100)}%)` : ''}</b>${sess.s ? `<span class="stats">${sess.s} skipped</span>` : ''}</div>`;
  const ctl = skip => `<div class="olctl">${skip ? '<button class="linkbtn" data-o3x="skip">Skip</button>' : ''}<button class="linkbtn" data-o3x="end">End</button></div>`;
  function begin(){ if (!ol) sess = {n:0, c:0, s:0}; start(); }
  // Skip and End show the answer (counted as skipped, not right or wrong), then Continue or Home
  function reveal(how){ if (!ol || ol.done || ol.k==='solve') return false; ol.done = true; ol.answer = null; ol.revealed = how; ol.gone = false; ol.tEnd = performance.now(); stop(); sess.s++; render(); return true; }
  function home(){ stop(); ol = null; render(); }
  function end(){ if (!reveal('end')) home(); }
  function skip(){ if (!ol || ol.k==='solve') return; if (ol.done) return start(); reveal('skip'); }
  function render(){ const box = $('#o3Stage'); if (!box) return;
    if (!ol){ box.innerHTML = sessHTML() + intro(); return; }
    if (ol.k==='solve') return renderSolve(box);
    // left column: the cube (hidden once time is up); right column: timer, answers, result
    const L = viewSeg() + `<div class="olcube">${cubeHTML()}</div>`;
    const grid = R => `<div class="olgrid${ol.gone && !ol.done ? ' gone' : ''}" id="o3Grid"><div class="olL">${L}</div><div class="olR">${R}</div></div>`;
    if (!ol.armed && !ol.done){ box.innerHTML = grid(`${view==='scramble' ? '' : '<p class="lede" style="text-align:center">The cube appears when you tap Start, and the clock starts with it.</p>'}<div class="olgo"><button class="btn" id="o3Arm" ${view!=='scramble' || ol.scr ? '' : 'disabled'}>${view==='scramble' ? 'Scrambled, start' : 'Start'} the ${ol.limit/1000}s</button></div><span class="stats kbhint" style="text-align:center">or press space</span>${ctl(true).replace('olctl','olctl mid')}`); mount3d(); return; }
    let h = `<div class="countbar" id="o3Bar"><i></i></div><div class="row" style="justify-content:space-between"><span class="stats">${timeOnly() ? '' : `<b>${TIERS[ol.tier].name}</b> · `}<span id="o3Sec"></span></span>${ol.done ? '' : ctl(true)}</div>`;
    if (!ol.done) h += picker(ol.k, ol);
    else { const shown = !!ol.revealed, ok = !shown && ol.ids.includes(ol.answer), right = ok ? ol.answer : ol.right, rc = BYID[right], f = ol.from;
      const mine = ol.outs.find(o=>o.mine), others = ol.outs.filter(o=>!o.mine && o.id!==mine.id);
      const step = ol.k==='cmll' || ol.k==='cmll2' ? 'last-pair' : ol.k==='pll' || ol.k==='pll2' ? (ol.k==='pll' ? 'OLL' : 'corner') : 'F2L';
      h += `<div class="verdict ${shown ? '' : ok?'ok':'no'}">${shown ? (ol.revealed==='end' ? 'Ended' : 'Skipped') : ok ? 'Correct' : 'Not quite'}</div>
        <div class="result">${rc ? diagBtn(rc) : ''}<div><span class="label">${ok ? 'You called it' : 'It was'}</span><h2>${esc(nameOf(right))}</h2>${rc ? `<div class="alg">${algHTML(algOf(rc))}</div>` : ''}
        <span class="stats">${esc(f.full)}, your ${step} alg: <span class="mono">${esc(fitAlg(f, mine.alg))}</span> leaves ${esc(nameOf(mine.id))}.</span>
        ${others.length ? `<span class="stats">${others.map(o=>`Alg ${o.n} (<span class="mono">${esc(o.alg)}</span>) leaves ${esc(nameOf(o.id))}`).join('; ')}, which also counts.</span>` : ''}
        ${ok || shown ? '' : `<span class="stats">You picked ${esc(nameOf(ol.answer))}.</span>`}</div></div>
        ${rc ? statusSeg(rc) : ''}<div class="olgo">${ol.revealed==='end' ? '<button class="btn" data-o3x="home">Home</button><button class="btn alt" id="o3Go">Continue</button>' : `<button class="btn" id="o3Go">${shown ? 'Continue' : 'Next round'}</button><button class="btn alt" data-o3x="home">Home</button>`}</div>`; }
    box.innerHTML = grid(h); mount3d();
    if (!ol.done) count(); else { const b = $('#o3Bar'); b.firstChild.style.transform = 'scaleX(0)'; $('#o3Sec').textContent = ol.armed ? 'Took '+((ol.tEnd-ol.t0)/1000).toFixed(1)+'s' : ''; } }
  function mount3d(){ const b = $('#o33d'); if (!b || !ol) return; if (preStart()){ Cube3D.mount(b, shownNow(), true, true, false); return; } Cube3D.mount(b, shownNow(), ol.fresh3d, true, true); ol.fresh3d = false; }
  function count(){ cancelAnimationFrame(raf); const f = () => { if (!ol || ol.done || !ol.armed || ol.k==='solve') return; const el = $('#o3Bar'); if (!el) return; const p = Math.min(1, (performance.now()-ol.t0)/ol.limit);
    el.firstChild.style.transform = `scaleX(${1-p})`; $('#o3Sec').textContent = p>=1 ? 'Time is up. Answer from memory.' : Math.ceil((1-p)*ol.limit/1000)+'s';
    if (p>=1){ el.classList.add('over'); ol.gone = true; const g = $('#o3Grid'); if (g) g.classList.add('gone'); } else raf = requestAnimationFrame(f); }; f(); }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  // every view waits for Start: Scramble once you've scrambled, Net and 3D show a blank cube until the clock starts
  function arm(){ if (!ol || ol.armed || ol.done || (view==='scramble' && !ol.scr)) return; ol.armed = true; ol.fresh3d = true; ol.t0 = performance.now(); render(); }
  function answer(id){ if (!ol || ol.done) return; ol.answer = id; ol.done = true; ol.tEnd = performance.now(); stop();
    const S = store(), hit = ol.ids.includes(id); touchDay(); S.n = (S.n||0)+1; if (hit) S.c = (S.c||0)+1; sess.n++; if (hit) sess.c++;
    S.by = S.by || {}; const bk = S.by[ol.k] = S.by[ol.k] || {n:0, c:0}; bk.n++; if (hit) bk.c++;
    LookTimes.add(S, (ol.tEnd-ol.t0)/1000, hit, hit ? id : ol.right, ol.k);
    S.miss = S.miss || {}; S.missN = S.missN || {};
    if (!hit){ const t = ol.right; S.miss[t] = Math.min(5, (S.miss[t]||0)+2); S.missN[t] = (S.missN[t]||0)+1; }
    else ol.ids.forEach(i=>{ if (S.miss[i]){ S.miss[i]--; if (!S.miss[i]) delete S.miss[i]; } });
    save(); stats(); render(); }

  // ---- lookahead solves (on your own cube; the app trusts your picks) ----
  const fmt = t => (t/1000).toFixed(2);
  function solveClock(){ cancelAnimationFrame(raf); const f = () => { if (!ol || ol.k!=='solve') return; const el = $('#o3Clock'); if (!el) return;
    const t0 = ol.phase==='f2l' ? ol.t0 : ol.phase==='look' ? ol.tl : null; if (t0===null) return; el.textContent = fmt(performance.now()-t0); raf = requestAnimationFrame(f); }; f(); }
  function renderSolve(box){ const ph = ol.phase, cm = ol.cm;
    const hold = from==='cross' ? `${holdLine(cm)} The ${CNAME[cm.D]} cross ends up solved on the bottom.` : 'Scramble in your usual hold, like the Solve tab';
    const lookName = k => ({oll:'OLL', pll:'PLL', oll2:'edge shape', oc:'corner case', pll2:'corner swap', ep:'edge swap'})[k];
    let h = '';
    if (ph==='ready'){ h = `<div class="olscrbox"><span class="label">${hold}</span><div class="scramble">${esc(ol.scr===null ? 'Building a scramble…' : ol.scr || 'Couldn\'t build a scramble. Tap New scramble.')}</div></div>
      <p class="lede" style="text-align:center">Solve F2L, looking ahead to the last layer as you go. Tap Start<span class="kb"> (or press space)</span> when you start.</p>
      <div class="olgo"><button class="btn alt" id="o3Go">New scramble</button><button class="btn" data-o3do="start" ${ol.scr ? '' : 'disabled'}>Start</button></div>`; }
    else if (ph==='f2l') h = `<div class="recog" id="o3Clock" style="text-align:center">0.00</div><p class="lede" style="text-align:center">Solving F2L. Tap the moment the last pair is in.</p><div class="olgo"><button class="btn" data-o3do="f2l">F2L done</button></div>`;
    else if (ph==='look'){ const k = ol.looks[ol.li]; h = `<div class="row" style="justify-content:space-between"><span class="stats">F2L ${fmt(ol.f2l)}s</span><span class="stats">Recognizing the ${lookName(k)}</span></div><div class="recog" id="o3Clock" style="text-align:center">0.00</div>${picker(k, ol, true)}`; }
    else if (ph==='exec'){ const k = ol.looks[ol.li]; h = `<p class="lede" style="text-align:center">Do your ${lookName(ol.looks[ol.li-1])} alg, then tap Done<span class="kb"> (or press space)</span>. The clock for the ${lookName(k)} starts then.</p><div class="olgo"><button class="btn" data-o3do="exec">Done</button></div>`; }
    else { const tot = ol.rec.reduce((a,b)=>a+b,0);
      h = `<div class="verdict ok">Solve logged</div><div class="olist">${[['F2L', ol.f2l, '']].concat(ol.looks.map((k,i)=>[`See the ${lookName(k)}`, ol.rec[i], nameOf(ol.picks[i])])).map(([l,t,n])=>`<div class="oitem"><div><b>${l}: ${fmt(t)}s</b>${n ? `<span class="stats">${esc(n)}</span>` : ''}</div></div>`).join('')}</div>
        <p class="stats" style="text-align:center">Recognition total ${fmt(tot)}s. Under about 1 second per case means you saw it coming during F2L.</p><div class="olgo"><button class="btn" id="o3Go">Next solve</button></div>`; }
    if (ph==='f2l' || ph==='look' || ph==='exec') h = `<div class="olctl"><button class="linkbtn" data-o3x="end">End, don't save</button></div>` + h;
    box.innerHTML = h; if (ph==='f2l' || ph==='look') solveClock(); }
  function solveStep(what){ if (!ol || ol.k!=='solve') return; const now = performance.now();
    if (what==='start' && ol.phase==='ready' && ol.scr){ ol.phase = 'f2l'; ol.t0 = now; }
    else if (what==='f2l' && ol.phase==='f2l'){ ol.f2l = now-ol.t0; ol.phase = 'look'; ol.tl = now; ol.pickSet = null; ol.pickSub = null; }
    else if (what==='exec' && ol.phase==='exec'){ ol.phase = 'look'; ol.tl = now; ol.pickSet = null; ol.pickSub = null; }
    else return;
    render(); }
  function solvePick(id){ if (ol.phase!=='look') return; ol.rec.push(performance.now()-ol.tl); ol.picks.push(id); ol.li++;
    if (ol.li < ol.looks.length){ ol.phase = 'exec'; render(); return; }
    ol.phase = 'done'; stop(); touchDay(); const S = store(); S.hon = (S.hon||[]).concat([[+(ol.f2l/1000).toFixed(2), +(ol.rec.reduce((a,b)=>a+b,0)/ol.rec.length/1000).toFixed(2), ol.rec.length, Math.round(Date.now()/1000)]]).slice(-100);
    save(); stats(); render(); }

  $('#o3Stage').addEventListener('click', e=>{
    if (e.target.closest('#o3Go')){ begin(); return; }
    if (e.target.closest('#o3Arm')){ arm(); return; }
    const x = e.target.closest('[data-o3x]'); if (x){ const a = x.dataset.o3x; if (a==='skip') skip(); else if (a==='home') home(); else end(); return; }
    const d = e.target.closest('[data-o3do]'); if (d){ solveStep(d.dataset.o3do); return; }
    const v = e.target.closest('[data-o3v]'); if (v){ view = v.dataset.o3v; savePrefs(); render(); return; }
    const ps = e.target.closest('[data-o3ps]'); if (ps && ol){ ol.pickSet = ps.dataset.o3ps; ol.pickSub = null; render(); return; }
    const sb = e.target.closest('[data-o3sub]'); if (sb && ol){ ol.pickSub = +sb.dataset.o3sub; render(); return; }
    const p = e.target.closest('[data-o3p]'); if (p && ol){ if (ol.k==='solve') solvePick(p.dataset.o3p); else answer(p.dataset.o3p); } });
  document.addEventListener('keydown', e=>{ if ($('#v-onelook').hidden || !$('#sheet').hidden || e.target.matches('input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.code!=='Space' && e.key!=='Escape')) return;
    if (e.key==='Escape'){ if (ol){ e.preventDefault(); end(); } return; }
    e.preventDefault(); const a = document.activeElement; if (a && a!==document.body && a.blur) a.blur();
    if (!ol) return begin();
    if (ol.k==='solve'){ if (ol.phase==='ready') solveStep('start'); else if (ol.phase==='f2l') solveStep('f2l'); else if (ol.phase==='exec') solveStep('exec'); else if (ol.phase==='done') start(); return; }
    if (!ol.armed) arm(); else if (ol.done) start(); });

  // ---- stats ----
  const NAMES = {oll:'Pair → OLL', oll2:'Pair → edges', pll:'OLL → PLL', pll2:'Corners → swap', zb:'Pair → ZBLL', coll:'Pair → COLL', cmll:'Pair → CMLL', cmll2:'Pair → top corners'};
  // what this method has: the counts and misses of the others wait until you switch back
  const mine = k => MODES.some(([m])=>m===k || m+'2'===k);
  function times(){ LookTimes.draw({box:$('#o3Times'), store, solves:mode==='solve' ? 'hon' : '', at:3, start:'F2L', kind:kindOf(), name:nameOf, kindOf:(S, x)=>(S.by||{})[x[4]], save, redraw:stats, toast:Toast.show}); }
  function stats(){ times(); const S = store(), by = S.by || {}, pc = x => `${x.c}/${x.n} (${Math.round(x.c/x.n*100)}%)`;
    let t = '';
    if (mode==='solve'){ const h = (S.hon||[]).slice(-12), m = i => h.reduce((a,x)=>a+x[i],0)/h.length;
      t = h.length ? `Last ${h.length} lookahead solve${h.length>1?'s':''}: F2L ${m(0).toFixed(2)}s · ${m(1).toFixed(2)}s to recognize each case` : ''; }
    else { const parts = Object.keys(NAMES).filter(k=>mine(k) && by[k] && by[k].n).map(k=>`${NAMES[k]} ${pc(by[k])}`); t = parts.join(' · '); }
    $('#o3Stats').textContent = t;
    const mn = S.missN || {}, miss = S.miss || {}, top = mode==='solve' ? [] : Object.keys(mn).filter(i=>BYID[i] && groupOn(BYID[i].g)).sort((a,b)=>mn[b]-mn[a]).slice(0,5), box = $('#o3Missed');
    box.hidden = !top.length; if (!top.length) return;
    box.innerHTML = `<div class="row" style="justify-content:space-between"><span class="label">Most missed</span><button class="linkbtn" id="o3MissClear">Clear</button></div>
      <p class="stats">Missed cases come up more often until you get them right again.</p>
      <div class="olist">${top.map(i=>`<div class="oitem">${diagBtn(BYID[i],{tag:false})}<div><b>${esc(BYID[i].full)}</b><span class="stats">Missed ${mn[i]}×${miss[i]?' · in review':''}</span></div></div>`).join('')}</div>`; }
  $('#o3Missed').addEventListener('click', e=>{ if (e.target.closest('#o3MissClear')){ const S = store(), a = S.miss, n = S.missN; S.miss = {}; S.missN = {}; save(); stats(); Toast.show('Cleared the list', ()=>{ const T = store(); T.miss = addBack(T.miss || {}, a); T.missN = addBack(T.missN || {}, n); save(); stats(); }); } });

  function show(){ renderOpts(); render(); stats(); }
  function leave(){ stop(); }
  function reload(){ load(); stop(); ol = null; if (!$('#v-onelook').hidden) show(); }
  return { show, leave, reload };
})();
