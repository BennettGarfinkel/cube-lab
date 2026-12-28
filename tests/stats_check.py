"""Works out every stat again, separately from the page, and compares it with what the page shows.

Used by test_site.py. A solve is [ms, 0 ok / 1 +2 / 2 DNF, unix time, scramble, splits, skips, 'r' for Roux or 'z' for ZZ].
"""
import math, random, statistics as st
from datetime import datetime
from zoneinfo import ZoneInfo

INF, DASH = math.inf, '–'
TZ = ZoneInfo('America/Chicago')
STEPS = {'2': ['First side', 'Last layer'], 'cfop': ['Cross', 'F2L', 'OLL', 'PLL'], 'roux': ['FB', 'SB', 'CMLL', 'LSE'], 'zz': ['EOCross', 'F2L', 'COLL', 'EPLL']}


def fmt(ms):
    if ms is None: return DASH
    if ms == INF: return 'DNF'
    c = math.floor(round(ms / 10, 6) + .5); m, r = divmod(c, 6000); s = f'{r // 100}.{r % 100:02d}'
    return f'{m}:{s.zfill(5)}' if m else s


val = lambda x: INF if x[1] == 2 else x[0] + (2000 if x[1] == 1 else 0)
show = lambda x: (f'DNF ({fmt(x[0])})' if x[0] else 'DNF') if x[1] == 2 else fmt(val(x)) + ('+' if x[1] == 1 else '')
method = lambda x: {'r': 'roux', 'z': 'zz'}.get(x[6] if len(x) > 6 else '', 'cfop')


