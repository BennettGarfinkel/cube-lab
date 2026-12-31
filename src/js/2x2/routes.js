function leaveRun(keep){ if(keep!=='timer'){ if(tState==='running'){ stopTimer(); if(tState==='stopped') setTState('idle'); } else if(tState!=='idle'){ clearTimeout(tHoldT); setTState('idle'); } } if(keep!=='solve') SV.leave(); }
// routing
const VIEWS_=['learn','cards','timer','solve','onelook','stats','prefs','case'];
let lastTab = 'learn', shownV = '';
function route(){ leaveRun(location.hash.slice(1)); if(!$('#sheet').hidden) Viewer.close(); if (location.hash==='#ortega'){ learnGroup='Ortega'; D.prefs.learnGroup='Ortega'; history.replaceState(null,'','#learn'); } const h=location.hash.slice(1), cm=h.match(/^case-(.+)$/);
  let v = cm && BYID[cm[1]] ? 'case' : VIEWS_.includes(h) && h!=='case' ? h : 'learn'; if (v==='case') caseId = cm[1]; else caseFromLearn = false;   // the case page's arrow steps back only when Learn is right behind it
  VIEWS_.forEach(x=>{ $('#v-'+x).hidden = x!==v; });
  // a different tab opens at its top (a case page goes back to your place on Learn, below)
  if (v!==shownV){ if (shownV && !$('#v-learn').closest('#app2,#app3').hidden) window.scrollTo(0,0); shownV = v; }
  if (v!=='prefs' && v!=='case') lastTab = v; if (v==='prefs') renderSettings(); if (v==='case'){ renderCasePage(); window.scrollTo(0,0); }
  $('#gearBtn').setAttribute('aria-current', v==='prefs' ? 'page' : 'false'); if (!$('#helpSheet').hidden) Help.close();
  document.querySelectorAll('nav.tabs a').forEach(a=>a.setAttribute('aria-current', a.getAttribute('href')==='#'+(v==='case'?'learn':v)?'page':'false'));
  if(v==='cards'){ if(cardMode==='pick') showPick(); else if(!cardCur) nextCard(); else if(!cardShown) renderCard(); }
  if(v==='timer'){ { const c = $('#tGroups [aria-pressed="true"]'); if (c) $('#tGroups').scrollLeft = c.offsetLeft - 60; } tEntryShow(); if(tKind==='alg' && tCase && tPair && !myAlgs(tCase).includes(tPair.ak) && tState==='idle') tCase=null; renderCaseStats(); if(tPrac!=='algs') renderPrac(); if(!tCase || (tPrac!=='algs' && fsCur && fsCur.key!==fsKey())) newScramble(); }
  if(v==='onelook') { renderOl(); olStats(); }
  if(v==='solve') SV.show(); if(v==='stats') SV.stats();
  if(v==='learn'){ renderLearn(); if (nxWas){ NextFx.enter($('#nextUp'), nxWas); nxWas = null; } if (learnScroll){ const y = learnScroll; learnScroll = 0; window.scrollTo(0, y); } }
  document.body.classList.remove('focus'); Wake.set(D.prefs.wake!==false && ['cards','timer','solve','onelook'].includes(v)); Toast.hide();
  const act=document.querySelector('nav.tabs a[aria-current="page"]'); if(act && act.scrollIntoView && NAV.scrollWidth>NAV.clientWidth) act.scrollIntoView({block:'nearest', inline:'nearest'}); navFade(); CubeLab.tabs(NAV);
}
window.addEventListener('hashchange', () => CubeLab.navigate(route, $('#v-learn').closest('#app2,#app3')));
