// ---- progress over days, shared by every puzzle's stats ----
const labRoom = l => Math.max(52, Math.ceil(Math.max(0, ...l.map(t=>t.length))*6.7) + 10);
const dayNum = d => d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
const dl = d => d.toLocaleDateString(undefined, {month:'short', day:'numeric'});
// Line chart over days. series: {vals (null = no point), color, line, dots, width, tip(k)}. o: {ms, zero, label}
function drawDays(el, days, series, o){
  const W = Math.max(280, Math.round(el.clientWidth || 600)), H = o.h || 180, R = 14, T = 12, B = 26; let L = o.ms ? 52 : 36;
  const all = series.flatMap(sr=>sr.vals).filter(v=>v!==null && isFinite(v));
  let lo = o.zero ? 0 : Math.min(...all), hi = Math.max(...all);
  if (o.ms){ if (hi-lo < 500){ lo -= 250; hi += 250; } const pad = (hi-lo)*0.1; lo = o.zero ? 0 : Math.max(0, lo-pad); hi += pad; }
  else { hi = Math.max(hi, lo + 4); hi += (hi-lo)*0.08; }
  const n = days.length, x = k => L + (n===1 ? (W-L-R)/2 : k*(W-L-R)/(n-1)), y = v => T + (1-(v-lo)/(hi-lo))*(H-T-B);
  const step = o.ms ? ([100,200,250,500,1000,2000,5000,10000,20000,30000,60000].find(st=>(hi-lo)/st <= 4) || 120000) : ([1,2,5,10,20,25,50,100,200,500].find(st=>(hi-lo)/st <= 4) || 1000);
  const fy = o.ms ? fmtTime : v=>String(v);
  if (o.ms) L = labRoom([Math.floor(hi/step)*step, Math.ceil(lo/step)*step].map(fmtTime));
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">`;
  for (let v = Math.ceil(lo/step)*step; v <= hi; v += step) g += `<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)" font-family="var(--f-mono)">${fy(v)}</text>`;
  g += `<text x="${L}" y="${H-6}" font-size="11" fill="var(--muted)">${dl(days[0])}</text>` + (n>1 ? `<text x="${W-R}" y="${H-6}" text-anchor="end" font-size="11" fill="var(--muted)">${dl(days[n-1])}</text>` : '');
  for (const sr of series){
    if (sr.line !== false){ let d = '', pen = false; sr.vals.forEach((v,k)=>{ if (v!==null && isFinite(v)){ d += (pen?'L':'M') + x(k).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; } else if (!sr.join) pen = false; });
      if (d) g += `<path class="draw" pathLength="1" d="${d}" fill="none" stroke="${sr.color}" stroke-width="${sr.width||2}" stroke-linejoin="round" stroke-linecap="round"/>`; }
    if (sr.dots) sr.vals.forEach((v,k)=>{ if (v!==null && isFinite(v)) g += `<circle class="pop" style="--i:${k}" cx="${x(k).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${sr.r||4}" fill="${sr.color}" stroke="var(--surface)" stroke-width="2">${sr.tip ? `<title>${esc(sr.tip(k))}</title>` : ''}</circle>`; }); }
  el.innerHTML = g + '</svg>'; }
// solves (oldest first) grouped by day: the last 30 days with one that counted, each with its best and average
function byDay(all, val){ const days = new Map(); for (const x of all){ const v = val(x); if (!isFinite(v)) continue; const d = new Date(x[2]*1000), k = dayNum(d); let e = days.get(k); if (!e) days.set(k, e = {d, ok:[], xs:[]}); e.ok.push(v); e.xs.push(x); }
  const list = [...days.values()].slice(-30); for (const e of list){ e.best = Math.min(...e.ok); e.mean = e.ok.reduce((a,b)=>a+b,0)/e.ok.length; } return list; }
function drawTrend(el, list){ if (list.length < 2){ el.innerHTML = '<p class="rec">Time solves on two different days and your trend shows here.</p>'; return; }
  drawDays(el, list.map(e=>e.d), [
    {vals:list.map(e=>e.mean), color:'var(--ink)'},
    {vals:list.map(e=>e.best), color:'var(--muted)', line:false, dots:true, tip:k=>`${dl(list[k].d)}: best ${fmtTime(list[k].best)}, average ${fmtTime(list[k].mean)}, ${list[k].ok.length} solve${list[k].ok.length===1?'':'s'}`}],
    {ms:true, label:'Best single and average for each day you practiced', h:190}); }
// each time your best single, ao5 or ao12 fell. lists: one per session (an average never spans two), DNFs already left out for practice.
// An average is dated by its last solve
// the first day there's nothing to draw a line to yet
const LEARN_SOON = '<p class="rec">The chart starts tomorrow, once there are two days to compare.</p>';
const PB_KS = [['s','Single'],['5','Ao5'],['12','Ao12']], pbKind = v => PB_KS.some(([k])=>k===v) ? v : 's';
function pbRuns(lists, k, val, avgOf){ const pts = [], n = k==='s' ? 1 : +k;
  for (const so of lists) for (let i=n-1; i<so.length; i++){ const t = so[i][2], v = n===1 ? val(so[i]) : avgOf(so.slice(i+1-n, i+1)); if (t && isFinite(v)) pts.push({t, v}); }
  // one row a day: the best it got to, and how much it fell since the day before it last did
  pts.sort((a,b)=>a.t-b.t); let pb = null; const out = []; for (const p of pts) if (pb===null || p.v < pb){ const l = out[out.length-1], same = l && dayNum(new Date(l.t*1000))===dayNum(new Date(p.t*1000)); if (same) out[out.length-1] = {...p, prev:l.prev}; else out.push({...p, prev:pb}); pb = p.v; } return out; }