def window(v, k):
    """Average of a full window: mo3 is a plain mean, the rest drop the best and worst 5% (rounded up)."""
    t = 0 if k == 'mo3' else -(-len(v) * 5 // 100); w = sorted(v)[t:len(v) - t]
    return INF if INF in w else math.fsum(w) / len(w)


def averages(solves, comp, blind=False):
    """{stat: (current, best)}. Practice leaves DNFs out first; competition counts them."""
    v = [val(x) for x in solves] if comp else [val(x) for x in solves if x[1] != 2]; out = {}
    for k in ['mo3', 5, 12] + ([] if blind else [50, 100]):
        n = 3 if k == 'mo3' else k; w = [window(v[i:i + n], k) for i in range(len(v) - n + 1)]
        good = [a for a in w if a < INF]; out[k] = (w[-1] if w else None, min(good) if good else None)
    ok = [val(x) for x in solves if x[1] != 2]; out['s'] = (None, min(ok) if ok else None)
    return out


def grid(sessions, cur, blind=False, keep=lambda x: True):
    """The Stats table as rows of text."""
    s = next(z for z in sessions if z['id'] == cur); comp = bool(s.get('comp')); so = [x for x in s['solves'] if keep(x)]
    here = averages(so, comp, blind); every = [averages([x for x in z['solves'] if keep(x)], comp, blind) for z in sessions if bool(z.get('comp')) == comp]; rows = []
    for k in ['s', 'mo3', 5, 12] + ([] if blind else [50, 100]):
        now = (show(so[-1]) if so else DASH) if k == 's' else fmt(here[k][0]); b = [e[k][1] for e in every if e[k][1] is not None]
        rows.append([now, fmt(here[k][1]), fmt(min(b) if b else None)])
    return rows


def parts(x, n):
    """What each step took; a skipped step's time goes to the next step that wasn't skipped, or back to the last one."""
    c = x[4] + [x[0]]; p = [max(0, v - (c[i - 1] if i else 0)) for i, v in enumerate(c)]; mask = x[5] if len(x) > 5 and isinstance(x[5], int) else 0
    skip = [bool(mask >> i & 1) for i in range(n)]
    for i in range(n):
        if skip[i] and p[i]:
            to = next((j for j in range(i + 1, n) if not skip[j]), next((j for j in range(i - 1, -1, -1) if not skip[j]), None))
            if to is not None: p[to] += p[i]; p[i] = 0
    return [None if skip[i] else p[i] for i in range(n)]


def splits(sessions, cur, steps, m=None):
    n = len(steps); has = lambda x: len(x) > 4 and isinstance(x[4], list) and len(x[4]) == n - 1 and (m is None or method(x) == m)
    s = next(z for z in sessions if z['id'] == cur); got = [parts(x, n) for x in s['solves'] if x[1] != 2 and has(x)][-12:]
    if not got: return None
    col = [[p[i] for p in got if p[i] is not None] for i in range(n)]; mean = [st.fmean(c) if c else None for c in col]; tot = sum(v or 0 for v in mean)
    allp = [parts(x, n) for z in sessions if bool(z.get('comp')) == bool(s.get('comp')) for x in z['solves'] if x[1] != 2 and has(x)]
    best = [min([p[i] for p in allp if p[i]], default=None) for i in range(n)]
    cells = [[fmt(mean[i]), 'All skipped' if mean[i] is None else f'{math.floor(mean[i] / tot * 100 + .5)}%', '' if best[i] is None else 'Best ' + fmt(best[i])] for i in range(n)]
    line = ''
    if all(len(c) >= 5 for c in col):
        cv = [st.stdev(c) / m_ for c, m_ in zip(col, mean)]; T = sorted(range(n), key=lambda i: -mean[i]); C = sorted(range(n), key=lambda i: -cv[i])
        line = f'{steps[T[0]]} takes the most time.' if mean[T[0]] > mean[T[1]] * 1.05 else f'{steps[T[0]]} and {steps[T[1]]} take about the same time' + (', more than the rest.' if n > 2 else '.')
        line += f' {steps[C[0]]} varies the most, usually by about {math.floor(cv[C[0]] * 100 + .5)}% of its average.' if cv[C[0]] >= cv[C[1]] * 1.15 and cv[C[0]] >= .02 else ' Your steps are about equally steady.'
    return cells, line


def quant(v, p):
    s = sorted(v); i = (len(s) - 1) * p; a = math.floor(i); return s[a] + (s[math.ceil(i)] - s[a]) * (i - a)


def spread(solves):
    ok = [val(x) for x in solves[-100:] if x[1] != 2]
    if len(ok) < 5: return None
    return [fmt(st.fmean(ok)), fmt(st.stdev(ok)), f'{fmt(quant(ok, .1))} to {fmt(quant(ok, .9))}'], len(ok), len(solves[-100:]) - len(ok)


day = lambda t: datetime.fromtimestamp(t, TZ).date()
nice = lambda d: f'{d:%b} {d.day}'


def fell(pts):
    """One row a day the best fell: where it got to, and how much it fell since the day before that."""
    out, pb = [], None
    for t, v in pts:
        if pb is not None and v >= pb: continue
        if out and out[-1][0] == day(t): out[-1][1] = v
        else: out.append([day(t), v, pb])
        pb = v
    return [f'{nice(d)}, {d.year}|{fmt(v)}' + (f' −{fmt(was - v)}' if was is not None else '') for d, v, was in out][-6:][::-1]


def trend(sessions, cur, keep=lambda x: True):
    comp = bool(next(z for z in sessions if z['id'] == cur).get('comp')); all_ = sorted((x for z in sessions if bool(z.get('comp')) == comp for x in z['solves'] if x[2] and keep(x)), key=lambda x: x[2]); by = {}
    for x in all_:
        if x[1] != 2: by.setdefault(day(x[2]), []).append(val(x))
    days = [f'{nice(d)}: best {fmt(min(v))}, average {fmt(st.fmean(v))}, {len(v)} solve{"" if len(v) == 1 else "s"}' for d, v in sorted(by.items())][-30:]
    pbs = fell([(x[2], val(x)) for x in all_ if val(x) < INF])
    return bool(all_), days if len(days) > 1 else [], pbs


def pb_runs(sessions, cur, k, keep=lambda x: True):
    """Each time the best ao5 or ao12 fell: averages stay inside one session and are dated by their last solve."""
    comp = bool(next(z for z in sessions if z['id'] == cur).get('comp')); pts = []
    for z in sessions:
        if bool(z.get('comp')) != comp: continue
        so = [x for x in z['solves'] if keep(x) and (comp or x[1] != 2)]
        pts += [(so[i + k - 1][2], window([val(x) for x in so[i:i + k]], k)) for i in range(len(so) - k + 1)]
    return fell(sorted((p for p in pts if p[0] and p[1] < INF), key=lambda p: p[0]))


def make(rnd, n, pz, now, lo=8000, hi=30000, dnf=.08, plus=.06, split=.8, roux=0., skips=.15, days=12):
    """Random solves, oldest first."""
    out = []
    for i in range(n):
        t = rnd.randrange(lo // 10, hi // 10) * 10; r = rnd.random(); x = [t, 2 if r < dnf else 1 if r < dnf + plus else 0, now - (n - i) * days * 86400 // max(n, 1), "R U R' U'"]; m = pz == '3' and rnd.random() < roux
        k = 2 if pz == '2' else 4
        if pz in '23' and rnd.random() < split:
            x.append(sorted(rnd.sample(range(10, t, 10), k - 1)))
            if rnd.random() < skips: x.append(2 if pz == '2' else 4 if m else rnd.choice([4, 8, 12]))
        if m: x += [0] * (6 - len(x)) + ['r']
        out.append(x)
    return out
