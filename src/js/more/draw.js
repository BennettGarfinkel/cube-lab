// ---------- More puzzles: drawing the scrambled state as a flat net or a 3D model you can drag ----------
const MoreDraw = (() => { const E = MoreEngine;
  const f2 = x => (Math.round(x*100)/100).toString();
  const pathOf = pts => 'M' + pts.map(p => f2(p[0]) + ' ' + f2(p[1])).join('L') + 'Z';
  // 2D shapes [{pts, fill, stroke?, sw?}] (y up) as one SVG
  function svg2D(shapes, extra, label){ let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const s of shapes) for (const [x,y] of s.pts){ x0 = Math.min(x0,x); x1 = Math.max(x1,x); y0 = Math.min(y0,-y); y1 = Math.max(y1,-y); }
    const pad = (x1-x0)*.03 + .02;
    const body = shapes.map(s => `<path d="${pathOf(s.pts.map(([x,y])=>[x,-y]))}" fill="${s.fill}" stroke="${s.stroke||'var(--s-edge)'}" stroke-width="${s.sw||1.2}" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('');
    return `<svg class="mnet" viewBox="${f2(x0-pad)} ${f2(y0-pad)} ${f2(x1-x0+2*pad)} ${f2(y1-y0+2*pad)}" role="img" aria-label="${label||'Scrambled puzzle'}">${body}${extra||''}</svg>`; }

  // ---- twisty puzzles ----
  function twistyNet(P, st, label){ const N = P._net || (P._net = E.unfold(P));
    if (P.faces.length === 6 && P.stickers.length % 6 === 0 && P.stickers.length > 30) return cubeNet(P, N, st, label);
    // each side pulled in a little from its neighbors, with rounded stickers
    const mid = P._nmid || (P._nmid = P.faces.map((f, k) => { const l = N.filter((q, i) => q && P.stickers[i].f === k).flat(); return l.length ? [0, 1].map(j => l.reduce((a, q) => a + q[j], 0)/l.length) : null; }));
    return svg2D(N.map((pts, i) => { if (!pts) return null; const m = mid[P.stickers[i].f]; return {pts:soft(pts.map(q => [m[0] + (q[0]-m[0])*.94, m[1] + (q[1]-m[1])*.94])), fill:P.colors[st[i]], sw:P.stickers.length > 100 ? 1.4 : 2}; }).filter(Boolean), '', label); }
  // a flat shape with its corners rounded and a hair of space around it
  const soft = pts => round(shrink(pts.map(q => [q[0], q[1], 0]), .95)).map(q => [q[0], q[1]]);
  // a cube's net: the same picture as the 2x2 and 3x3, with n tiles a side
  function cubeNet(P, N, st, label){ const n = Math.round(Math.sqrt(P.stickers.length/6)), all = N.flat(), x0 = Math.min(...all.map(q => q[0])), y1 = Math.max(...all.map(q => q[1])), F = (Math.max(...all.map(q => q[0])) - x0)/4, cell = 30/n, w = cell - .6, rx = Math.min(2.5, w*.27);
    let g = ''; N.forEach((pts, i) => { const cx = pts.reduce((a, q) => a + q[0], 0)/pts.length - x0, cy = y1 - pts.reduce((a, q) => a + q[1], 0)/pts.length, fx = Math.floor(cx/F), fy = Math.floor(cy/F), c = Math.floor((cx - fx*F)/F*n), r = Math.floor((cy - fy*F)/F*n);
      g += `<rect x="${f2(1 + fx*32 + c*cell)}" y="${f2(1 + fy*32 + r*cell)}" width="${f2(w)}" height="${f2(w)}" rx="${f2(rx)}" fill="${P.colors[st[i]]}" stroke="var(--s-edge)" stroke-width="${n > 5 ? .7 : n > 3 ? .9 : 1.1}"/>`; });
    return `<svg class="mnet" viewBox="0 0 130 98" role="img" aria-label="${label || 'Cube net'}">${g}</svg>`; }
  // round a sticker's corners: each corner becomes a short curve, like the stickers on the 2x2 and 3x3
  const round = (pts, k = .22) => { const n = pts.length, out = []; let r = Infinity; for (let i=0;i<n;i++) r = Math.min(r, Math.hypot(...E.sub(pts[(i+1)%n], pts[i]))); r *= k;
    for (let i=0;i<n;i++){ const p = pts[i], a = E.unit(E.sub(pts[(i+n-1)%n], p)), b = E.unit(E.sub(pts[(i+1)%n], p)), s0 = E.add(p, E.mul(a, r)), s1 = E.add(p, E.mul(b, r));
      for (let t=0;t<=4;t++){ const u = t/4, w0 = (1-u)*(1-u), w1 = 2*u*(1-u), w2 = u*u; out.push(E.add(E.add(E.mul(s0, w0), E.mul(p, w1)), E.mul(s1, w2))); } }
    return out; };
  const shrink = (pts, k) => { const c = pts.reduce((a,p)=>E.add(a,p),[0,0,0]).map(v=>v/pts.length); return pts.map(p => E.add(c, E.mul(E.sub(p,c), k))); };
  const ST3 = (pts, g = .84) => round(shrink(pts, g), .107);
  function twisty3D(P, st){ const out = P.faces.map(f => ({pts:f.poly, n:f.n, fill:'var(--s-edge)', k:0}));
    P.stickers.forEach((s, i) => out.push({pts: ST3(s.pts).map(p => E.add(p, E.mul(s.n, .003))), n:s.n, fill:st[i] < 0 ? (P.faces.length > 6 ? '#343945' : '#9AA1AD') : P.colors[st[i]], k:1}));   // -1: a piece that isn't part of the case
    return out; }

  // ---- Square-1 ----
  const RE = 1/Math.cos(Math.PI/12), RC = Math.SQRT2;
  const pt = (deg, r) => [Math.cos(deg*Math.PI/180)*r, -Math.sin(deg*Math.PI/180)*r];   // x and z (front = +z)
  const outline = p => p.w===30 ? [pt(p.a, RE), pt(p.a+30, RE)] : [pt(p.a, RE), pt(p.a+30, RC), pt(p.a+60, RE)];
  // seen from above (front at the bottom); the bottom layer is shown turned over front to back
  function sq1Net(s){ const C = E.SQ_COL, shapes = [];
    const layer = (L, ox, flipZ) => { const m = ([x,z]) => [ox + x, flipZ ? z : -z];
      for (const p of L){ const o = outline(p);
        for (let k=0;k<o.length-1;k++){ const a = o[k], b = o[k+1]; shapes.push({pts:soft([a, b, E.mul([b[0],b[1],0],1.2).slice(0,2), E.mul([a[0],a[1],0],1.2).slice(0,2)].map(m)), fill:C[p.sides[k]], sw:1.6}); }
        shapes.push({pts:soft([[0,0], ...o].map(m)), fill:C[p.c], sw:1.6}); } };
    layer(s.top, 0, false); layer(s.bot, 3.6, true);
    const lab = (x, t) => `<text x="${x}" y="2.1" text-anchor="middle" font-size=".34" fill="var(--muted)" font-family="var(--f-body)" font-weight="600">${t}</text>`;
    return svg2D(shapes.concat([{pts:[[-1.7,-2.25],[5.3,-2.25],[5.3,-2.26],[-1.7,-2.26]], fill:'none', stroke:'none'}]), lab(0,'Top') + lab(3.6,'Bottom (turned over)'), 'Scrambled Square-1'); }
  // a sticker with an even border: every side moves in by d, then the corners are rounded. Shrinking a wedge or a long bar toward its middle leaves uneven gaps
  function sqSticker(pts, n, d){ const m = pts.length, mid = E.mul(pts.reduce(E.add), 1/m), ln = pts.map((p, i) => { const q = pts[(i+1)%m], u = E.unit(E.sub(q, p)); let v = E.unit(E.cross(n, u)); if (E.dot(v, E.sub(mid, p)) < 0) v = E.mul(v, -1); return {p:E.add(p, E.mul(v, d)), u, v}; });
    const c = ln.map((b, i) => { const a = ln[(i+m-1)%m], k = E.dot(a.u, b.v); return Math.abs(k) < 1e-6 ? b.p : E.add(a.p, E.mul(a.u, E.dot(E.sub(b.p, a.p), b.v)/k)); });
    return round(c, .13); }
  function sq1Polys(s){ const C = E.SQ_COL, out = [], dark = '#2A2D35', H = 1/3;
    const piece = (p, y0, y1, topCol) => { const o = outline(p), up = y1 > 0;
      const P3 = ([x,z], y) => [x, y, z];
      const cap = [[0,0], ...o];
      out.push({pts: (up ? cap.slice().reverse() : cap).map(q => P3(q, up ? y1 : y0)), n:[0, up ? 1 : -1, 0], fill:C[topCol]});
      out.push({pts: (up ? cap : cap.slice().reverse()).map(q => P3(q, up ? y0 : y1)), n:[0, up ? -1 : 1, 0], fill:dark});
      for (let k=0;k<o.length-1;k++){ const a = o[k], b = o[k+1], mid = [(a[0]+b[0])/2, (a[1]+b[1])/2], nrm = E.unit([b[1]-a[1], 0, -(b[0]-a[0])]);
        const n = E.dot(nrm, [mid[0],0,mid[1]]) < 0 ? E.mul(nrm,-1) : nrm;
        out.push({pts:[P3(a,y0), P3(b,y0), P3(b,y1), P3(a,y1)], n, fill:C[p.sides[k]]}); }
      // the two cut faces of the wedge
      for (const q of [o[0], o[o.length-1]]){ const nr = E.unit([q[1], 0, -q[0]]);
        out.push({pts:[[0,y0,0],P3(q,y0),P3(q,y1),[0,y1,0]], n:nr, fill:dark, k:-1}); out.push({pts:[[0,y0,0],[0,y1,0],P3(q,y1),P3(q,y0)], n:E.mul(nr,-1), fill:dark, k:-1}); } };
    s.top.forEach(p => piece(p, H, 1, p.c)); s.bot.forEach(p => piece(p, -1, -H, p.c));
    // middle layer: the square split along the slash; the right half is mirrored when it's flipped
    const sq = [[1,1],[1,-1],[-1,-1],[-1,1]].map(([x,z]) => [x, z]);
    const cutDir = [Math.cos(75*Math.PI/180), -Math.sin(75*Math.PI/180)], nrmR = [-cutDir[1], cutDir[0]];   // nrmR points to the right half
    const sideOf = ([x,z]) => x*nrmR[0] + z*nrmR[1];
    const half = sgn => { const pts = []; for (let i=0;i<4;i++){ const a = sq[i], b = sq[(i+1)%4], da = sgn*sideOf(a), db = sgn*sideOf(b);
        if (da >= 0) pts.push(a); if ((da < 0) !== (db < 0)){ const t = da/(da-db); pts.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]); } } return pts; };
    const faceCol = ([x,z]) => Math.abs(x) > Math.abs(z) ? (x > 0 ? 'R' : 'L') : (z > 0 ? 'F' : 'B');
    const ring = (pts, mir) => { const m = mir ? ([x,z]) => { const d = 2*(x*nrmR[0] + z*nrmR[1]); return [d*nrmR[0] - x, d*nrmR[1] - z]; } : q => q;   // flipped: turned half a turn about the axis across the cut
      const q = pts.map(m), y0 = -H*.98, y1 = H*.98;
      out.push({pts: q.map(([x,z]) => [x, y1, z]), n:[0,1,0], fill:dark}); out.push({pts: q.map(([x,z]) => [x, y0, z]), n:[0,-1,0], fill:dark});
      for (let i=0;i<pts.length;i++){ const a = pts[i], b = pts[(i+1)%pts.length], ma = m(a), mb = m(b), mid = [(a[0]+b[0])/2, (a[1]+b[1])/2];
        const onEdge = Math.abs(Math.abs(mid[0]) - 1) < 1e-6 || Math.abs(Math.abs(mid[1]) - 1) < 1e-6;
        const mm = [(ma[0]+mb[0])/2, (ma[1]+mb[1])/2], nrm = E.unit([mb[1]-ma[1], 0, -(mb[0]-ma[0])]), c = q.reduce((s,p)=>[s[0]+p[0]/q.length, s[1]+p[1]/q.length],[0,0]);
        const n = E.dot(nrm, [mm[0]-c[0], 0, mm[1]-c[1]]) < 0 ? E.mul(nrm,-1) : nrm;
        out.push({pts:[[ma[0],y0,ma[1]],[mb[0],y0,mb[1]],[mb[0],y1,mb[1]],[ma[0],y1,ma[1]]], n, fill: onEdge ? C[faceCol(mid)] : dark}); } };
    // the left half never moves; the right half's outer faces keep their colors when it flips
    ring(half(-1), false); ring(half(1), s.mid);
    // colored faces become rounded stickers on the dark body, like the other puzzles
    return out.flatMap(p => p.fill===dark ? [p] : [{...p, fill:dark}, {pts: sqSticker(p.pts, p.n, .032).map(q => E.add(q, E.mul(p.n, .006))), n:p.n, fill:p.fill, k:1}]); }

  // ---- Clock ----
  const POS = i => [(i%3) - 1, 1 - Math.floor(i/3)];
  // one side, flat: the same parts and colors as the 3D model. wheels: the ones you turn, behind the shell
  const clockWheels = ox => [-1.04, 1.04].flatMap(x => [-1.04, 1.04].map(y => `<circle cx="${f2(ox + x)}" cy="${y}" r=".7" fill="#565C69" stroke="#343843" stroke-width=".07" stroke-dasharray=".08 .078"/>`)).join('');
  function clockFace(vals, ox, front){ const col = front ? '#2F6FD8' : '#9DBEF0', rim = front ? '#5B90E6' : '#C3D8F7', face = front ? '#FFFFFF' : '#1A1D24', ink = front ? '#1A1D24' : '#FFFFFF', P = [`<rect x="${f2(ox - 1.6)}" y="-1.6" width="3.2" height="3.2" rx=".62" fill="${col}"/><rect x="${f2(ox - 1.53)}" y="-1.53" width="3.06" height="3.06" rx=".56" fill="none" stroke="${rim}" stroke-width=".05"/>`];
    vals.forEach((v, i) => { const [x, y] = POS(i), cx = ox + x*1.04, cy = -y*1.04; let g = `<circle r=".46" fill="${rim}"/><circle r=".4" fill="${face}"/>`;
      for (let k=0;k<12;k++) g += `<path d="M0 ${k ? -.33 : -.28}V-.38" transform="rotate(${k*30})" stroke="${k ? ink : front ? '#D6322E' : '#F2851D'}" stroke-width="${k ? k%3 ? .02 : .035 : .08}"/>`;
      P.push(`<g transform="translate(${f2(cx)} ${f2(cy)})">${g}<path d="M-.055 .1L0 -.33L.055 .1Z" transform="rotate(${v*30})" fill="${ink}" stroke="${ink}" stroke-width=".03" stroke-linejoin="round"/><circle r=".065" fill="${ink}"/></g>`); });
    for (const x of [-.52, .52]) for (const y of [-.52, .52]) P.push(`<circle cx="${f2(ox + x)}" cy="${y}" r=".14" fill="#22252D"/><circle cx="${f2(ox + x)}" cy="${y}" r=".1" fill="#F5D80F"/>`);
    return P.join(''); }
  function clockNet(st){ const lab = (x, t) => `<text x="${x}" y="2.2" text-anchor="middle" font-size=".34" fill="var(--muted)" font-family="var(--f-body)" font-weight="600">${t}</text>`;
    return `<svg class="mnet" viewBox="-1.85 -1.85 7.5 4.25" role="img" aria-label="Scrambled Clock">${clockWheels(0) + clockFace(st[0], 0, true) + lab(0, 'Front') + clockWheels(3.8) + clockFace(st[1], 3.8, false) + lab(3.8, 'Back')}</svg>`; }
  // solved, at an angle: the picture in the puzzle picker
  function clockIcon(st){ const th = .5, ph = .4, C = Math.cos, S = Math.sin, at = z => `transform="matrix(${[C(th), S(ph)*S(th), 0, C(ph), -z*S(th), S(ph)*C(th)*z].map(v => +v.toFixed(4)).join(' ')})"`; let g = '';
    for (let k=0;k<=12;k++){ const z = -.3 + k*.05; g += `<rect x="-1.6" y="-1.6" width="3.2" height="3.2" rx=".62" fill="${z < 0 ? '#7E9BC4' : '#2355A8'}" ${at(z)}/>`; if (Math.abs(z) < .13) g += `<g ${at(z)}>${clockWheels(0)}</g>`; }
    return `<svg viewBox="-1.95 -1.95 3.9 3.9" aria-hidden="true">${g}<g ${at(.3)}>${clockFace(st[0], 0, true)}</g></svg>`; }
  // a real Clock's parts: a two-color shell with beveled edges, a wheel at each corner, nine sunken dials a side with hour marks, and the four pins.
  // The 3D view has no lights, so each part's color is shaded here by the way it faces
  function clockPolys(st){ const out = [], T = .2, B = 1.6, CR = .62, BV = .09, R = .4, BLUE = '#2F6FD8', PALE = '#9DBEF0', L = E.unit([-.35, .6, .75]);
    const tint = (hex, n, amb) => { const d = Math.max(0, E.dot(n, L)), k = Math.round((amb + (1.04 - amb)*d)*16)/16; return '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i+2), 16)*k)).toString(16).padStart(2, '0')).join(''); };
    const put = (pts, col, n, amb) => out.push({pts, n, fill: n ? tint(col, n, amb === undefined ? .62 : amb) : col});
    // a point on one side, seen from that side: the back is mirrored
    const at = (x, y, h, sd) => [x*sd, y, (T + h)*sd], quad = (l, col, sd, out3) => { const n0 = E.cross(E.sub(l[1], l[0]), E.sub(l[2], l[0])), n = E.unit(n0); const m = E.dot(n, out3) < 0 ? E.mul(n, -1) : n; put(l, col, [m[0]*sd, m[1], m[2]*sd]); };   // each side is lit as if you were facing it
    const oval = inset => { const r = []; for (let k=0;k<40;k++){ const a = (k + .5)*Math.PI/20, c = B - CR; r.push([(Math.cos(a) > 0 ? c : -c) + Math.cos(a)*(CR - inset), (Math.sin(a) > 0 ? c : -c) + Math.sin(a)*(CR - inset)]); } return r; };
    const O = oval(0), I = oval(BV);
    for (const sd of [1, -1]){ const col = sd > 0 ? BLUE : PALE, ink = sd > 0 ? '#1A1D24' : '#FFFFFF', face = sd > 0 ? '#FFFFFF' : '#1A1D24', up = [0, 0, sd];
      put(I.map(([x, y]) => at(x, y, 0, sd)), col);
      for (let k=0;k<40;k++){ const j = (k+1)%40, m = [O[k][0]*sd, O[k][1], 0];
        quad([at(...I[k], 0, sd), at(...I[j], 0, sd), at(...O[j], -BV, sd), at(...O[k], -BV, sd)], col, sd, E.add(m, up));
        quad([at(...O[k], -BV, sd), at(...O[j], -BV, sd), at(...O[j], .03 - T, sd), at(...O[k], .03 - T, sd)], col, sd, m); }
      const disc = (cx, cy, r, h, c, n) => { const l = []; for (let k=0;k<n;k++){ const a = k*2*Math.PI/n; l.push(at(cx + Math.cos(a)*r, cy + Math.sin(a)*r, h, sd)); } put(l, c); };
      const band = (cx, cy, r0, h0, r1, h1, c, n, inward) => { for (let k=0;k<n;k++){ const a = k*2*Math.PI/n, b = (k+1)*2*Math.PI/n, m = (a + b)/2, w = inward ? -1 : 1; quad([at(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0, h0, sd), at(cx + Math.cos(b)*r0, cy + Math.sin(b)*r0, h0, sd), at(cx + Math.cos(b)*r1, cy + Math.sin(b)*r1, h1, sd), at(cx + Math.cos(a)*r1, cy + Math.sin(a)*r1, h1, sd)], c, sd, [Math.cos(m)*w*sd, Math.sin(m)*w, sd]); } };
      st[sd > 0 ? 0 : 1].forEach((v, i) => { const [px, py] = POS(i), x = px*1.04, y = py*1.04;
        // the rim stands up from the shell and slopes down to the dial
        band(x, y, R + .07, 0, R + .045, .045, col, 32); band(x, y, R + .045, .045, R + .02, .045, col, 32); band(x, y, R + .02, .045, R, .012, col, 32, true); disc(x, y, R, .012, face, 32);
        for (let k=0;k<12;k++){ const a = k*Math.PI/6, u = [Math.sin(a), Math.cos(a)], w = [u[1], -u[0]], top = !k, r0 = top ? R*.7 : R*.82, r1 = R*.95, hw = top ? .045 : k%3 ? .009 : .016, P = (r, q) => at(x + u[0]*r + w[0]*q, y + u[1]*r + w[1]*q, .018, sd);
          put(top ? [P(r1, -hw), P(r1, hw), P(r0, 0)] : [P(r1, -hw), P(r1, hw), P(r0, hw), P(r0, -hw)], top ? (sd > 0 ? '#D6322E' : '#F2851D') : sd > 0 ? '#8A909C' : '#767C88'); }
        // the hand: a tapered pointer with a hub, raised off the dial
        const a = v*Math.PI/6, u = [Math.sin(a), Math.cos(a)], w = [u[1], -u[0]], H = [[-.1, -.028], [-.1, .028], [0, .062], [R*.8, 0], [0, -.062]], P = ([r, q], h) => at(x + u[0]*r + w[0]*q, y + u[1]*r + w[1]*q, h, sd);
        put(H.map(z => P(z, .05)), ink); H.forEach((z, k) => { const z2 = H[(k+1)%5]; put([P(z, .02), P(z2, .02), P(z2, .05), P(z, .05)], sd > 0 ? '#4A4F5B' : '#B9BEC8'); });
        band(x, y, .062, .05, .055, .068, ink, 16); disc(x, y, .055, .068, sd > 0 ? '#3A3F4A' : '#DDE1E8', 16); });
      // the pins sit between the dials and go right through
      for (const px of [-.52, .52]) for (const py of [-.52, .52]){ band(px, py, .15, .004, .125, .012, '#22252D', 20); disc(px, py, .15, .006, '#22252D', 20); band(px, py, .105, .006, .105, .1, '#F5D80F', 20); band(px, py, .105, .1, .085, .12, '#F5D80F', 20); disc(px, py, .085, .12, '#F5D80F', 20); } }
    // the dark seam where the two halves meet, and the wheels you turn
    for (let k=0;k<40;k++){ const j = (k+1)%40, q = 0.985; put([[O[k][0]*q, O[k][1]*q, -.035], [O[j][0]*q, O[j][1]*q, -.035], [O[j][0]*q, O[j][1]*q, .035], [O[k][0]*q, O[k][1]*q, .035]], '#16181E'); }
    const N = 28, W = .085; for (const cx of [-1.04, 1.04]) for (const cy of [-1.04, 1.04]) for (let k=0;k<N*2;k++){ const r = k%2 ? .69 : .735, r2 = k%2 ? .735 : .69, a = (k - .3)*Math.PI/N, b = (k + .3)*Math.PI/N, c = (k + .7)*Math.PI/N, p = (t, d, z) => [cx + Math.cos(t)*d, cy + Math.sin(t)*d, z];
      const G = '#565C69'; for (const z of [W, -W]){ put([[cx, cy, z], p(a, r, z), p(b, r, z)], G, [0, 0, Math.sign(z)], .75); put([[cx, cy, z], p(b, r, z), p(c, r2, z)], G, [0, 0, Math.sign(z)], .75); }
      for (const [t1, d1, t2, d2] of [[a, r, b, r], [b, r, c, r2]]) put([p(t1, d1, -W), p(t2, d2, -W), p(t2, d2, W), p(t1, d1, W)], k%2 ? '#343843' : '#6B7180', [Math.cos(t1), Math.sin(t1), 0], .6); }
    return out; }

  // ---- a 3D view you can drag: SVG polygons, back faces dropped, the rest drawn back to front ----
  // ---- a 3D view you can drag, drawn the same way as the 2x2 and 3x3 cubes (three.js): rounded stickers on a dark body,
  // drag sideways to spin it and up or down to tilt it ----
  let threeFailed = false;
  const loadThree = () => { return CubeLab.loadThree().catch(e => { threeFailed = true; throw e; }); };
  const DARK = 0x16181e;
  let R3 = null, scene, cam, group = null, theta = .62, phi = .5, raf = 0, far = 4.1, held = false, spring = false;
  function init(){ R3 = new THREE.WebGLRenderer({antialias:true, alpha:true}); R3.setPixelRatio(Math.min(window.devicePixelRatio||1, 2));
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
    const el = R3.domElement; el.className = 'm3d'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Scrambled puzzle in 3D. Drag to turn it.'); let drag = null;
    el.addEventListener('pointerdown', e => { drag = {x:e.clientX, y:e.clientY}; held = true; try { el.setPointerCapture(e.pointerId); } catch(_){} e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (!drag) return; theta -= (e.clientX-drag.x)*.01; phi = Math.max(-1.45, Math.min(1.45, phi + (e.clientY-drag.y)*.01)); drag = {x:e.clientX, y:e.clientY}; });
    const end = () => { drag = null; held = false; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
  // one mesh per color and layer: the body sits slightly back and stickers slightly forward, so faces never flicker
  function build(polys){
    if (group){ scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
    group = new THREE.Group(); let rad = 0; for (const p of polys) for (const q of p.pts) rad = Math.max(rad, Math.hypot(q[0], q[1], q[2]));
    const sc = 1/rad, byKey = new Map();
    for (const p of polys){ const k = p.k || 0, col = /^#/.test(p.fill) ? parseInt(p.fill.slice(1), 16) : DARK, key = col + ':' + k;
      let a = byKey.get(key); if (!a){ a = {col, k, pos:[]}; byKey.set(key, a); }
      const q = p.pts; for (let i=1; i<q.length-1; i++) for (const v of [q[0], q[i], q[i+1]]) a.pos.push(v[0]*sc, v[1]*sc, v[2]*sc); }
    for (const a of byKey.values()){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
      const m = new THREE.MeshBasicMaterial({color:a.col, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:a.k > 0 ? -a.k : 1, polygonOffsetUnits:a.k > 0 ? -4*a.k : 4});
      group.add(new THREE.Mesh(g, m)); }
    scene.add(group); }
  function loop(){ const el = R3.domElement; if (!el.isConnected){ raf = 0; return; } const w = el.parentNode.clientWidth;
    if (w && el.width !== Math.round(w*R3.getPixelRatio())) R3.setSize(w, w, false);
    if (spring && !held){ let t = (.62 - theta)%(2*Math.PI); if (t > Math.PI) t -= 2*Math.PI; if (t < -Math.PI) t += 2*Math.PI; const p = .5 - phi, on = Math.abs(t) > 1e-3 || Math.abs(p) > 1e-3; theta = on ? theta + t*.14 : .62; phi = on ? phi + p*.14 : .5; }
    const d = far; cam.position.set(d*Math.cos(phi)*Math.sin(theta), d*Math.sin(phi), d*Math.cos(phi)*Math.cos(theta)); cam.lookAt(0,0,0); cam.aspect = 1; cam.updateProjectionMatrix();
    R3.render(scene, cam); raf = requestAnimationFrame(loop); }
  // view: {theta, phi} to start from, null for front-right from above, or nothing to keep looking from where you are.
  // sprung: eases back to that angle after you let go (One-look)
  function mount3D(el, polys, view, dist, sprung){
    const fail = () => { if (el.isConnected) el.innerHTML = '<p class="rec">The 3D view could not load on this device. Use the net instead.</p>'; };
    if (!window.THREE){ if (threeFailed) return fail(); { let rad = 0; for (const p of polys) for (const q of p.pts) rad = Math.max(rad, Math.hypot(q[0], q[1], q[2])); const top = polys.some(p => p.k > 0) ? polys.filter(p => p.k > 0) : polys;
      el.innerHTML = CubeLab.skel3D(top.map(p => ({n:p.n, pts:p.pts.map(q => [q[0]/rad, q[1]/rad, q[2]/rad])})), dist || 4.1, view); } loadThree().then(() => { if (el.isConnected) mount3D(el, polys, view, dist, sprung); }, fail); return; }
    if (!R3) init(); far = dist || 4.1; spring = !!sprung; build(polys); if (view !== undefined){ theta = view ? view.theta : .62; phi = view ? view.phi : .5; }
    // left in place when it's already here, so a drag carries on through a turn
    if (R3.domElement.parentNode !== el || el.childNodes.length > 1){ el.innerHTML = ''; el.appendChild(R3.domElement); } cancelAnimationFrame(raf); loop(); }

  // ---- small case pictures ----
  // from above: the top side, with the top row of each side folded out flat around it
  // a cube's top, drawn exactly like the 3x3 pictures: rounded tiles with thin strips for the sides. arrows: [[from, to], ...] on a 3x3 of blocks
  function cubeTop(P, n, col, label, arrows){ const o = 18, cell = 82.8/n, gap = n > 5 ? 1.4 : 2, rx = n > 4 ? 1.6 : 2.5, ix = v => Math.round((v + 1)*n/2 - .5), rect = (x, y, w, h, f) => `<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}" rx="${rx}" fill="${f}" stroke="var(--s-edge)" stroke-width="1.1"/>`; let g = '';
    P.stickers.forEach((s, i) => { const x = ix(s.c[0]), z = ix(s.c[2]), w = cell - gap; if (s.n[1] > .9) g += rect(o + x*cell, o + z*cell, w, w, col(i)); else if (s.n[1] > -.9 && ix(s.c[1]) === n-1) g += Math.abs(s.n[2]) > .9 ? rect(o + x*cell, s.n[2] > 0 ? 102.8 : 3, w, 11, col(i)) : rect(s.n[0] > 0 ? 102.8 : 3, o + z*cell, 11, w, col(i)); });
    const ctr = i => [o + (i%3 + .5)*27.6 - 1, o + (Math.floor(i/3) + .5)*27.6 - 1], done = new Set(); for (const [i, k] of arrows || []){ if (done.has(i + '-' + k)) continue; const two = arrows.some(([a, b]) => a===k && b===i); done.add(i + '-' + k); if (two) done.add(k + '-' + i);
      let [x1, y1] = ctr(i), [x2, y2] = ctr(k); const L = Math.hypot(x2-x1, y2-y1), u = [(x2-x1)/L, (y2-y1)/L]; x1 += u[0]*7; y1 += u[1]*7; x2 -= u[0]*7; y2 -= u[1]*7; const head = (x, y, a, b) => `<polygon points="${f2(x)},${f2(y)} ${f2(x-a*5.5-b*3.6)},${f2(y-b*5.5+a*3.6)} ${f2(x-a*5.5+b*3.6)},${f2(y-b*5.5-a*3.6)}" fill="var(--s-edge)"/>`;
      g += `<line x1="${f2(x1+(two ? u[0]*4 : 0))}" y1="${f2(y1+(two ? u[1]*4 : 0))}" x2="${f2(x2-u[0]*4)}" y2="${f2(y2-u[1]*4)}" stroke="var(--s-edge)" stroke-width="1.8" stroke-linecap="round"/>` + head(x2, y2, u[0], u[1]) + (two ? head(x1, y1, -u[0], -u[1]) : ''); }
    return `<svg viewBox="0 0 120 120" class="lpic diag" role="img" aria-label="${label}, top view">${g}</svg>`; }
  const inset = pts => { const c = pts.reduce((a, p) => [a[0] + p[0]/pts.length, a[1] + p[1]/pts.length], [0, 0]); return pts.map(p => [c[0] + (p[0] - c[0])*.92, c[1] + (p[1] - c[1])*.92]); };
  function topPic(P, col, use, label){ const h = Math.max(...P.faces[0].poly.map(p => p[1])), out = [];
    P.stickers.forEach((s, i) => { if (!use(i)) return; if (s.n[1] > .99){ out.push({pts:s.pts.map(p => [p[0], -p[2]]), fill:col(i)}); return; } const l = Math.hypot(s.n[0], s.n[2]) || 1, d = [s.n[0]/l, s.n[2]/l];
      out.push({pts:s.pts.map(p => { const k = (h - p[1])*.82 + .06; return [p[0] + d[0]*k, -(p[2] + d[1]*k)]; }), fill:col(i)}); });
    return svg2D(out.map(p => ({...p, pts:inset(p.pts)})), '', label).replace('class="mnet"', 'class="lpic diag"'); }
  // at an angle: every side that faces you
  function isoPic(P, col, label, th, ph){ const v = [Math.cos(ph)*Math.sin(th), Math.sin(ph), Math.cos(ph)*Math.cos(th)], r = [Math.cos(th), 0, -Math.sin(th)], u = E.cross(v, r), out = [];
    P.stickers.forEach((s, i) => { if (E.dot(s.n, v) < .04) return; out.push({pts:s.pts.map(p => [E.dot(p, r), E.dot(p, u)]), fill:col(i)}); }); return svg2D(out.map(p => ({...p, pts:inset(p.pts)})), '', label).replace('class="mnet"', 'class="lpic diag"'); }
  // ---- turning in 3D: the layer that moves is cut out of the body, so it turns as one block ----
  const clipP = (poly, n, d) => { const o = []; for (let i=0;i<poly.length;i++){ const a = poly[i], b = poly[(i+1)%poly.length], x = E.dot(a, n) - d, y = E.dot(b, n) - d; if (x <= 1e-9) o.push(a); if ((x < -1e-9 && y > 1e-9) || (x > 1e-9 && y < -1e-9)) o.push(E.add(a, E.mul(E.sub(b, a), x/(x-y)))); } return o; };
  function cap(P, ax, d){ const a = Math.abs(ax[0]) < .9 ? [1,0,0] : [0,1,0], e1 = E.unit(E.cross(ax, a)), e2 = E.cross(ax, e1), c = E.mul(ax, d); let q = [[9,9],[-9,9],[-9,-9],[9,-9]].map(([x, y]) => E.add(c, E.add(E.mul(e1, x), E.mul(e2, y)))); for (const f of P.faces){ q = clipP(q, f.n, E.dot(f.poly[0], f.n)); if (q.length < 3) return null; } return q; }
  function splitTurn(P, colors, t){ const fixed = [], mov = [], neg = E.mul(t.axis, -1), ed = 'var(--s-edge)', lo = t.lo, hi = t.hi;
    for (const f of P.faces){ const m = clipP(clipP(f.poly, t.axis, hi), neg, -lo); if (m.length > 2) mov.push({pts:m, n:f.n, fill:ed, k:0}); const a = clipP(f.poly, t.axis, lo), b = clipP(f.poly, neg, -hi); if (a.length > 2) fixed.push({pts:a, n:f.n, fill:ed, k:0}); if (b.length > 2) fixed.push({pts:b, n:f.n, fill:ed, k:0}); }
    for (const d of [lo, hi]) if (Math.abs(d) < 5){ const q = cap(P, t.axis, d); if (q){ fixed.push({pts:q, n:t.axis, fill:ed, k:0}); mov.push({pts:q, n:t.axis, fill:ed, k:0}); } }
    P.stickers.forEach((s, i) => { const d = E.dot(s.c, t.axis); (d > lo && d < hi ? mov : fixed).push({pts:stk(s), n:s.n, fill:colors[i], k:1}); }); return [fixed, mov]; }
  const stk = s => s.r3 || (s.r3 = ST3(s.pts).map(p => E.add(p, E.mul(s.n, .003))));
  const whole = (P, colors) => [...P.faces.map(f => ({pts:f.poly, n:f.n, fill:'var(--s-edge)', k:0})), ...P.stickers.map((s, i) => ({pts:stk(s), n:s.n, fill:colors[i], k:1}))];
  // Square-1: which pieces turn
  function splitSq(s, t){ const all = sq1Polys(s), H = 1/3, fx = [], mv = []; if (t === '/'){ const c = [Math.cos(75*Math.PI/180), -Math.sin(75*Math.PI/180)], nr = [c[1], -c[0]]; for (const p of all){ const m = p.pts.reduce((a, q) => a + q[0]*nr[0] + q[2]*nr[1], 0)/p.pts.length; (m > 1e-6 ? fx : mv).push(p); } return [fx, mv]; }
    const up = [], dn = []; for (const p of all){ const y = p.pts.reduce((a, q) => a + q[1], 0)/p.pts.length; (y > H - 1e-3 && p.pts.every(q => q[1] > H - .02) ? up : y < -H + 1e-3 && p.pts.every(q => q[1] < -H + .02) ? dn : fx).push(p); } return [fx, up, dn]; }
  let anim = 0;
  function meshOf(polys, rad){ const g = new THREE.Group(), by = new Map(), sc = 1/rad; for (const p of polys){ const k = p.k || 0, col = /^#/.test(p.fill) ? parseInt(p.fill.slice(1), 16) : DARK, key = col + ':' + k; let a = by.get(key); if (!a) by.set(key, a = {col, k, pos:[]}); const q = p.pts; for (let i=1;i<q.length-1;i++) for (const v of [q[0], q[i], q[i+1]]) a.pos.push(v[0]*sc, v[1]*sc, v[2]*sc); }
    for (const a of by.values()){ const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)); g.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({color:a.col, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:a.k > 0 ? -a.k : 1, polygonOffsetUnits:a.k > 0 ? -4*a.k : 4}))); } return g; }
  function clear(){ if (group){ scene.remove(group); group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); group = null; } }
  // parts: [[polys, axis or null, angle], ...]. Resolves when the turn ends
  function turn3D(parts, ms, sp, start, seen){ if (!R3) return Promise.resolve(performance.now()); const my = ++anim; clear(); let rad = 0; for (const [l] of parts) for (const p of l) for (const q of p.pts) rad = Math.max(rad, Math.hypot(...q)); group = new THREE.Group(); const gs = parts.map(([l, ax, an]) => { const g = meshOf(l, rad); group.add(g); return ax && an ? [g, new THREE.Vector3(...ax), an] : null; }).filter(Boolean); scene.add(group);
    const t0 = start || performance.now(), vis = seen ? Math.min(seen, ms) : ms, wt = seen ? (ms - vis > 25 ? .7 : .35) : sp <= 80 ? .25 : sp <= 140 ? .55 : 1; return new Promise(res => { const f = () => { if (my !== anim){ res(false); return; } const el = performance.now() - t0, t = Math.min(1, el/vis), e = (1-wt)*t + wt*(t < .5 ? 2*t*t : 1 - (2-2*t)*(2-2*t)/2); for (const [g, a, an] of gs) g.setRotationFromAxisAngle(a, an*e); if (el < ms) requestAnimationFrame(f); else res(t0 + ms); }; f(); }); }
  const show3D = (el, polys, v) => { anim++; mount3D(el, polys, v, 4.34); };

  return {topPic, cubeTop, isoPic, splitTurn, splitSq, turn3D, show3D, whole, twistyNet, twisty3D, sq1Net, sq1Polys, clockNet, clockIcon, clockPolys, mount3D};
})();
