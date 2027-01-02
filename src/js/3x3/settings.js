window.addEventListener('hashchange', () => CubeLab.navigate(route, $('#v-learn').closest('#app2,#app3')));
const applyTheme = () => { const t = D.prefs.theme; if (t==='light' || t==='dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
applyTheme();
function renderSettings(){
  { const o = entryOpts(true, SC.supported()); $('#gEntry').innerHTML = entrySeg(o, D.prefs.entry); $('#gEntryNote').textContent = ENTRY_NOTE[entryOn(o, D.prefs.entry)]; $('#gSCRow').hidden = !SC.supported(); $('#gSC').checked = !D.prefs.scHide; }
  $('#gTheme').innerHTML = [['system','System'],['light','Light'],['dark','Dark']].map(([v,l])=>`<button aria-pressed="${(D.prefs.theme||'system')===v}" data-th="${v}">${l}</button>`).join('');
  $('#gCN').checked = cnOn(); $('#gZB').checked = zbOn(); $('#gAF').checked = afOn(); $('#gCOLL').checked = !!D.prefs.coll; $('#gWV').checked = !!D.prefs.wv; $('#gSV').checked = !!D.prefs.sv; $('#gZS').checked = !!D.prefs.zbls; $('#gXSets').hidden = isRoux(); $('#gXSets').querySelectorAll('.cfopX').forEach(x=>{ x.hidden = isZZ(); }); $('#gXSets').querySelectorAll('.zzX').forEach(x=>{ x.hidden = !isZZ(); }); for (const [k, p] of ZZ_X) $(k).checked = !!D.prefs[p]; $('#gEOLRRow').hidden = !isRoux(); $('#gEOLR').checked = !!D.prefs.eolr;
  $('#gMethod').innerHTML = [['cfop','CFOP'],['roux','Roux'],['zz','ZZ']].map(([v,l])=>`<button aria-pressed="${method()===v}" data-gm="${v}">${l}</button>`).join('');
  $('#gCNNote').textContent = `Any color can ${isRoux() ? 'go on the bottom' : 'be the cross'}. Drills, flashcards and auto solve all follow it.`;
  $('#pasteNote').textContent = `Paste a scramble (white on top, green in front, like a WCA scramble) to see it solved ${isRoux() ? 'Roux' : isZZ() ? 'ZZ' : 'CFOP'} style, step by step, on the 3D cube. It uses the algs you've picked as yours.`;
  $('#gMethodNote').textContent = isRoux() ? 'Learn, Cards and Drill show CMLL (all at once or 2-look) and LSE, with drills for each block and for both together; One-look predicts CMLL and Auto solve uses Roux. New solves are labeled Roux and split into first block, second block, CMLL and LSE. Your CFOP progress is kept.' : isZZ() ? 'Learn, Cards and Drill show ZZ F2L, COLL and EPLL, with EOCross and F2L drills; One-look predicts COLL and Auto solve uses ZZ. New solves are labeled ZZ and split into EOCross, F2L, COLL and EPLL. COLL and EPLL share their progress with CFOP.' : 'Learn, Cards and Drill show PLL, OLL and F2L. Switch to Roux for CMLL and LSE, or to ZZ for ZZ F2L and COLL. Progress for each method is kept.'; $('#gWake').checked = D.prefs.wake!==false; $('#gAnim').checked = D.prefs.anim!==false; $('#gMulti').checked = !!D.prefs.multi; $('#gHints').checked = D.prefs.hints!==false; $('#gGroups').checked = D.prefs.groups!==false; $('#gAlerts').disabled = !D.prefs.insp; $('#gAlerts').checked = !!D.prefs.insp && D.prefs.alerts!==false; $('#gHideT').checked = !!D.prefs.hideT;
  const comp = !!((D.sessions||[]).find(x=>x.id===D.cur)||{}).comp, ib = $('#sInsp');
  ib.checked = comp || !!D.prefs.insp; ib.disabled = comp; ib.closest('label').classList.toggle('off', comp);
  $('#sInspNote').textContent = comp ? 'On for this Competition session. Switch to a Practice session to change it.' : 'For practice solves. Competition sessions always use it.'; }
$('#gTheme').addEventListener('click', e=>{ const b=e.target.closest('[data-th]'); if(!b) return; D.prefs.theme=b.dataset.th; shareSet('theme'); applyTheme(); renderSettings(); });
$('#gWake').addEventListener('change', ()=>{ D.prefs.wake=$('#gWake').checked; shareSet('wake'); });
$('#gGroups').addEventListener('change', ()=>{ D.prefs.groups=$('#gGroups').checked; shareSet('groups'); CubeLab.applyAnim(); });
$('#gAnim').addEventListener('change', ()=>{ D.prefs.anim=$('#gAnim').checked; shareSet('anim'); CubeLab.applyAnim(); });
$('#gMulti').addEventListener('change', ()=>{ D.prefs.multi=$('#gMulti').checked; shareSet('multi'); });
$('#gHints').addEventListener('change', ()=>{ D.prefs.hints=$('#gHints').checked; shareSet('hints'); });
$('#gCN').addEventListener('change', ()=>{ D.prefs.cn=$('#gCN').checked; save(); tCase=null; rd=null; cardCur=null; });
$('#gAlerts').addEventListener('change', ()=>{ D.prefs.alerts=$('#gAlerts').checked; shareSet('alerts'); });
$('#gHideT').addEventListener('change', ()=>{ D.prefs.hideT=$('#gHideT').checked; shareSet('hideT'); });
$('#gEntry').addEventListener('click', e=>{ const b=e.target.closest('[data-en]'); if(!b) return; D.prefs.entry=b.dataset.en; shareSet('entry'); renderSettings(); tCubeShow(); });
$('#gSC').addEventListener('change', ()=>{ D.prefs.scHide=!$('#gSC').checked; shareSet('scHide'); tCubeShow(); });
$('#gMethod').addEventListener('click', e=>{ const b=e.target.closest('[data-gm]'); if(!b || b.dataset.gm===method() || busy()) return; D.prefs.method=b.dataset.gm; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gEOLR').addEventListener('change', ()=>{ D.prefs.eolr=$('#gEOLR').checked; save(); refreshAll(); });
$('#gZB').addEventListener('change', ()=>{ D.prefs.zbll=$('#gZB').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gAF').addEventListener('change', ()=>{ D.prefs.af2l=$('#gAF').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gCOLL').addEventListener('change', ()=>{ D.prefs.coll=$('#gCOLL').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
for (const [k, p] of ZZ_X) $(k).addEventListener('change', ()=>{ D.prefs[p] = $(k).checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gSV').addEventListener('change', ()=>{ D.prefs.sv=$('#gSV').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gWV').addEventListener('change', ()=>{ D.prefs.wv=$('#gWV').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#gZS').addEventListener('change', ()=>{ D.prefs.zbls=$('#gZS').checked; save(); tCase=null; rd=null; cardCur=null; refreshAll(); });
$('#setDone').addEventListener('click', ()=>{ location.hash = '#' + (lastTab || 'learn'); });
// [[words for CFOP||words for Roux||words for ZZ]]: help shows the part for the method in use (ZZ gets the CFOP words when it has none of its own); a line or section left empty is dropped
