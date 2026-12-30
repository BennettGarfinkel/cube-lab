// Backup: short online code, backup file (share sheet where there is one), and opening a backup file
(() => {
  const box = el => el.closest('details');
  const say = (d, t, cls) => { const m = d.querySelector('.bkSendMsg'); m.className = 'msg bkSendMsg' + (cls ? ' ' + cls : ''); m.textContent = t; };
  async function saveFile(tell) {
    const code = await CubeLab.backupCode(), day = new Date().toLocaleDateString('en-CA');
    const file = new File([code], 'cube-lab-backup-' + day + '.txt', { type: 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (err) { if (err && err.name !== 'AbortError') tell("Couldn't open the share menu.", 'err'); return; }
      CubeLab.bkSet({ at: Date.now() }); remind(); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    CubeLab.bkSet({ at: Date.now() }); tell('Saved ' + file.name + ' to your downloads.', 'ok'); setTimeout(remind, 4000); }
  // Learn: a line that says when it's time for a backup file
  function remind() { const t = CubeLab.backupDue(); document.querySelectorAll('.bkRem').forEach(r => { r.hidden = !t; if (t) r.firstChild.textContent = t; }); }
  remind(); addEventListener('hashchange', remind);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') remind(); });
  // Merge: one tap, since nothing here is replaced, and Undo stays next to the result
  let undo = null, merging = false;
  async function merge(d) { if (merging) return; merging = true; const ta = d.querySelector('textarea:not([readonly])'), m = d.querySelector('#bkMsg'), put = (t, cls) => { m.className = 'msg' + (cls ? ' ' + cls : ''); m.textContent = t; };
    ta.dispatchEvent(new Event('input', { bubbles: true })); put('Checking...'); undo = null;
    try { const parts = await CubeLab.parseBackup(ta.value);
      if (!parts) { put(CubeLab.backupError() || "That code isn't valid. Enter the 6-character short code, or paste the whole full code (it starts with CUBELAB).", 'err'); return; }
      const got = CubeLab.mergeBackup(parts), n = (k, w) => k ? k.toLocaleString() + ' ' + w + (k === 1 ? '' : 's') : ''; ta.value = '';
      if (!got) { put('Nothing new. This device already has everything in that backup.', 'ok'); return; }
      const added = [n(got.solves, 'solve'), n(got.drills, 'drill time')].filter(Boolean).join(' and ');
      put('Merged. ' + (added ? 'Added ' + added + (got.learned ? ', and updated your learned cases.' : '.') : got.learned ? 'Updated your learned cases.' : 'Updated the smaller details.') + ' ', 'ok');
      undo = got.undo; const b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn bkUndo'; b.textContent = 'Undo'; m.appendChild(b);
      d.querySelector('#bkOut').value = await CubeLab.backupCode(); }
    catch (err) { console.error(err); put("Couldn't merge that backup.", 'err'); }
    finally { merging = false; } }
  document.addEventListener('click', async e => {
    const mb = e.target.closest('.bkMerge'), ub = e.target.closest('.bkUndo'); if (mb) return merge(box(mb));
    if (ub && undo) { const f = undo, d = box(ub), m = d.querySelector('#bkMsg'); undo = null; f(); m.className = 'msg ok'; m.textContent = 'Undone. Anything you did since the merge is still here.'; d.querySelector('#bkOut').value = await CubeLab.backupCode(); return; }
    const sb = e.target.closest('.bkShort'), fb = e.target.closest('.bkFile');
    if (sb) { const d = box(sb); sb.disabled = true; d.querySelector('.bkCodeBox').hidden = true; say(d, 'Making a code...');
      const r = await CubeLab.shortCode(); sb.disabled = false;
      if (!r) { say(d, CubeLab.backupError(), 'err'); return; }
      say(d, '');
      d.querySelector('.bkCode').textContent = r.code;
      d.querySelector('.bkCodeNote').textContent = 'Works until ' + r.exp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + ' tomorrow. On the other device, open Settings, then Backup and restore, and enter it.';
      d.querySelector('.bkCodeBox').hidden = false; sb.textContent = 'Get a new code'; }
    if (fb) { const d = box(fb); say(d, ''); saveFile((t, cls) => say(d, t, cls)); }
    const nw = e.target.closest('.bkNow'); if (nw) saveFile(t => { nw.parentNode.firstChild.textContent = t; });
    if (e.target.closest('.bkLater')) { CubeLab.bkSet({ later: Date.now() + 14 * 864e5 }); remind(); }
  });
  document.addEventListener('change', async e => {
    const inp = e.target.closest && e.target.closest('.bkOpen'); if (!inp || !inp.files || !inp.files[0]) return;
    const d = box(inp), ta = d.querySelector('textarea:not([readonly])'), txt = await inp.files[0].text(); inp.value = '';
    ta.value = txt.trim(); ta.dispatchEvent(new Event('input', { bubbles: true })); d.querySelector('#bkRestore').click();
  });
})();
