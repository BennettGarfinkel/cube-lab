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
$('#ctExport').addEventListener('click', async ()=>{ const txt = CubeLab.cstFile(), m = $('#ctExpMsg'), d = new Date(), name = `cstimer_cubelab_${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.txt`;
  const fallback = why => { const out = $('#ctOut'); out.hidden = false; out.value = txt; out.focus(); out.select(); m.className = 'msg'; m.textContent = why + ' The file text is below: copy it into a .txt file.'; };
  let dl = null; try { dl = await CubeLabHost.use('downloads'); } catch(e){}
  if (!dl){ fallback("Saving files isn't available here."); return; }
  try { await dl.save({filename:name, data:txt}); m.className = 'msg ok'; m.textContent = 'Saved ' + name + '.'; } catch(e){ fallback("Couldn't save the file."); } });

