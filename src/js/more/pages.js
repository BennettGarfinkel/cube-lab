let view = 'more';
// each tab's address is the same as on the 2x2 and 3x3, so switching puzzles keeps the tab. Settings is one place for every puzzle
const SEC = {more:'more', prefs:'mprefs', learn:'mlearn', cards:'mcards', timer:'mdrill', one:'mone', stats:'mstats', case:'mcase'}, TAB = {more:'solve', learn:'learn', cards:'cards', timer:'timer', one:'onelook', stats:'stats', case:'learn'};
let backHash = '#learn';
function fromHash(){ const h = location.hash.slice(1); if (h==='prefs') return 'prefs'; if (!Lab.has()) return h==='stats' ? 'stats' : 'more';
  if (/^case-/.test(h)){ const c = Lab.parseId(h.slice(5)); if (!c) return 'learn'; if (c.ev!==D.ev){ D.ev = c.ev; Lab.reset(); save(); render(false); newScramble(); } return 'case'; }
  return {learn:'learn', cards:'cards', timer:'timer', onelook:'one', solve:'more', more:'more', stats:'stats'}[h] || 'learn'; }
const paint = () => { if (view==='learn') Lab.renderLearn(); else if (view==='cards') Lab.renderCards(); else if (view==='timer') Lab.renderDrill(); else if (view==='one') Lab.renderOne(); else if (view==='stats') Lab.renderStats(); else if (view==='case') Lab.renderCase(location.hash.slice(6)); };
function showView(v, stay){ if (!idle() || !Lab.idle()) return; const was = view; view = v; Lab.overall(); if (v!=='prefs' && location.hash!=='#prefs') backHash = location.hash || '#learn';
  for (const [k, id] of Object.entries(SEC)) $('#v-' + id).hidden = k!==v; $('#mGear').setAttribute('aria-current', v==='prefs' ? 'page' : 'false'); $('#mRel').hidden = v==='prefs' || !rel();
  document.body.classList.remove('focus'); Wake.set(['more','timer','cards'].includes(v) && D.prefs.wake!==false); Toast.hide();
  const nav = document.querySelector('#appM nav.tabs'); nav.querySelectorAll('a').forEach(x=>{ x.hidden = !Lab.has() && !['#solve','#stats'].includes(x.getAttribute('href')); x.setAttribute('aria-current', x.getAttribute('href')==='#' + TAB[v] ? 'page' : 'false'); }); CubeLab.tabs(nav, true);
  if (v==='prefs') renderSettings(); else render(false);
  paint(); if (!stay) window.scrollTo(0, was==='case' && v==='learn' ? Lab.back() : 0); const sec = $('#v-' + SEC[v]); if (!document.body.classList.contains('noanim')){ sec.classList.remove('vin'); void sec.offsetWidth; sec.classList.add('vin'); } }
const route = () => showView(fromHash());
const closePrefs = () => { if (location.hash==='#prefs') history.replaceState(null, '', backHash); route(); };
function renderSettings(){
  $('#mTheme').innerHTML = [['system','System'],['light','Light'],['dark','Dark']].map(([v,l])=>`<button aria-pressed="${(D.prefs.theme||'system')===v}" data-th="${v}">${l}</button>`).join('');
  $('#mInsp').checked = !!D.prefs.insp; $('#mAlerts').disabled = !D.prefs.insp; $('#mAlerts').checked = !!D.prefs.insp && D.prefs.alerts!==false; $('#mHideT').checked = !!D.prefs.hideT;
  $('#mWake').checked = D.prefs.wake!==false; $('#mAnim').checked = D.prefs.anim!==false; $('#mHints').checked = D.prefs.hints!==false; $('#mGroups').checked = D.prefs.groups!==false; $('#mMulti').checked = !!D.prefs.multi;
  $('#mBldBox').hidden = !['333oh','444'].includes(D.ev) && !blind(); $('#mBld').checked = !!D.prefs.blind; $('#mMemoRow').hidden = !D.prefs.blind; $('#mMemo').checked = D.prefs.memo!==false;
  $('#mBigBox').hidden = !BIGS.includes(D.ev); $('#mBigM').innerHTML = [['red','Reduction'],['yau','Yau']].map(([v, l]) => `<button aria-pressed="${(D.prefs.bigM === 'yau') === (v === 'yau')}" data-bigm="${v}">${l}</button>`).join('');
  $('#mBigNote').textContent = `Changes the drills, splits and Auto solve on 4x4 to 7x7. ${D.prefs.bigM === 'yau' ? 'Yau solves three cross edges before the last four centers. Your reduction times are kept.' : 'Reduction solves all the centers, then all the edges. New to Yau? Read The Yau method in Guides.'}`;
  // this puzzle's own part
  $('#mTools').hidden = !Lab.has(); if (Lab.has()){ $('#mPasteNote').textContent = Lab.pasteNote(D.ev); const i = $('#mPasteIn'), p = PASTE_EX[D.ev] || PASTE_EX['444']; if (i.placeholder !== p){ i.placeholder = p; i.value = ''; $('#mPasteMsg').textContent = ''; } }
  const xs = XTRA[D.ev] || [], def = x => CubeLab.lab.info.def(D.ev, x); $('#mXSets').hidden = !xs.length;
  $('#mXSets').innerHTML = `<span class="glabel">Extra sets</span><span class="stats">Only for ${EV[D.ev].name}. Turning one off hides it and keeps your progress on it.</span>` + xs.map(x => `<div class="srow"><label class="check"><input type="checkbox" data-xs="${x}"${D.prefs['x_' + x] === true ? ' checked' : ''}> ${esc(def(x)[1])}</label><span class="stats">${MORE_SETS[x].length} algs. ${esc(def(x)[2])}.</span></div>`).join(''); }
$('#mBigM').addEventListener('click', e => { const b = e.target.closest('[data-bigm]'); if (!b || !idle() || !Lab.idle()) return; D.prefs.bigM = b.dataset.bigm; save(); Lab.reset(); renderSettings(); });
$('#mXSets').addEventListener('change', e => { const x = e.target.dataset.xs; if (!x) return; D.prefs['x_' + x] = e.target.checked; save(); Lab.reset(); Lab.overall(); });
const setEvent = ev => { D.ev = ev; $('#mTime').textContent = '0.00'; open = null; all = false; pbNote = ''; save(); newScramble(); };
window.addEventListener('hashchange', ()=>{ if ($('#v-more').closest('#appM').hidden) return; Lab.closeAll(); route(); });
$('#mGear').addEventListener('click', ()=>{ if (!idle() || !Lab.idle()) return; if (view==='prefs') closePrefs(); else { backHash = location.hash || '#learn'; history.replaceState(null, '', '#prefs'); route(); } });
$('#mSetDone').addEventListener('click', closePrefs);
