// What the letters mean: a small cube per move, the turning part in yellow and an arrow for which way it goes. n: 2 or 3
function moveSVG(n, m){ const c30 = Math.cos(Math.PI/6), sc = 30, P = (x,y,z) => [60 + (x-z)*c30*sc, 62 + (-y + (x+z)/2)*sc], h = 2/n, at = k => -1 + h*(k+.5), last = n-1;
  const inL = {R:(x)=>x===last, L:(x)=>x===0, U:(x,y)=>y===last, D:(x,y)=>y===0, F:(x,y,z)=>z===last, B:(x,y,z)=>z===0, M:(x)=>x===1, r:(x)=>x>0, x:()=>true, y:()=>true, z:()=>true}[m];
  const q = (pts, on) => `<polygon points="${pts.map(p=>P(...p).map(v=>v.toFixed(1)).join(',')).join(' ')}" fill="var(--s-${on ? 'U' : 'X'})" stroke="var(--s-edge)" stroke-width="1.2" stroke-linejoin="round"/>`;
  let g = ''; for (let a=0; a<n; a++) for (let b=0; b<n; b++){ const u = at(a), v = at(b), e = h/2*.93;
    g += q([[u-e,1,v-e],[u+e,1,v-e],[u+e,1,v+e],[u-e,1,v+e]], inL(a,last,b)) + q([[u-e,v-e,1],[u+e,v-e,1],[u+e,v+e,1],[u-e,v+e,1]], inL(a,b,last)) + q([[1,v-e,u-e],[1,v-e,u+e],[1,v+e,u+e],[1,v+e,u-e]], inL(last,b,a)); }
  const o = at(last), w = at(0), A = {R:[[o,-.75,1],[o,.75,1]], L:[[w,.75,1],[w,-.75,1]], U:[[.75,o,1],[-.75,o,1]], D:[[-.75,w,1],[.75,w,1]], F:[[-.75,1,o],[.75,1,o]], B:[[.75,1,w],[-.75,1,w]], M:[[0,.75,1],[0,-.75,1]],
    r:[[h/2,-.75,1],[h/2,.75,1]], x:[[0,-.75,1],[0,.75,1]], y:[[.75,0,1],[-.75,0,1]], z:[[-.75,1,0],[.75,1,0]]}[m];
  const [x1,y1] = P(...A[0]), [x2,y2] = P(...A[1]), L = Math.hypot(x2-x1, y2-y1), ux = (x2-x1)/L, uy = (y2-y1)/L, pt = (d, k) => `${(x2-ux*d-uy*k).toFixed(1)},${(y2-uy*d+ux*k).toFixed(1)}`;
  return `<svg viewBox="4 0 112 124" class="gpic" aria-hidden="true">${g}<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(x2-ux*8).toFixed(1)}" y2="${(y2-uy*8).toFixed(1)}" stroke="var(--s-edge)" stroke-width="4.5" stroke-linecap="round"/><polygon points="${pt(-1,0)} ${pt(12,8)} ${pt(12,-8)}" fill="var(--s-edge)"/></svg>`; }
// the start card for someone new to a puzzle or method, and the Guides menu. A step or guide: {t, sub, done, attr} (attr: what tapping it does)
const guideRow = (g, n) => `<button class="grow" ${g.attr}><span><b>${n ? n+'. ' : ''}${g.t}</b>${g.sub ? `<small>${g.sub}</small>` : ''}</span><i class="${g.done ? 'ok' : ''}" aria-hidden="true">${g.done ? '✓' : '›'}</i>${g.done ? '<span class="sr">Read</span>' : ''}</button>`;
const startHTML = (title, steps) => { const next = steps.find(x=>!x.done) || steps[steps.length-1];
  return `<h3>${title}</h3>${steps.map((x, i)=>guideRow(x, i+1)).join('')}<div class="row"><button class="btn sm" ${next.attr}>${steps.some(x=>x.done) ? 'Continue' : 'Start here'}</button><button class="linkbtn" data-gknow>I know this</button></div>`; };
function movesHTML(n){ const fig = (m, t) => `<figure>${moveSVG(n, m)}<figcaption><b>${m}</b> ${t}</figcaption></figure>`;
  return `<section><h3>One letter, one side</h3><p>Each letter turns one side a quarter turn clockwise, as if you were looking straight at that side. The yellow part is what moves.</p>
      <div class="gfigs six">${fig('R','right')}${fig('L','left')}${fig('U','top (up)')}${fig('D','bottom (down)')}${fig('F','front')}${fig('B','back')}</div></section>
    <section><h3>What comes after the letter</h3><ul><li><b>R</b> is one quarter turn clockwise.</li><li><b>R'</b> (say "R prime") is one quarter turn the other way.</li><li><b>R2</b> is a half turn. Either way ends up the same.</li></ul></section>
    <section><h3>Try it</h3><ul><li>Read left to right. <b>R U R' U'</b> is right side up, top left, right side back down, top back.</li><li>Do it six times in a row on a solved cube and the cube is solved again.</li></ul></section>
    <section><h3>Letters you'll see less often</h3>${n===3 ? `<div class="gfigs">${fig('r','two right layers')}${fig('M','middle slice, same way as L')}</div>` : ''}<div class="gfigs">${fig('x','whole cube, like R')}${fig('y','whole cube, like U')}${fig('z','whole cube, like F')}</div>
      ${n===3 ? '<ul><li>Any small letter (<b>r</b>, <b>l</b>, <b>u</b>, <b>d</b>, <b>f</b>, <b>b</b>) turns that side and the slice next to it together. Some sites write it <b>Rw</b>.</li><li><b>S</b> is the slice behind the front, turned like F. <b>E</b> is the slice above the bottom, turned like D.</li></ul>' : ''}</section>`; }
// ms as a time, rounded to hundredths before the minutes are split off, so 59.996 is 1:00.00 and never 60.00
