// ---- events ----
box.addEventListener('pointerdown', e=>{ e.preventDefault(); try{ box.setPointerCapture(e.pointerId); }catch(_){} press(); });
box.addEventListener('pointerup', release);
box.addEventListener('pointermove', e=>{ if (state!=='holding' && state!=='ready') return; const r = box.getBoundingClientRect(), m = 6; if (e.clientX<r.left-m || e.clientX>r.right+m || e.clientY<r.top-m || e.clientY>r.bottom+m) cancelHold(); });
box.querySelector('.tcancel').addEventListener('pointerdown', e=>{ e.preventDefault(); e.stopPropagation(); cancelHold(); });
box.addEventListener('pointercancel', ()=>{ clearTimeout(holdT); if (state==='holding'||state==='ready') setS(inInsp?'inspecting':'idle'); else if (state==='armed'||state==='stopped') setS('idle'); });
  // leaving the window or app while holding (the key or finger never comes back up here) drops the hold, so the next tap can't start a solve
  { const drop = () => { if (state==='holding'||state==='ready'||state==='armed'){ clearTimeout(holdT); setS(inInsp?'inspecting':'idle'); } };
    window.addEventListener('blur', drop); document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='hidden') drop(); }); }
box.addEventListener('contextmenu', e=>e.preventDefault());
// while the timer runs the rest of the page is hidden, so a tap anywhere stops it
document.addEventListener('pointerdown', e=>{ if (state!=='running' || box.contains(e.target)) return; e.preventDefault(); CubeLab.eatClick(); tap(); if (state==='stopped') setS('idle'); });
// Timer or Type, for people who time with something else
function renderEntry(){ const now = typing() ? 'type' : D.prefs.entry==='split' ? 'split' : 'timer'; $('#mEntry').innerHTML = [['timer','Timer'],['split','Splits'],['type','Type']].map(([v,l])=>`<button aria-pressed="${now===v}" data-men="${v}">${l}</button>`).join(''); $('#mEntryNote').textContent = ENTRY_NOTE[now]; if (idle()){ $('#mTypeBox').hidden = !typing(); box.hidden = typing(); } }
$('#mEntry').addEventListener('click', e=>{ const b = e.target.closest('[data-men]'); if (!b || !idle()) return; D.prefs.entry = b.dataset.men; shareSet('entry'); renderEntry(); if (!typing()) setS('idle'); });
const TYPE_HOW = 'Digits only: 1234 is 12.34, 10523 is 1:05.23. Add + for a +2, or type DNF.';
function addTyped(){ const i = $('#mTypeIn'), m = $('#mTypeMsg'), v = parseTyped(i.value);
  if (!scr){ m.textContent = 'Wait for the scramble, then add your time.'; return; }
  if (!v){ m.textContent = "That isn't a time. Try 1234 for 12.34, 10523 for 1:05.23, 12.34+ for a +2, or DNF."; return; }
  i.value = ''; m.textContent = 'Added. ' + TYPE_HOW; add(v.ms, v.pen); i.focus(); }
