function fmtTime(ms){ if (ms===null || ms===undefined) return '–'; if (!isFinite(ms)) return 'DNF'; const c = Math.round(+(ms/10).toFixed(6)), m = Math.floor(c/6000), s = ((c - m*6000)/100).toFixed(2); return m ? m + ':' + s.padStart(5,'0') : s; }
// a typed time: 1234 is 12.34, 10523 is 1:05.23, a + at the end is a +2, and DNF works too (Solve and More)
function parseTyped(raw){ let t = raw.trim().toLowerCase().replace(/\s+/g,''); if (!t) return null;
  if (/^dnf/.test(t)){ const r = t.slice(3).replace(/[()]/g,''); const v = r ? parseTyped(r) : null; return {ms: v ? v.ms : 0, pen:2}; }
  let pen = 0; if (t.endsWith('+')){ pen = 1; t = t.replace(/\+2?$|\+$/,''); } if (t.endsWith('+2')){ pen = 1; t = t.slice(0,-2); }
  let ms;
  if (/^\d+$/.test(t)){ const d = t.padStart(3,'0'), cs = +d.slice(-2), sec = +d.slice(-4,-2) || 0, min = +d.slice(0,-4) || 0; if (sec >= 60 && min) return null; ms = ((min*60 + sec)*100 + cs)*10; }
  else { const m = t.match(/^(?:(\d+):)?(\d+(?:\.\d{1,3})?|\.\d{1,3})$/); if (!m) return null; const sec = parseFloat(m[2]); if (m[1] && sec >= 60) return null; ms = Math.round(((+m[1]||0)*60 + sec)*1000); }
  if (!(ms > 0) || ms > 3600000) return null; return {ms, pen}; }
// How to record times (Settings): one choice shared by every puzzle. Where a choice can't be used, that spot uses the timer.
const entryOpts = (splits, cube) => [['timer','Timer'], ...(splits ? [['split','Splits']] : []), ['type','Type'], ...(cube ? [['cube','Smart cube']] : [])];
const entryOn = (opts, v) => opts.some(([k])=>k===v) ? v : 'timer';
const entrySeg = (opts, v) => opts.map(([k,l])=>`<button aria-pressed="${entryOn(opts, v)===k}" data-en="${k}">${l}</button>`).join('');
const ENTRY_NOTE = {timer:'Hold, then let go to start. Tap or press any key to stop.',
  split:'Tap as each step of a solve ends, to see where your time goes. The Case timer and drills use the plain timer.',
  type:'Type times from your own timer, on Solve, the Case timer and drills.',
  cube:'A Bluetooth smart cube starts and stops Solve and times Case timer algs. Drills use the timer.'};
// a typed time in the Case timer or a drill: counts like a timed one, with any +2 or DNF put on after
function caseTyped(o){ const i = o.input, m = o.msg, v = parseTyped(i.value);
  if (!o.ready()){ m.textContent = 'Wait for the case, then add your time.'; return; }
  if (!v){ m.textContent = "That isn't a time. Try 123 for 1.23, 1234 for 12.34, 1.23+ for a +2, or DNF."; return; }
  if (v.pen===2 && !o.pens()){ m.textContent = "Drills don't keep DNFs. Tap New scramble to skip this one."; return; }
  if (v.pen===2 && !v.ms){ m.textContent = 'Type the time with it, like DNF 1.85, so it still counts if you change it to OK.'; return; }
  i.value = ''; o.add(v.pen===1 && !o.pens() ? v.ms + 2000 : v.ms, o.pens() ? ['', '+2', 'DNF'][v.pen] : '');
  m.textContent = 'Added. Digits only: 123 is 1.23, 1234 is 12.34. Add + for a +2, or type DNF.'; i.focus(); }
