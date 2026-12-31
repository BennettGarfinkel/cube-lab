// ---- backups and csTimer ----
const applyTheme = () => { const t = D.prefs.theme; if (t==='light' || t==='dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
function importData(d){ if (!d || typeof d!=='object' || !d.events || typeof d.events!=='object') return; Tabs.take(); for (const k of Object.keys(D)) delete D[k]; Object.assign(D, {v:1, ev:'444', events:{}, prefs:{}, act:{}, status:{}, times:{}, prac:{}}, JSON.parse(JSON.stringify(d))); fixData(); save(); Lab.reset(); if (started){ if (view==='prefs') renderSettings(); else render(false); paint(); } }
// a csTimer solve is [[penalty, ms], scramble, comment, unix seconds]; penalty 0 ok, 2000 for +2, -1 for DNF
const cstSessions = () => { const out = [];
  for (const [id, name, cst] of EVENTS){ const e = D.events[id]; if (!e || !Array.isArray(e.sessions)) continue;
    for (const s of e.sessions) if (s.solves.length) out.push({name: name + ' ' + s.name, type: cst, solves: s.solves.map(x => [[x[1]===2 ? -1 : x[1]===1 ? 2000 : 0, x[0], ...(Array.isArray(x[4]) ? x[4].slice(0, -1).reverse() : x[4] ? [x[4]] : [])], x[3]||'', '', x[2]])}); }
  return out; };
// importing: js/page/cstimer.js reads the file; here each solve gets its memo (blind) or its splits
function fromCst(ev, x){ const r = [x.ms, x.pen, x.at, x.scr.slice(0, ev in RELAY ? 9000 : 2000)], e = x.extra.slice().reverse();
  if (BLIND[ev]){ if (e.length===1 && e[0] > 0 && e[0] < x.ms) r.push(e[0]); }
  else if (e.length && (ev in RELAY || (STEPS[ev] || []).length===e.length+1 || (BIGS.includes(ev) && YSTEPS.length===e.length+1)) && [...e, x.ms].every((v, i, l)=>v > (i ? l[i-1] : 0))) r.push([...e, x.ms]);
  return r; }
const cstIn = {sessions:ev=>D.events[ev] ? D.events[ev].sessions : [], add(list){ for (const [ev, ss] of list){ const e = evData(ev); for (const z of ss){ e.sessions.push({id:z.id, name:z.name, solves:z.solves.map(x=>fromCst(ev, x))}); e.cur = z.id; } if (BLIND[ev]) D.prefs.blind = true; }
  open = null; pbNote = ''; save(); if (started){ render(false); if (view==='prefs') renderSettings(); } }};
const days = () => { const set = new Set(Object.keys(D.act||{})); for (const e of Object.values(D.events||{})) for (const s of (e.sessions||[])) for (const x of (s.solves||[])) if (x[2]) set.add(dayKey(x[2]*1000)); return [...set]; };
let started = false;
function start(){ if (started) return; started = true; render(false); newScramble(); }
CubeLab.register('m', {events:()=>EVENTS.map(([id, name, cst])=>({id, name, cst, kind: id in RELAY ? 'relay' : BLIND[id] ? 'blind' : Lab.has(id) ? 'full' : 'solves'})), extras:()=>XTRA, event:id=>{ if (D.ev !== id) pickEv(id); }, getEvent:()=>D.ev, eventName:()=>rel() ? 'Relays' : EV[D.ev].name, blindOn:()=>!!D.prefs.blind, relay:()=>D.prefs.relay in RELAY ? D.prefs.relay : 'rminic', exportData:()=>{ Tabs.take(); return JSON.parse(JSON.stringify(D)); }, merge:Tabs.merge, clean:o => { fixData(o); return o; }, ownMax:OWN_MAX, importData, cstSessions, cstIn, days, leave(){ if (state==='running') stop(); cancelInsp(); cancelHold(); Lab.stop(); Lab.closeAll(); Wake.set(false); }, prefs:()=>D.prefs, save,
  afterShared(){ applyTheme(); CubeLab.applyAnim(); if (started){ renderEntry(); if (view==='prefs') renderSettings(); else renderSessions(); } }, show(){ start(); route(); if (state==='idle') setS('idle'); }, applyTheme, getTheme:()=>D.prefs.theme, setTheme:t=>{ D.prefs.theme=t; save(); applyTheme(); }});
