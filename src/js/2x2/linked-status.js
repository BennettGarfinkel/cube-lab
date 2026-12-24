// ---- linked statuses: Ortega OLL is the same as the 3x3's OCLL (Sune is OLL 27 and so on) ----
const LINK3 = {'ORT-OLL-1':'OLL-27','ORT-OLL-2':'OLL-26','ORT-OLL-3':'OLL-21','ORT-OLL-4':'OLL-22','ORT-OLL-5':'OLL-23','ORT-OLL-6':'OLL-24','ORT-OLL-7':'OLL-25'};   // the 3x3 case each is linked to
{ const TO3 = LINK3;
  const FROM3 = Object.fromEntries(Object.entries(TO3).map(([a,b])=>[b,a])); let snap = {};
  const take = () => { snap = {}; for (const id of Object.keys(TO3)) snap[id] = status(id); };
  onSave = () => { for (const id of Object.keys(TO3)) if (status(id) !== snap[id]){ snap[id] = status(id); StatusLink.send('3', TO3[id], status(id)); } };
  StatusLink.on('2', (id2, st, keepHigher, from) => { const id = TO3[id2] ? id2 : FROM3[id2]; if (!id || preReset(D, keepHigher, from) || status(id)===st || (keepHigher && ST_RANK[status(id)] >= ST_RANK[st])) return;
    setSt(id, st, from); snap[id] = status(id); save(); try { if (!$('#v-learn').hidden) renderLearn(); renderProgress(); } catch(e){} });
  take(); setTimeout(()=>{ for (const id of Object.keys(TO3)) if (status(id)!=='new') StatusLink.send('3', TO3[id], status(id), true, stFrom(id)); }, 0); }