$('#mTypeGo').addEventListener('click', addTyped);
$('#mTypeIn').addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); addTyped(); } });
const keysOn = e => view==='more' && keyFree(e);
document.addEventListener('keydown', e=>{ if (!keysOn(e)) return;
  if (e.key==='Escape' && cancelHold()){ e.preventDefault(); return; }
  if (e.key==='Escape' && (inInsp || state==='armed') && state!=='running'){ e.preventDefault(); cancelInsp(); return; }
  if (state==='running'){ e.preventDefault(); if (!e.repeat) tap(); return; }
  if (e.code==='Space'){ e.preventDefault(); const a = document.activeElement; if (a && a!==document.body && a.blur) a.blur();
    // on a keyboard, inspection starts the moment space goes down (a touch still starts it on lift, so a scroll that begins on the timer can't)
    if (!e.repeat){ press(); if (state==='armed') release(); } return; }
  // N new scramble, 1/2/3 OK/+2/DNF on the last solve, Backspace deletes it
  if (!idle() || !afterStop(stopAt) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (state==='stopped') setS('idle');
  const k = e.key.toLowerCase(), n = cur().solves.length;
  if (k==='n'){ e.preventDefault(); newScramble(); }
  else if (['1','2','3'].includes(k) && n){ e.preventDefault(); setPenAt(n-1, +k-1); }
  else if (isDel(e) && n){ e.preventDefault(); del(n-1); } });
document.addEventListener('keyup', e=>{ if (!keysOn(e)) return; if (e.code==='Space'){ e.preventDefault(); release(); } else if (state==='stopped') setS('idle'); });
const idle = () => state==='idle' || state==='stopped';
function pickEv(ev){ if (!idle() || !Lab.idle() || ev===D.ev) return false; D.ev = ev; if (rel()) D.prefs.relay = ev; open = null; all = false; pbNote = ''; $('#mShareBox').hidden = true; Lab.reset(); save(); render(false); newScramble(); if (/^#case-/.test(location.hash)) history.replaceState(null, '', '#learn'); if (view!=='prefs') showView(fromHash(), true); else renderSettings(); return true; }
for (const id of ['#mRel']) $(id).addEventListener('click', e=>{ const b = e.target.closest('[data-mev]'); if (!b || !pickEv(b.dataset.mev)) return; const c = $(id + ' [aria-pressed="true"]'); if (c) c.scrollIntoView({block:'nearest', inline:'nearest'}); });
$('#mNext').addEventListener('click', ()=>{ if (state==='idle') newScramble(); });
$('#mAuto').addEventListener('click', ()=>{ const ev = D.ev; if (state==='idle') CubeLab.whenReady(()=>!!scr, $('#mAuto'), ()=>{ if (state==='idle' && D.ev===ev) Lab.autoSolve(ev, scr, 'Auto solve', $('#mAuto')); }); });
function scrAction(e){
  const av = e.target.closest('[data-msolve]'); if (av){ const x = cur().solves[+av.dataset.msolve]; if (x && x[3]){ const sp = x[1] !== 2 ? splitsOf(x) : [], yau = sp.length ? sp.length === YSTEPS.length && BIGS.includes(D.ev) : undefined;   // solved the way you solved it
    Lab.autoSolve(D.ev, x[3], `Solve ${+av.dataset.msolve + 1}`, av, yau, sp.length ? {names:sp.map(p => p[0]), mine:sp.map(p => p[1]/1000)} : null); } return true; }
  const r = e.target.closest('[data-mredo]'); if (r){ const x = cur().solves[+r.dataset.mredo]; if (!x || !x[3] || !idle()) return true; genId++; showScramble(x[3]); $('#mAgain').hidden = false; $('#mScr').scrollIntoView({behavior:'smooth', block:'center'}); return true; }
  const c = e.target.closest('[data-mcopy]'); if (c){ const x = cur().solves[+c.dataset.mcopy], m = c.parentNode.querySelector('.smsg'); if (!x) return true;
    try { navigator.clipboard.writeText(x[3]).then(()=>{ m.className='msg smsg ok'; m.textContent='Copied.'; }, ()=>{ m.className='msg smsg'; m.textContent='Select the scramble to copy it.'; }); } catch(_){ m.textContent='Select the scramble to copy it.'; } return true; }
  return false; }
$('#mLast').addEventListener('click', e=>{ if (scrAction(e)) return; const p = e.target.closest('[data-mpen]'); if (p){ setPenAt(cur().solves.length-1, +p.dataset.mpen); return; } const d = e.target.closest('[data-mdel]'); if (d) del(+d.dataset.mdel); });
$('#mList').addEventListener('click', e=>{
  if (scrAction(e)) return;
  const d = e.target.closest('[data-mdel]'); if (d){ del(+d.dataset.mdel); return; }
  const a = e.target.closest('[data-mall]'); if (a){ all = a.dataset.mall==='1'; renderList(); return; }
  const p = e.target.closest('[data-mpi]'); if (p){ setPenAt(+p.dataset.mpi, +p.dataset.p); return; }
  const o = e.target.closest('[data-mopen]'); if (o){ const i = +o.dataset.mopen; open = open===i ? null : i; renderList(); } });
$('#mList').addEventListener('keydown', e=>{ if (e.key!=='Enter') return; const r = e.target.closest('[data-mopen]'); if (!r || e.target!==r) return; e.preventDefault(); const i = +r.dataset.mopen; open = open===i ? null : i; renderList(); });
$('#mCancel').addEventListener('click', e=>{ e.stopPropagation(); cancelInsp(); });
$('#mSess').addEventListener('change', ()=>{ evData(D.ev).cur = $('#mSess').value; open = null; pbNote = ''; save(); render(false); if (D.ev==='rmine' && idle()) newScramble(); });
const newSess = comp => { if (!idle()) return; const e = evData(D.ev), s = {id:'s'+Date.now(), name:(comp?'Comp ':'Session ')+(e.sessions.filter(z=>!!z.comp===comp).length+1), solves:[]}; if (comp) s.comp = true; if (cur().rl) s.rl = cur().rl.slice(); e.sessions.push(s); e.cur = s.id; open = null; pbNote = ''; save(); render(false); newScramble(); };
$('#mNew').addEventListener('click', ()=>newSess(false));
$('#mNewComp').addEventListener('click', ()=>newSess(true));
$('#mDel').addEventListener('click', ()=>{ const e = evData(D.ev), ss = e.sessions, s = cur(), i = ss.indexOf(s); if (ss.length < 2 || !idle()) return;
  if (s.solves.length && delArm!==s.id){ delArm = s.id; $('#mDel').textContent = `Tap again to delete ${s.solves.length} solve${s.solves.length===1?'':'s'}`; setTimeout(()=>{ if (delArm===s.id){ delArm = null; $('#mDel').textContent = 'Delete this session'; } }, 5000); return; }
  delArm = null; ss.splice(i, 1); e.cur = ss[Math.max(0, i-1)].id; open = null; save(); render(false); if (D.ev==='rmine') newScramble();
  Toast.show(`Deleted ${s.name}`, ()=>{ if (ss.includes(s)) return; ss.splice(Math.min(i, ss.length), 0, s); e.cur = s.id; save(); render(false); }); });