const pbSeg = k => PB_KS.map(([v,l])=>`<button aria-pressed="${v===k}" data-pbk="${v}">${l}</button>`).join('');
const pbRows = (pbs, k) => pbs.length ? pbs.slice(-6).reverse().map(p=>`<div><span>${new Date(p.t*1000).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</span><span class="mono">${fmtTime(p.v)}${p.prev!==null?` <span class="stats">−${fmtTime(p.prev-p.v)}</span>`:''}</span></div>`).join('') : `<p class="rec">${k==='s' ? 'No finished solves yet.' : `Your first ao${k} needs ${k} solves in one session.`}</p>`;
// consistency: how spread out a list of times (ms, DNFs already left out, oldest first) is, and a histogram of them
function consistHTML(v, fmt, W){
  const n = v.length; if (n < 5) return {sum:'', html:'<p class="rec">Time at least 5 solves in this session to see how consistent you are.</p>'};
  const s = v.slice().sort((a,b)=>a-b), mean = v.reduce((a,b)=>a+b,0)/n, sdOf = l => { const m = l.reduce((a,b)=>a+b,0)/l.length; return Math.sqrt(l.reduce((a,b)=>a+(b-m)*(b-m),0)/Math.max(1, l.length-1)); }, sd = sdOf(v);
  const q = p => { const i = (n-1)*p, a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b]-s[a])*(i-a); };
  // bars of one round width, at most 12 of them; the odd far-off time goes in the first or last bar
  const lo0 = q(.02), hi0 = q(.98), span = Math.max(hi0-lo0, 1);
  const w = [10,20,50,100,200,250,500,1000,2000,2500,5000,10000,15000,30000,60000,120000,300000].find(x=>span/x <= 12) || 600000;
  const lo = Math.floor(lo0/w)*w, nb = Math.max(1, Math.floor((hi0-lo)/w)+1), cnt = Array(nb).fill(0);
  for (const x of v) cnt[Math.min(nb-1, Math.max(0, Math.floor((x-lo)/w)))]++;
  W = Math.max(260, Math.round(W || 600)); const H = 132, B = 22, T = 16, max = Math.max(...cnt), bw = (W-8)/nb, mi = Math.min(nb-1, Math.max(0, Math.floor((mean-lo)/w)));
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="How many of these solves fell in each time range">`;
  cnt.forEach((c,i)=>{ const h = c ? Math.max(2, c/max*(H-B-T)) : 0, x = 4 + i*bw;
    g += `<rect x="${(x+1.5).toFixed(1)}" y="${(H-B-h).toFixed(1)}" width="${Math.max(1, bw-3).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${i===mi?'var(--accent)':'var(--ink)'}" opacity="${i===mi?1:.72}"><title>${fmt(lo+i*w)} to ${fmt(lo+(i+1)*w)}: ${c} solve${c===1?'':'s'}</title></rect>`;
    if (c && bw >= 18) g += `<text x="${(x+bw/2).toFixed(1)}" y="${(H-B-h-4).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="var(--muted)" font-family="var(--f-mono)">${c}</text>`; });
  g += `<line x1="4" x2="${W-4}" y1="${H-B}" y2="${H-B}" stroke="var(--line)"/>`;
  const lab = (x, t, a) => `<text x="${x.toFixed(1)}" y="${H-6}" text-anchor="${a}" font-size="11" fill="var(--muted)" font-family="var(--f-mono)">${t}</text>`;
  g += lab(4, fmt(lo), 'start') + lab(W-4, fmt(lo+nb*w), 'end'); if (nb >= 4) g += lab(4+Math.round(nb/2)*bw, fmt(lo+Math.round(nb/2)*w), 'middle');
  g += '</svg>';
  const pct = Math.round(sd/mean*100);
  let more = ''; if (n >= 40){ const h = Math.floor(n/2), a = sdOf(v.slice(0, h)), b = sdOf(v.slice(-h)); if (Math.abs(a-b) > Math.max(30, a*.08)) more = ` Your last ${h} are ${b < a ? 'more' : 'less'} consistent than the ${h} before (σ ${fmt(b)}, was ${fmt(a)}).`; }
  const html = `<div class="splits three"><span><i>Mean</i><b>${fmt(mean)}</b></span><span><i>Spread <var style="font-style:normal;text-transform:none;letter-spacing:0">σ</var></i><b>${fmt(sd)}</b><small>${pct}% of your mean</small></span><span><i>Middle 80%</i><b>${fmt(q(.1))} to ${fmt(q(.9))}</b></span></div>`
    + `<div class="histo">${g}</div><p class="rec">The yellow bar holds your mean. A smaller spread means steadier solves. Under about 10% of your mean is steady.${more}</p>`;
  return {sum:`σ ${fmt(sd)}`, html}; }
