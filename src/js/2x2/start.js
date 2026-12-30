const NAV=$('nav.tabs'); const navFade=()=>NAV.classList.toggle('more', NAV.scrollLeft+NAV.clientWidth < NAV.scrollWidth-4);
NAV.addEventListener('scroll', navFade, {passive:true}); window.addEventListener('resize', navFade);
function refreshAll(){ AlgParts.fresh(); apply2();
  learnGroup=GROUPS.includes(D.prefs.learnGroup)?D.prefs.learnGroup:'CLL'; learnFilter=D.prefs.learnFilter||'All';
  tG.clear(); (D.prefs.tG||['CLL']).forEach(g=>{ if(GROUPS.includes(g)) tG.add(g); }); if(!tG.size) tG.add('CLL'); fixSets();
  tSel.clear(); (D.prefs.tSel||LL_SETS).forEach(s=>{ if(SETS.includes(s)) tSel.add(s); }); if(!tSel.size) LL_SETS.forEach(s=>tSel.add(s)); fixSets();
  tStatus=tStatusOf(); renderTStatus();
  olG.clear(); (D.prefs.olG||['CLL']).forEach(g=>{ if(LL_GROUPS.includes(g)) olG.add(g); }); if(!olG.size) olG.add('CLL');
  cardLoad();
  if(['easy','medium','hard','mixed','full'].includes(D.prefs.olDiff)) olDiff=D.prefs.olDiff; olSt = stParse(D.prefs.olSt||''); olMode = D.prefs.olMode==='look' ? 'look' : 'predict'; LK.reset(); renderOlMode();
  if(['weak','deck','random','daily'].includes(D.prefs.tMode)) tMode=D.prefs.tMode; tKind = ['alg','atk'].includes(D.prefs.tKind) ? D.prefs.tKind : 'scr'; renderTKind(); tPrac = D.prefs.tPrac==='first' ? 'first' : 'algs'; fsGoal = D.prefs.fsGoal==='face' ? 'face' : 'layer'; renderPrac(); cardMode = cardModeOf(D.prefs.cardMode); rd = null; cardShow = D.prefs.cardShow==='3d' ? '3d' : 'diag'; renderCardMode(); renderCardOpts(); if(!$('#v-cards').hidden && cardMode==='pick') showPick();
  applyTheme(); if(!$('#v-prefs').hidden) renderSettings(); if(!$('#v-case').hidden) renderCasePage();
  loadSess(); renderTSets(); renderTMode(); renderTKind(); renderOlGroups(); renderOlDiff(); syncCN(); renderTRes(); $('#tResult').hidden=true;
  if(!$('#v-onelook').hidden) olStats(); if(!$('#v-learn').hidden) renderLearn(); else renderProgress(); if(!$('#v-timer').hidden && !tCase) newScramble(); if(!$('#v-solve').hidden) SV.render(); if(!$('#v-stats').hidden) SV.stats();
}
// don't redraw under someone mid-solve
const busy = () => (tState!=='idle' && tState!=='stopped') || SV.busy();
renderTSets(); renderTMode(); renderTKind(); renderOlGroups(); renderOlDiff(); syncCN(); startBuild(); whenReady(() => { const go = () => { SV.warm(); setTimeout(warmKeys, 500); }; 'requestIdleCallback' in window ? requestIdleCallback(go, {timeout:3000}) : setTimeout(go, 1200); }); renderTRes(); $('#tResult').hidden=true;
CubeLab.register('2', {exportData:()=>{ Tabs.take(); return JSON.parse(JSON.stringify(D)); }, merge:Tabs.merge, clean:o => sanitize(o), ownMax:OWN_MAX, importData:restoreFrom, cstSessions:()=>SV.cst('222so'), cstIn:SV.cstIn, days:actDays, leave:()=>leaveRun(''), prefs:()=>D.prefs, save, afterShared(){ applyTheme(); CubeLab.applyAnim(); if(!$('#v-prefs').hidden) renderSettings(); syncCN(); if(!$('#v-solve').hidden) SV.render(); if(!$('#v-stats').hidden) SV.stats(); }, show(){ route(); }, prewarm(){ route(); }, applyTheme, getTheme:()=>D.prefs.theme, setTheme:t=>{ D.prefs.theme=t; save(); applyTheme(); }});
