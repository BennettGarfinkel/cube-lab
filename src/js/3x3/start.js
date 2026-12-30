const NAV=$('nav.tabs'); const navFade=()=>NAV.classList.toggle('more', NAV.scrollLeft+NAV.clientWidth < NAV.scrollWidth-4);
NAV.addEventListener('scroll', navFade, {passive:true}); window.addEventListener('resize', navFade);
function refreshAll(){AlgParts.fresh(); 
  applyZB(); renderCardOpts(); fillCsGroup(); if (tFocus && BYID[tFocus] && !CASES.includes(BYID[tFocus])) tFocus = null;
  learnGroup = GROUPS.includes(D.prefs[mKey('learnGroup')]) ? D.prefs[mKey('learnGroup')] : GROUPS[0]; learnFilter=D.prefs.learnFilter||'All';
  tG.clear(); (D.prefs.tG||[]).forEach(g=>{ if(GROUPS.includes(g)) tG.add(g); }); if(!tG.size) tG.add(GROUPS[0]);
  tSel.clear(); (D.prefs.tSel||[]).forEach(s=>{ if(SETS.includes(s)) tSel.add(s); }); fixSets();
  tStatus=tStatusOf(); renderTStatus();
  cardLoad();
  if(['weak','deck','random','daily'].includes(D.prefs.tMode)) tMode=D.prefs.tMode; tKind = ['alg','atk'].includes(D.prefs.tKind) ? D.prefs.tKind : 'scr'; renderTKind(); tPrac = pracOK(D.prefs.tPrac) ? D.prefs.tPrac : 'algs'; pracLast = null; renderPrac(); cardMode = cardModeOf(D.prefs.cardMode); cardView = cardViewIs(D.prefs.cardView); renderCardMode(); renderCardOpts(); rd = null; O3.reload();
  applyTheme(); if(!$('#v-prefs').hidden) renderSettings(); if(!$('#v-case').hidden) renderCasePage();
  loadSess(); renderTSets(); renderTMode(); renderTKind(); renderTRes(); $('#tResult').hidden=true;
  if(!$('#v-cards').hidden && cardMode==='pick'){ rdNew(); rdStats(); } if(!$('#v-onelook').hidden) O3.show(); if(!$('#v-learn').hidden) renderLearn(); else renderProgress(); if(!$('#v-timer').hidden && !tCase) newScramble(); if(!$('#v-solve').hidden) SV.render(); if(!$('#v-stats').hidden) SV.stats();
}
const busy = () => (tState!=='idle' && tState!=='stopped') || SV.busy();
renderTSets(); renderTMode(); renderTKind();
// the scramble worker starts the first time the 3x3 is on screen
let started = false; const start = () => { if (started) return; started = true; Scr.start(); (window.requestIdleCallback || ((f)=>setTimeout(f, 1200)))(()=>SV.warm(), {timeout:3000}); };
renderTRes(); $('#tResult').hidden=true;
CubeLab.register('3', {exportData:()=>{ Tabs.take(); return JSON.parse(JSON.stringify(D)); }, merge:Tabs.merge, clean:o => sanitize(o), ownMax:OWN_MAX, importData:restoreFrom, cstSessions:()=>SV.cst('333'), cstIn:SV.cstIn, days:actDays, leave:()=>leaveRun(''), prefs:()=>D.prefs, save, afterShared(){ applyTheme(); CubeLab.applyAnim(); if(!$('#v-prefs').hidden) renderSettings(); if(!$('#v-solve').hidden) SV.render(); if(!$('#v-stats').hidden) SV.stats(); }, show(){ start(); route(); }, prewarm(){ route(); }, applyTheme, getTheme:()=>D.prefs.theme, setTheme:t=>{ D.prefs.theme=t; save(); applyTheme(); }});
