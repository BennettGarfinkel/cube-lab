// The little picture next to Cube Lab: one for each puzzle, drawn in a 30 by 30 box. The opening animation builds the same one.
// Each piece is [color, svg shape, middle x, middle y]; with no color, the shape is already finished
const CubeMark = (() => { const S = {}, N = {'2':2, '3':3, '333oh':3, '333bf':3, '444':4, '444bf':4, '555':5, '666':6, '777':7}, r2 = v => Math.round(v*100)/100;
  // a shape with its corners rounded off and a gap around it: pulled in, then given a stroke of its own color
  const poly = (c, pts, w = 1.3, gap = .55) => { const n = pts.length, area = pts.reduce((a, p, i) => { const q = pts[(i+1)%n]; return a + p[0]*q[1] - q[0]*p[1]; }, 0), k = area > 0 ? 1 : -1, d = gap + w/2, mx = pts.reduce((a, p) => a + p[0], 0)/n, my = pts.reduce((a, p) => a + p[1], 0)/n;
    const ln = pts.map((p, i) => { const q = pts[(i+1)%n], l = Math.hypot(q[0]-p[0], q[1]-p[1]), nx = -(q[1]-p[1])/l*k, ny = (q[0]-p[0])/l*k; return [p[0]+nx*d, p[1]+ny*d, q[0]-p[0], q[1]-p[1]]; });
    const o = ln.map((b, i) => { const a = ln[(i+n-1)%n], x = a[2]*b[3] - a[3]*b[2], t = ((b[0]-a[0])*b[3] - (b[1]-a[1])*b[2])/x; return [a[0]+a[2]*t, a[1]+a[3]*t]; });
    return [c, `<path d="M${o.map(p => p.map(r2).join(' ')).join('L')}Z" stroke-width="${w}" stroke-linejoin="round"`, mx, my]; };
  const box = (c, x, y, s, r) => [c, `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" rx="${r}"`, x + s/2, y + s/2];
  const grid = (n, x0, y0, size, cols) => { const gap = n < 3 ? 2 : n < 5 ? 1 : .8, s = (size - gap*(n-1))/n; return [...Array(n*n).keys()].map(i => { const x = i%n, y = Math.floor(i/n); return box(cols ? cols[i] : (x + y)%2 ? 'LFBR'[(x + 2*y + (y >> 1))%4] : 'U', x0 + x*(s+gap), y0 + y*(s+gap), s, r2(Math.min(3, s*.23))); }); };
  const mid = (a, b, t = .5) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t];
  // a triangle cut into rows of small ones
  const tri = (A, B, C, n, cols, w, gap) => { const at = (r, k) => { const l = mid(A, B, r/n), m = mid(A, C, r/n); return r ? mid(l, m, k/r) : A; }, o = []; for (let r=0;r<n;r++) for (let k=0;k<=r;k++){ o.push([at(r, k), at(r+1, k), at(r+1, k+1)]); if (k < r) o.push([at(r, k), at(r+1, k+1), at(r, k+1)]); } return o.map((p, i) => poly(cols[i], p, w, gap)); };
  const five = (cx, cy, r) => [...Array(5).keys()].map(i => [cx + r*Math.sin(i*2*Math.PI/5), cy - r*Math.cos(i*2*Math.PI/5)]);
  const mega = (cx, cy, r, w, gap) => { const V = five(cx, cy, r), I = five(cx, cy, r*.423), P = V.map((v, i) => [mid(v, V[(i+1)%5], .33), mid(v, V[(i+1)%5], .67)]); return [poly('U', I, w, gap), ...V.map((v, i) => poly('LFBRF'[i], [v, P[i][0], I[i], P[(i+4)%5][1]], w, gap)), ...V.map((v, i) => poly('RUUBU'[i], [P[i][0], P[i][1], I[(i+1)%5], I[i]], w, gap))]; };
  const MAKE = {'2':() => grid(2, 1, 1, 28, 'ULFU'), '3':() => grid(3, 1, 1, 28, 'ULUFURUBU'), '4':() => grid(4, 1, 1, 28, 'ULUFFUBUURULLUFU'),
    pyram:() => tri([15,1.5], [0,28], [30,28], 3, 'LFUBRULUF', 1.2, .4),
    skewb:() => [poly('U', [[15,.6],[29.4,15],[15,29.4],[.6,15]]), poly('L', [[.4,.4],[14.6,.4],[.4,14.6]]), poly('F', [[15.4,.4],[29.6,.4],[29.6,14.6]]), poly('R', [[29.6,15.4],[29.6,29.6],[15.4,29.6]]), poly('B', [[14.6,29.6],[.4,29.6],[.4,15.4]])],
    minx:() => mega(15, 15.9, 15.6, 1.2, .4),
    sq1:() => { const o = [], a = 10.9, b = 19.1, Z = [15,15], Q = [[a,.5],[b,.5],[29.5,.5],[29.5,a],[29.5,b],[29.5,29.5],[b,29.5],[a,29.5],[.5,29.5],[.5,b],[.5,a],[.5,.5]], c = 'UFULUBUR'; for (let i=0;i<4;i++){ const q = k => Q[(3*i + k)%12]; o.push(poly(c[2*i+1], [Z, q(0), q(1)], 1.1, .4), poly(c[2*i], [Z, q(1), q(2), q(3)], 1.1, .4)); } return o; },
    fto:() => { const Z = [15,15], V = [[15,-.4],[30.4,15],[15,30.4],[-.4,15]]; return V.flatMap((v, i) => tri(Z, v, V[(i+1)%4], 2, ['ULUU','FFRF','BUBB','LLFL'][i], 1, .35)); },
    // a round body with a wheel at each corner, nine dials with a hand each, and four pins
    clock:() => { const F = (c, x, y, r) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="var(--s-${c})"/>`, W = [5,25], H = [0,60,-60,120,0,-30,-150,90,30];
      return [['', `<g>${W.flatMap(y => W.map(x => F('B', x, y, 4.6))).join('')}${F('B', 15, 15, 14.4)}</g>`, 15, 15], ...[0,1,2].flatMap(r => [0,1,2].map(k => { const x = 6.9 + 8.1*k, y = 6.9 + 8.1*r, a = H[3*r+k]*Math.PI/180; return ['', `<g>${F('D', x, y, 3.35)}<path d="M${r2(x - .7*Math.sin(a))} ${r2(y + .7*Math.cos(a))}L${r2(x + 2*Math.sin(a))} ${r2(y - 2*Math.cos(a))}" stroke="#1A1D24" stroke-width="1.35" stroke-linecap="round" fill="none"/></g>`, x, y]; })),
        ...[10.95,19.05].flatMap(y => [10.95,19.05].map(x => ['', F('U', x, y, 1.25), x, y]))]; },
    relay:() => [...grid(2, .8, .8, 12.8, 'ULFU').map(p => (p[1] = p[1].replace(/rx="[^"]*"/, 'rx="1.3"'), p)), ...tri([22.7,.3], [15.1,13.8], [30.3,13.8], 3, 'LFUBRULUF', .5, .24), ...mega(7.3, 23.2, 7.7, .5, .22), ...grid(3, 16.2, 16.2, 13, 'ULUFURUBU')]};
  const get = id => { const k = /^r/.test(id) ? 'relay' : N[id] ? String(N[id]) : id; return S[k] || (S[k] = MAKE[k] ? MAKE[k]() : grid(N[id] || 4, 1, 1, 28)); };
  const one = p => !p[0] ? p[1] : `${p[1]} fill="var(--s-${p[0]})"${p[1].startsWith('<path') ? ` stroke="var(--s-${p[0]})"` : ''}/>`;
  const html = id => get(id).map(one).join('');
  // the same picture as an image, for the share cards (null if the browser can't draw it)
  const image = id => new Promise(done => { const cs = getComputedStyle(document.documentElement), i = new Image(); i.onload = () => done(i); i.onerror = () => done(null);
    i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="248" height="248" viewBox="0 0 30 30">${html(id).replace(/var\((--s-\w)\)/g, (_, n) => cs.getPropertyValue(n).trim())}</svg>`); });
  return {get, one, html, image}; })();
