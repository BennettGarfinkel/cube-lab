const fmtT = ms => (ms/1000).toFixed(2);
const tBox = $('#tBox');
const HINTS = {idle:'Hold, then let go to start', holding:'Keep holding… (slide off or Esc to cancel)', ready:'Let go to start · slide off to cancel', running:'Tap or press any key to stop', stopped:'Let go'};
// Attack: the alg list fills the screen while the clock runs. It scrolls, and touching it doesn't stop the timer.
const atkOn = () => tKind==='atk' && tPrac==='algs';
function setTState(s){ tState=s; CubeLab.focusMode(s==='running', tBox); { const on = s==='running' && atkOn(), was = document.body.classList.contains('atkrun'); document.body.classList.toggle('atkrun', on); if (on && !was){ const l = $('#tHold .atklist'); if (l) l.scrollTop = 0; } } ['holding','ready','running'].forEach(k=>tBox.classList.toggle(k, s===k)); $('#tHint').textContent = s==='idle' && !tCase ? 'Nothing to time yet. Check Options.' : s==='running' && atkOn() ? 'Tap here or press any key to stop' : HINTS[s]; 
  // the Connect smart cube panel steps aside while you hold and time a case (a connected cube keeps its panel, it's timing you)
  { const tc = $('#tCube'); let conn = false; try { conn = SC.connected; } catch(e){} if (tc) tc.classList.toggle('tbusy', ['holding','ready','running'].includes(s) && !conn); } }
function tick(){ $('#tTime').textContent=fmtT(performance.now()-tStart); tRaf=requestAnimationFrame(tick); }
function holdStart(){ if(tState!=='idle'||!tCase||!tReady||tTyping()) return; dr = null; tBox.classList.remove('ready'); setTState('holding'); $('#tTime').textContent='0.00'; clearTimeout(tHoldT); tHoldT=setTimeout(()=>{ if(tState==='holding') setTState('ready'); }, 300); }
function holdEnd(){ clearTimeout(tHoldT); if(tState==='ready'){ tStart=performance.now(); setTState('running'); $('#tResult').hidden=true; tick(); } else if(tState==='holding'||tState==='stopped') setTState('idle'); }
