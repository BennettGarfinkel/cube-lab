// backup and restore (short codes and backup files are handled for every puzzle at the bottom of the page)
const encD = () => { const t = $('#bkOut'); return CubeLab.backupCode().then(v=>{ t.value = v; return v; }); };
$('#backup').addEventListener('toggle', ()=>{ if ($('#backup').open){ $('#bkOut').value = ''; encD(); } });
$('#bkCopy').addEventListener('click', async ()=>{ const t = $('#bkOut'), m = $('#bkCopyMsg');
  const done = s => { m.className = 'msg ok'; m.textContent = s; }, fb = () => { t.focus(); t.select(); done("Selected. Use your device's Copy to copy it."); };
  if (!t.value) await encD();
  try { navigator.clipboard.writeText(t.value).then(()=>{ done('Copied.'); encD(); }, fb); } catch(e){ fb(); } });
let bkArmed = false; const bkReset = () => { bkArmed = false; $('#bkRestore').textContent = 'Restore'; };
$('#bkInM').addEventListener('input', ()=>{ bkReset(); $('#bkMsg').textContent = ''; });
$('#bkRestore').addEventListener('click', async ()=>{ const m = $('#bkMsg'); m.className = 'msg'; m.textContent = 'Checking...'; const parts = await CubeLab.parseBackup($('#bkInM').value);
  if (!parts){ m.className = 'msg err'; m.textContent = CubeLab.backupError() || "That code isn't valid. Enter the 6-character short code, or paste the whole full code (it starts with CUBELAB)."; bkReset(); return; }
  const what = Object.keys(parts).map(p=>({'2':'2x2','3':'3x3',m:'the other puzzles'})[p]).join(' and ');
  if (!bkArmed){ bkArmed = true; $('#bkRestore').textContent = 'Tap again to replace'; m.className = 'msg err'; m.textContent = `This replaces all ${what} progress in this browser.`; return; }
  CubeLab.restoreBackup(parts); bkReset(); $('#bkInM').value = ''; encD(); m.className = 'msg ok'; m.textContent = `Restored your ${what} progress.`; });

