$('#mInsp').addEventListener('change', ()=>{ D.prefs.insp = $('#mInsp').checked; shareSet('insp'); renderSettings(); });
$('#mHideT').addEventListener('change', ()=>{ D.prefs.hideT = $('#mHideT').checked; shareSet('hideT'); });
$('#mAlerts').addEventListener('change', ()=>{ D.prefs.alerts = $('#mAlerts').checked; shareSet('alerts'); });
// turning blind on opens 3x3 Blind, so it's there when you tap Done
$('#mBld').addEventListener('change', ()=>{ D.prefs.blind = $('#mBld').checked; if (D.prefs.blind) setEvent('333bf'); else if (blind()) setEvent('444'); else save(); renderSettings(); });
$('#mMemo').addEventListener('change', ()=>{ D.prefs.memo = $('#mMemo').checked; save(); });
$('#mWake').addEventListener('change', ()=>{ D.prefs.wake = $('#mWake').checked; shareSet('wake'); });
$('#mMulti').addEventListener('change', ()=>{ D.prefs.multi = $('#mMulti').checked; shareSet('multi'); });
$('#mHints').addEventListener('change', ()=>{ D.prefs.hints = $('#mHints').checked; shareSet('hints'); });
$('#mGroups').addEventListener('change', ()=>{ D.prefs.groups = $('#mGroups').checked; shareSet('groups'); CubeLab.applyAnim(); });
$('#mAnim').addEventListener('change', ()=>{ D.prefs.anim = $('#mAnim').checked; shareSet('anim'); CubeLab.applyAnim(); });
$('#mTheme').addEventListener('click', e=>{ const b = e.target.closest('[data-th]'); if (!b) return; D.prefs.theme = b.dataset.th; shareSet('theme'); applyTheme(); renderSettings(); });
// ---- auto solve any scramble ----
function pasteSolveM(){ const m = $('#mPasteMsg'), v = $('#mPasteIn').value.trim(); m.className = 'msg err'; m.textContent = ''; if (!v){ m.textContent = 'Paste a scramble first.'; return; }
  if (!Lab.canRead(D.ev, v)){ m.textContent = `Some of those moves aren't valid. ${EV[D.ev].name} scrambles look like ${PASTE_EX[D.ev] || PASTE_EX['444']}`; return; }
  Lab.autoSolve(D.ev, v, 'Auto solve', $('#mPasteGo')); }
$('#mPasteGo').addEventListener('click', pasteSolveM); $('#mPasteIn').addEventListener('keydown', e=>{ if (e.key==='Enter') pasteSolveM(); });
