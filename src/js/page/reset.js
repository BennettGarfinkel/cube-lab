// Reset data, at the bottom of every puzzle's Settings: pick what to erase, see what that is, then tap twice. Undo is offered right after.
(() => {
  const NAME = {'2': '2x2', '3': '3x3', m: 'Other puzzles', all: 'Everything'}, listOf = k => k === 'all' ? ['2', '3', 'm'] : [k], nameOf = k => k === 'all' ? 'everything' : k === 'm' ? 'the other puzzles' : NAME[k];
  const len = o => Object.keys(o || {}).length, sum = (o, f) => Object.values(o || {}).reduce((n, x) => n + f(x), 0);
  function tally(list){ const t = {solves: 0, learned: 0, learning: 0, times: 0, cards: 0, looks: 0, algs: 0, notes: 0, other: 0};
    for (const pz of list){ const d = CubeLab.dataOf(pz), ss = pz === 'm' ? Object.values(d.events || {}).flatMap(e => e.sessions || []) : d.sessions || [];
      t.solves += ss.reduce((n, s) => n + s.solves.length, 0); if (ss.length > 1 && pz !== 'm') t.other++; t.other += len(d.act);
      for (const st of Object.values(d.status)) if (st === 'learned' || st === 'mastered') t.learned++; else if (st === 'learning') t.learning++;
      t.times += sum(d.times, a => a.length) + sum(d.prac, a => a.length) + sum(d.atk, a => a.length);
      t.cards += sum(d.cards, c => (c.h || 0) + (c.m || 0)) + sum(d.recog, a => a.length) + ((d.rd || {}).n || 0); t.looks += (d.ol || {}).n || 0;
      t.algs += len(d.custom) + sum(d.also, a => a.length); t.notes += len(d.notes); t.other += len(d.cstat) + len(d.crs); }
    return t; }
  const n = (k, one, many) => k ? k.toLocaleString() + ' ' + (k === 1 ? one : many || one + 's') : '';
  const parts = t => [n(t.solves, 'solve'), n(t.learned, 'learned case'), n(t.learning, 'case in progress', 'cases in progress'), n(t.times, 'drill time'), n(t.cards, 'flashcard answer'), n(t.looks, 'One-look round'), n(t.algs, 'alg choice'), n(t.notes, 'note')].filter(Boolean);
  const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  for (const [pz, root] of [['2', 'app2'], ['3', 'app3'], ['m', 'appM']]){
    const d = document.createElement('details'); d.className = 'sdrop rsBox'; let pick = pz, armed = false;
    d.innerHTML = `<summary>Reset data</summary>
      <p class="lede" style="font-size:13.5px">Erases your progress on this device only, so any other device keeps its own. Your settings stay as they are.</p>
      <div class="seg rsPick" role="group" aria-label="What to reset" style="align-self:flex-start">${Object.entries(NAME).map(([k, l]) => `<button type="button" data-rs="${k}">${l}</button>`).join('')}</div>
      <p class="stats rsWhat"></p>
      <div class="row"><button type="button" class="btn alt bkFile">Save backup file</button><button type="button" class="btn rsGo"></button></div>
      <p class="msg bkSendMsg" aria-live="polite"></p><p class="msg rsMsg" aria-live="polite"></p>`;
    const $ = q => d.querySelector(q), go = $('.rsGo'), msg = $('.rsMsg');
    const draw = () => { armed = false; const t = tally(listOf(pick)), p = parts(t), any = p.length > 0 || t.other > 0;
      d.querySelectorAll('[data-rs]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rs === pick)));
      $('.rsWhat').textContent = !any ? (pick === 'all' ? 'Nothing is saved yet.' : `Nothing is saved in ${NAME[pick]} yet.`)
        : (p.length ? `This erases ${join(p)}${t.solves ? ', along with your sessions' : ''}.` : 'This erases your practice history.') + (pick === '3' || pick === 'all' ? ' For the 3x3, that covers CFOP, Roux, ZZ and the extra sets.' : '');
      go.textContent = `Reset ${nameOf(pick)}`; go.className = 'btn alt rsGo'; go.disabled = !any; msg.className = 'msg rsMsg'; msg.textContent = ''; };
    d.addEventListener('toggle', () => { pick = pz; $('.bkSendMsg').textContent = ''; if (d.open) draw(); });
    $('.rsPick').addEventListener('click', e => { const b = e.target.closest('[data-rs]'); if (b){ pick = b.dataset.rs; draw(); } });
    go.addEventListener('click', () => {
      if (!armed){ armed = true; go.textContent = `Tap again to erase ${nameOf(pick)}`; go.className = 'btn bad rsGo'; msg.className = 'msg err rsMsg'; msg.textContent = "You'll have 10 seconds to undo it. After that, only a backup can bring it back."; return; }
      const what = nameOf(pick), undo = CubeLab.resetData(listOf(pick)); draw(); msg.className = 'msg ok rsMsg'; msg.textContent = `Reset ${what}.`;
      Toast.show(`Reset ${what}`, () => { undo(); draw(); msg.className = 'msg ok rsMsg'; msg.textContent = 'Your progress is back.'; }, 10000); });
    const bk = document.querySelector(`#${root} #ctBox`); bk.parentNode.appendChild(d);
  }
})();
