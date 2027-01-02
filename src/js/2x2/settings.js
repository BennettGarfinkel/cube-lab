// ---------- global settings ----------
const applyTheme = () => { const t = D.prefs.theme; if (t==='light' || t==='dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
applyTheme();
function renderSettings(){ $('#gTCLL').checked = !!D.prefs.tcll; $('#gLEG').checked = !!D.prefs.leg;
  { const o = entryOpts(true, false); $('#gEntry').innerHTML = entrySeg(o, D.prefs.entry); $('#gEntryNote').textContent = ENTRY_NOTE[entryOn(o, D.prefs.entry)]; }
  $('#gTheme').innerHTML = [['system','System'],['light','Light'],['dark','Dark']].map(([v,l])=>`<button aria-pressed="${(D.prefs.theme||'system')===v}" data-th="${v}">${l}</button>`).join('');
  $('#gWake').checked = D.prefs.wake!==false; $('#gAnim').checked = D.prefs.anim!==false; $('#gMulti').checked = !!D.prefs.multi; $('#gHints').checked = D.prefs.hints!==false; $('#gGroups').checked = D.prefs.groups!==false; $('#gAlerts').disabled = !D.prefs.insp; $('#gAlerts').checked = !!D.prefs.insp && D.prefs.alerts!==false; $('#gHideT').checked = !!D.prefs.hideT;
  const comp = !!((D.sessions||[]).find(x=>x.id===D.cur)||{}).comp, ib = $('#sInsp');
  ib.checked = comp || !!D.prefs.insp; ib.disabled = comp; ib.closest('label').classList.toggle('off', comp);
  $('#sInspNote').textContent = comp ? 'On for this Competition session. Switch to a Practice session to change it.' : 'For practice solves. Competition sessions always use it.';
  syncCN(); }
$('#gTheme').addEventListener('click', e=>{ const b=e.target.closest('[data-th]'); if(!b) return; D.prefs.theme=b.dataset.th; shareSet('theme'); applyTheme(); renderSettings(); });
$('#gWake').addEventListener('change', ()=>{ D.prefs.wake=$('#gWake').checked; shareSet('wake'); });
$('#gGroups').addEventListener('change', ()=>{ D.prefs.groups=$('#gGroups').checked; shareSet('groups'); CubeLab.applyAnim(); });
$('#gAnim').addEventListener('change', ()=>{ D.prefs.anim=$('#gAnim').checked; shareSet('anim'); CubeLab.applyAnim(); });
$('#gMulti').addEventListener('change', ()=>{ D.prefs.multi=$('#gMulti').checked; shareSet('multi'); });
$('#gHints').addEventListener('change', ()=>{ D.prefs.hints=$('#gHints').checked; shareSet('hints'); });
$('#gTCLL').addEventListener('change', ()=>{ D.prefs.tcll=$('#gTCLL').checked; save(); tCase=null; cardCur=null; refreshAll(); });
$('#gLEG').addEventListener('change', ()=>{ D.prefs.leg=$('#gLEG').checked; save(); tCase=null; cardCur=null; refreshAll(); });
$('#gAlerts').addEventListener('change', ()=>{ D.prefs.alerts=$('#gAlerts').checked; shareSet('alerts'); });
$('#gHideT').addEventListener('change', ()=>{ D.prefs.hideT=$('#gHideT').checked; shareSet('hideT'); });
$('#gEntry').addEventListener('click', e=>{ const b=e.target.closest('[data-en]'); if(!b) return; D.prefs.entry=b.dataset.en; shareSet('entry'); renderSettings(); tEntryShow(); });
$('#setDone').addEventListener('click', ()=>{ location.hash = '#' + (lastTab || 'learn'); });
