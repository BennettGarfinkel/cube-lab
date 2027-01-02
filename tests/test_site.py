"""Browser tests for Cube Lab. Run: python tests/test_site.py

Serves the site from a temporary copy (with the same headers as the live site, see serve.py), opens it in headless Chromium (Playwright) and checks the
features that are easy to break: loading, backups and short codes, updates, drills, notes and the
progress charts. Firestore is simulated, so no network is needed. Exits non-zero if any test fails,
which stops the deploy.
"""
import json, os, random, re, shutil, socket, subprocess, sys, tempfile, time, traceback
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stats_check as SC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME_PATH')  # optional: use an installed Chrome instead of Playwright's
ST2, ST3 = 'cll-lab-v1', 'cube-lab-333-v1'


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); return s.getsockname()[1]


class Site:
    """A copy of the site in a temp folder, stamped with a build id, served on localhost."""
    def __init__(self):
        self.dir = tempfile.mkdtemp(prefix='cubelab-test-')
        for f in ['index.html', 'sw.js', 'manifest.webmanifest']:
            shutil.copy(os.path.join(ROOT, f), self.dir)
        for d in ['icons', 'fonts', 'vendor']:
            if os.path.isdir(os.path.join(ROOT, d)):
                shutil.copytree(os.path.join(ROOT, d), os.path.join(self.dir, d))
        self.stamp('aaa1111')
        self.port = free_port()
        self.proc = subprocess.Popen([sys.executable, os.path.join(ROOT, 'tests', 'serve.py'), str(self.port), self.dir],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                socket.create_connection(('127.0.0.1', self.port), 0.2).close(); break
            except OSError:
                time.sleep(0.1)
        self.url = f'http://localhost:{self.port}/'

    def stamp(self, build):
        p = os.path.join(self.dir, 'index.html'); s = open(p).read()
        s = re.sub(r'data-build="[^"]*" data-built="[^"]*"', f'data-build="{build}" data-built="2026-11-27T10:00:00-06:00"', s, count=1)
        open(p, 'w').write(s)

    def close(self):
        self.proc.terminate(); shutil.rmtree(self.dir, ignore_errors=True)


class FakeFirestore:
    """Stands in for the Firestore REST API used by short backup codes."""
    def __init__(self):
        self.docs = {}

    def handle(self, route):
        req = route.request
        if req.method == 'POST':
            doc = re.search(r'documentId=([A-Z0-9]+)', req.url).group(1)
            if doc in self.docs:
                return route.fulfill(status=409, body='{}')
            self.docs[doc] = json.loads(req.post_data)
            return route.fulfill(status=200, body=json.dumps({'name': doc}), content_type='application/json')
        doc = req.url.split('/backups/')[1].split('?')[0]
        if doc not in self.docs:
            return route.fulfill(status=404, body='{}')
        return route.fulfill(status=200, body=json.dumps(self.docs[doc]), content_type='application/json')


SEED = r"""
() => {
  const now = Math.round(Date.now()/1000), day = 86400;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, R = (a,b)=>a+rnd()*(b-a);
  const mv = (faces, n) => { const s=[]; let last=''; while(s.length<n){ const f=faces[rnd()*faces.length|0]; if(f===last) continue; last=f; s.push(f+['',"'",'2'][rnd()*3|0]); } return s.join(' '); };
  for (const [k, pz] of [['cll-lab-v1','2'],['cube-lab-333-v1','3']]) {
    const d = JSON.parse(localStorage.getItem(k)); const solves = [];
    for (let dd=20; dd>=0; dd-=2) { const f = 1 + dd/40; for (let i=0;i<10;i++) {
      if (pz==='3') { const c=R(2.5,4)*f*1000, f2=R(9,12)*f*1000, o=R(3,4.5)*1000, p=R(3.5,5)*1000; solves.push([Math.round(c+f2+o+p), rnd()<.05?2:0, now-dd*day+i*60, mv('RUFLDB',20), [Math.round(c),Math.round(c+f2),Math.round(c+f2+o)]]); }
      else { const a=R(2,3.5)*f*1000, b=R(2.5,4)*1000; solves.push([Math.round(a+b), 0, now-dd*day+i*60, mv('RUF',10), [Math.round(a)]]); } } }
    d.sessions = [{id:'s1', name:'Session 1', solves}]; d.cur = 's1';
    d.prac = {}; for (const key of (pz==='3' ? ['cross-any','f2l'] : ['fs-face','fs-layer'])) { d.prac[key] = []; for (let dd=18; dd>=0; dd-=3) for (let i=0;i<5;i++) d.prac[key].push([+(R(2,5)*(1+dd/30)).toFixed(2), now-dd*day+i*30]); }
    const ids = pz==='3' ? ['OLL-1','OLL-2','PLL-H','PLL-Ua','F2L-1'] : ['AS-1','AS-2','S-1','H-1'];
    d.status = d.status || {}; d.stamp = d.stamp || {}; d.times = d.times || {}; d.notes = d.notes || {};
    ids.forEach((id,i)=>{ d.status[id] = i%2 ? 'learned' : 'mastered'; d.stamp['status:'+id] = Date.now() - (15-i*3)*86400e3; d.times[id] = [1.23, 1.5, 2.01, 1.8, 1.4, 1.66]; });
    d.notes[ids[0]] = 'A note to check that notes survive a backup';
    delete d.lrn;
    localStorage.setItem(k, JSON.stringify(d));
  }
}"""

SNAP = """() => JSON.stringify(['cll-lab-v1','cube-lab-333-v1'].map(k => { const d = JSON.parse(localStorage.getItem(k));
  return ['status','times','recog','notes','cards','custom','cstat','prac','algt'].map(f => d[f]).concat([(d.sessions||[]).map(s => [s.name, s.solves])]); }))"""


def snap_when_saved(pg, want, tries=25):
    """The saved data, waiting for it to match: saving runs a moment after a restore, longer on a busy machine."""
    for _ in range(tries):
        got = pg.evaluate(SNAP)
        if got == want: break
        time.sleep(0.2)
    return got


class Runner:
    def __init__(self, pw):
        opts = {'args': ['--no-sandbox']}
        if CHROME: opts['executable_path'] = CHROME
        self.browser = pw.chromium.launch(**opts)
        self.results = []

    def context(self, **kw):
        ctx = self.browser.new_context(**{'viewport': {'width': 390, 'height': 844}, **kw})
        ctx.errors = []
        # as someone who has been here before: no puzzle picker or opening animation over the page (t_welcome tests those)
        ctx.add_init_script("try { localStorage.setItem('cube-lab-welcome', '1'); sessionStorage.setItem('cube-lab-open', '1'); } catch (e) {}")
        return ctx

    def page(self, ctx, url):
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: ctx.errors.append(str(e)))
        # the live site's Content-Security-Policy is served in the tests too: anything it blocks is an error
        pg.on('console', lambda m: m.type == 'error' and 'Content Security Policy' in m.text and ctx.errors.append(m.text))
        pg.goto(url); pg.wait_for_function('() => typeof CubeLab !== "undefined" && !!document.querySelector("[data-home]")', timeout=20000)
        time.sleep(0.8)
        return pg

    def run(self, name, fn):
        t = time.time()
        try:
            fn(); self.results.append((name, True, '')); print(f'PASS  {name}  ({time.time()-t:.1f}s)', flush=True)
        except Exception as e:
            self.results.append((name, False, str(e))); print(f'FAIL  {name}: {e}', flush=True); traceback.print_exc()


# SHARD="2/8" runs the second of 8 parts, so GitHub can run them all at the same time. Every test lands in exactly one part.
# The longest tests are dealt out first, by about how many seconds each takes, to keep the parts even. A test not listed counts as 17.
SECS = {'Auto solve options': 60, 'Spot it: no two': 40, 'About this case': 33, 'smart cubes:': 126, 'Yau on big cubes': 150, 'Backspace deletes': 70, 'stats: every number': 64, 'Guides:': 46, 'Roux:': 39, 'skips: chips': 39, 'extra sets:': 39, 'alg parts: Y perm': 39, 'ZZ:': 39, 'ZZ extra sets': 37, 'one button style': 36,
        'start learning': 26, 'Alg hints': 25, 'Builds on': 30, 'More sets': 90, 'More pages': 90}
def pick_shard(tests, shard):
    if not shard: return tests
    k, n = map(int, shard.split('/')); check(1 <= k <= n, f'SHARD should be like 2/8, not {shard}')
    secs = lambda t: next((v for p, v in SECS.items() if t[0].startswith(p)), 17); load = [0] * n; parts = [[] for _ in range(n)]
    for t in sorted(tests, key=secs, reverse=True): i = load.index(min(load)); load[i] += secs(t); parts[i].append(t)
    return parts[k-1]


def check(cond, msg):
    if not cond: raise AssertionError(msg)


def wait_js(pg, js, ok, secs=6):
    """The value of js once ok(value) is true, or the last one after secs."""
    end = time.time() + secs; v = pg.evaluate(js)
    while not ok(v) and time.time() < end: time.sleep(0.2); v = pg.evaluate(js)
    return v


def visible(pg, sel):
    return pg.locator(f'{sel}:visible').first


def pick(pg, ev):
    """Go to one of the other puzzles, the way the picker does."""
    pg.evaluate("e => CubeLab.go('m', e)", ev); time.sleep(0.1)


def open_puzzle(pg, pz):
    pg.evaluate("p => CubeLab.go(p)", pz); time.sleep(0.8)
    # More opens on the tab you were on, like the others; its older tests are about the timer
    if pz == 'm' and pg.evaluate("location.hash") != '#prefs': pg.evaluate("location.hash = '#solve'"); time.sleep(0.4)


def set_entry(pg, url, v, back='#solve'):
    """How to record times lives in Settings and is shared by every puzzle."""
    pg.goto(url + '#prefs'); time.sleep(0.6); visible(pg, f'#gEntry [data-en="{v}"]').click(); time.sleep(0.3)
    pg.goto(url + back); time.sleep(0.8)


def seeded(r, site, ctx=None):
    ctx = ctx or r.context()
    pg = r.page(ctx, site.url)
    open_puzzle(pg, '3'); open_puzzle(pg, '2')
    pg.evaluate(SEED); pg.reload(); time.sleep(1.5)
    return ctx, pg


def main():
    site = Site()
    with sync_playwright() as pw:
        r = Runner(pw)

        def t_loads():
            ctx = r.context(); pg = r.page(ctx, site.url)
            for pz in ['2', '3']:
                open_puzzle(pg, pz)
                for tab in ['learn', 'cards', 'timer', 'solve', 'onelook', 'prefs']:
                    pg.goto(site.url + '#' + tab); time.sleep(0.6)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_alg_data():
            s = open(os.path.join(ROOT, 'index.html')).read()
            algs = set(re.findall(r'"alg":"([^"]+)"', s))
            check(len(algs) > 100, f'only found {len(algs)} algs')
            doubled = [a for a in algs if any(x[0] == y[0] for x, y in zip(a.split(), a.split()[1:]))]
            check(not doubled, f'algs with a doubled turn (use U2, not U U): {doubled}')

        def t_backup_codes():
            ctx, pg = seeded(r, site); orig = pg.evaluate(SNAP)
            v3 = pg.evaluate('CubeLab.backupCode()')
            check(v3.startswith('CUBELAB3:'), 'new codes should start with CUBELAB3')
            v2 = pg.evaluate("""async () => { const a = {v:1, p2:JSON.parse(localStorage.getItem('cll-lab-v1')), p3:JSON.parse(localStorage.getItem('cube-lab-333-v1'))};
              const z = new Uint8Array(await new Response(new Blob([new TextEncoder().encode(JSON.stringify(a))]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
              let s = ''; for (const c of z) s += String.fromCharCode(c); return 'CUBELAB2:' + btoa(s).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,''); }""")
            check(len(v3) < len(v2), f'CUBELAB3 ({len(v3)}) should be shorter than CUBELAB2 ({len(v2)})')
            for label, code in [('CUBELAB3', v3), ('CUBELAB2', v2)]:
                c2 = r.context(); p2 = r.page(c2, site.url)
                ok = p2.evaluate('async c => { const parts = await CubeLab.parseBackup(c); if (!parts) return false; CubeLab.restoreBackup(parts); return true; }', code)
                check(ok, f'{label} code did not parse'); time.sleep(0.5)
                check(snap_when_saved(p2, orig) == orig, f'{label} restore did not bring back the same data')
                check(not c2.errors, f'{label} page errors: {c2.errors}'); c2.close()
            ctx.close()

        def t_short_code():
            fs = FakeFirestore()
            ctx = r.context(); ctx.route('https://firestore.googleapis.com/**', fs.handle)
            ctx, pg = seeded(r, site, ctx); orig = pg.evaluate(SNAP)
            pg.goto(site.url + '#prefs'); time.sleep(0.8)
            det = visible(pg, '#backup'); det.locator('> summary').click(); time.sleep(0.3)
            det.locator('.bkShort').click()
            pg.wait_for_function("() => [...document.querySelectorAll('.bkCode')].some(e => e.offsetParent && e.textContent)", timeout=20000)
            code = pg.evaluate("[...document.querySelectorAll('.bkCode')].find(e => e.offsetParent).textContent")
            check(re.fullmatch(r'[2-9A-HJKMNP-Z]{3}-[2-9A-HJKMNP-Z]{3}', code), f'bad short code {code!r}')
            c2 = r.context(); c2.route('https://firestore.googleapis.com/**', fs.handle); p2 = r.page(c2, site.url + '#prefs')
            d2 = visible(p2, '#backup'); d2.locator('> summary').click(); time.sleep(0.3)
            d2.locator('textarea:not([readonly])').fill(code.lower().replace('-', ''))
            d2.locator('#bkRestore').click(); p2.wait_for_function("() => [...document.querySelectorAll('#bkRestore')].some(b => b.offsetParent && /again/i.test(b.textContent))", timeout=20000)
            d2.locator('#bkRestore').click(); p2.wait_for_function("() => [...document.querySelectorAll('#bkMsg')].some(m => m.offsetParent && /Restored/.test(m.textContent))", timeout=20000); time.sleep(1)
            check(snap_when_saved(p2, orig) == orig, 'short code restore did not bring back the same data')
            d2.locator('textarea:not([readonly])').fill('ZZZ-ZZZ'); d2.locator('#bkRestore').click()
            check(wait_js(p2, "[...document.querySelectorAll('#bkMsg')].find(m => m.offsetParent)?.textContent || ''", lambda t: '24 hours' in t, 15), 'unknown code should explain that codes run out')
            check(not ctx.errors and not c2.errors, f'page errors: {ctx.errors + c2.errors}'); ctx.close(); c2.close()

        def t_mid_clock():
            """The inspection countdown and the running time sit in the same place, mid-screen, on every puzzle, with the scramble's picture open or not"""
            for w, h in ((393, 852), (1280, 900), (844, 390)):
                ctx = r.context(viewport={'width': w, 'height': h}, has_touch=w < 900, is_mobile=w < 900); pg = r.page(ctx, site.url); J = pg.evaluate; seen = {}
                J("() => { for (const z of ['2', '3', 'm']) { const d = CubeLab.dataOf(z); d.prefs = {...d.prefs, insp: true}; CubeLab.setData({[z]: d}); } }")
                at = lambda s: J("s => { const t = [...document.querySelectorAll(s + 'section:not([hidden]) .timer .t')].find(x => x.offsetParent), b = t.getBoundingClientRect(); return Math.round(b.top + b.height / 2 - innerHeight / 2); }", s)
                for ev in (['2', '3', '444', 'pyram', '777', 'minx'] if w == 393 else ['3', 'minx']):
                    root = '#app' + (ev if ev in '23' else 'M') + ' '
                    for open_ in (False, True):
                        J("([e, t]) => { e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#solve'; }", [ev, 0]); time.sleep(0.4)
                        pg.wait_for_function("s => { const e = [...document.querySelectorAll(s + 'section:not([hidden]) .scramble')].find(x => x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length > 5; }", arg=root, timeout=90000)
                        J("([s, o]) => document.querySelectorAll(s + '#sPrevWrap,' + s + '#mPrevWrap').forEach(d => { d.open = o; })", [root, open_]); time.sleep(0.5); J('scrollTo(0, 0)')
                        pg.keyboard.press('Space'); time.sleep(0.8); a = at(root); check(J("document.body.classList.contains('focus')"), f'{ev}: inspecting')
                        pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space'); time.sleep(0.8); b = at(root); check(abs(a) <= 3 and abs(b) <= 14, f'{ev} at {w}x{h}, picture {open_}: countdown {a}px and time {b}px from the middle')
                        pg.keyboard.press('KeyA'); time.sleep(0.6); check(J("s => { const e = [...document.querySelectorAll(s + 'section:not([hidden]) .stage')].find(x => x.offsetParent); return getComputedStyle(e).translate; }", root) in ('none', '0px'), f'{ev}: the timer goes back to its place')
                # a drill's timer going idle in the background leaves a running inspection alone; its own timer still ends it
                J("CubeLab.go('m', 'skewb'); location.hash = '#solve'"); time.sleep(0.6); pg.wait_for_function("() => !document.querySelector('#mScr .loading')", timeout=60000); pg.keyboard.press('Space'); time.sleep(0.4)
                got = J("() => { const f = () => document.body.classList.contains('focus'), a = f(); CubeLab.focusMode(false, document.querySelector('#ldBox')); const b = f(); CubeLab.focusMode(false, document.querySelector('#mBox')); return [a, b, f()]; }"); check(got == [True, True, False], f'only its own timer ends focus mode: {got}'); pg.keyboard.press('Escape')
                check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_case_back():
            """The Learn arrow on a case page goes to Learn, however many cases you've stepped through, and so does the phone's own back"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate
            for ev, cid in (('3', 'PLL-Ga'), ('2', 'CLL-Sune-2'), ('444', '444-p4ll-1')):
                s = ev in '23'; root = '#app' + (ev if s else 'M') + ' '; learn = root + ('#v-learn' if s else '#v-mlearn'); arrow = root + ('#caseBack' if s else '#lkBack')
                J("e => { e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#learn'; }", ev); time.sleep(0.7)
                def into():
                    if s: pg.locator(root + f'#groups [data-g="{cid.split("-")[0]}"]').first.click(); time.sleep(0.4); pg.locator(root + f'#learnSets [data-id="{cid}"] .morelink, ' + root + f'#learnSets [data-open="{cid}"]').first.click()
                    else: J("h => { location.hash = '#case-' + h; }", cid)
                    time.sleep(0.8); check(J('location.hash') == '#case-' + cid, f"{ev}: the case opens: {J('location.hash')}")
                def step(n):
                    for _ in range(n):
                        was = J('location.hash'); pg.locator(root + 'section:not([hidden]) .linkbtn[href^="#case-"]').last.click(); time.sleep(0.6); check(J('location.hash') != was and '#case-' in J('location.hash'), f'{ev}: the link at the bottom goes to the next case')
                for n in (0, 1, 3):
                    into(); step(n); pg.locator(arrow).click(); time.sleep(0.9); check(pg.locator(learn).is_visible(), f"{ev}: the arrow after {n} steps goes to Learn, not {J('location.hash')}")
                into(); step(2); J('history.back()'); time.sleep(0.9); check(pg.locator(learn).is_visible(), f"{ev}: the phone's back after 2 steps goes to Learn, not {J('location.hash')}")
                # a case, then another tab, then a case opened from there
                into(); J("location.hash = '#cards'"); time.sleep(0.7); J("h => { location.hash = '#case-' + h; }", cid); time.sleep(0.7); pg.locator(arrow).click(); time.sleep(0.9); check(pg.locator(learn).is_visible(), f"{ev}: from Cards, the arrow still goes to Learn, not {J('location.hash')}")
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_yau():
            """Yau on big cubes: the setting changes the drills, splits and Auto solve, old reduction splits stay, and the guide shows a whole example"""
            shots = os.environ.get('SHOTS')
            for w, h in ((390, 844), (1280, 860)):
                ctx = r.context(viewport={'width': w, 'height': h}); pg = r.page(ctx, site.url); J = pg.evaluate
                def shot(n):
                    if shots: pg.screenshot(path=f'{shots}/{w}-{n}.png')
                fits = lambda n: check(J('document.documentElement.scrollWidth <= innerWidth'), f'{w}: {n} is wider than the screen')
                def go(h): J("h => { location.hash = h; }", h); time.sleep(0.6)
                drills = lambda: J("[...document.querySelectorAll('#ldKind [data-lk]')].map(b => b.dataset.lk).join(' ')")
                J("CubeLab.go('m', '444')"); time.sleep(0.6); go('#timer'); check(drills() == 'algs cen cen2 edges', f'reduction drills: {drills()}')
                go('#prefs'); visible(pg, '#mEntry [data-men="split"]').click(); time.sleep(0.2); check('Reduction' in J("document.querySelector('#mBigM [aria-pressed=true]').textContent"), 'reduction to start'); go('#solve')
                def solve(k):
                    pg.wait_for_function("() => document.querySelector('#mScr').textContent.trim().split(/\\s+/).length > 30", timeout=20000); pg.locator('#mBox').scroll_into_view_if_needed(); pg.keyboard.down(' '); time.sleep(0.5); pg.keyboard.up(' '); time.sleep(0.7); hints = []
                    for _ in range(k): hints.append(J("document.querySelector('#mHint').textContent")); pg.keyboard.press(' '); time.sleep(0.65)
                    time.sleep(0.3); return hints
                steps = lambda: J("[...document.querySelectorAll('#mBlind .h')].map(x => x.textContent)")
                solve(3); check(steps() == ['Splits', 'Centers', 'Edges', '3x3'], f'reduction splits: {steps()}')
                go('#prefs'); pg.locator('#mBigM [data-bigm="yau"]').scroll_into_view_if_needed(); pg.locator('#mBigM [data-bigm="yau"]').click(); time.sleep(0.3); shot('settings'); fits('settings'); check('three cross edges' in pg.locator('#mBigNote').inner_text(), 'the note says what Yau is')
                go('#solve'); check(J("document.querySelector('#mBlind').hidden"), 'no Yau averages from a reduction solve'); hs = solve(5); check(hs[0].startswith('First two centers, 1 of 5') and hs[4].startswith('3x3, 5 of 5'), f'hints: {hs}'); check(steps() == ['Splits', 'First two centers', 'Cross edges', 'Last four centers', 'Remaining edges', '3x3'], f'Yau splits: {steps()}'); shot('splits'); fits('splits')
                kept = J("JSON.parse(localStorage.getItem('cube-lab-more-v1')).events['444'].sessions[0].solves.map(x => x[4].length).join()"); check(kept == '3,5', f'both solves keep their own splits: {kept}')
                J("[...document.querySelectorAll('#mList button, #mList [data-i]')].slice(0, 2).forEach(b => b.click())"); time.sleep(0.3)
                go('#timer'); check(drills() == 'algs cen ycross ycen yedge', f'Yau drills: {drills()}')
                for k in ('ycross', 'ycen', 'yedge'):
                    pg.locator(f'#ldKind [data-lk="{k}"]').click(); pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000)
                    pg.locator('#ldBox').scroll_into_view_if_needed(); pg.keyboard.down(' '); time.sleep(0.5); pg.keyboard.up(' '); time.sleep(0.5); pg.keyboard.press(' '); time.sleep(0.6); fits(k); pg.locator('#ldResult [data-lsee]').click(); time.sleep(0.6); check("z': white on the left" in pg.locator('#mvHint').inner_text(), f"{k}: how to hold it: {pg.locator('#mvHint').inner_text()}"); shot(k)
                    pg.locator('#mvClose').click(); time.sleep(0.4)
                shot('drill'); go('#solve'); pg.locator('#mAuto').click(); pg.wait_for_selector('#mvSteps .vstep', timeout=60000); time.sleep(0.5); names = J("[...document.querySelectorAll('#mvSteps .vstep')].map(x => x.textContent)"); check('yau' in pg.locator('#mvGroup').inner_text().lower() and [n in names[i] for i, n in enumerate(('First two centers', 'Three cross edges', 'Last four centers', 'Last cross edge', 'Last eight edges'))] == [True]*5 and not any('Cross (' in n or 'X-cross' in n for n in names), f'Yau auto solve: {names}'); shot('auto')
                # to the end one move at a time: Play would pause if a step were still turning
                J("async () => { const t = performance.now(); while (document.querySelector('#mvNote').textContent !== 'Solved.' && performance.now() - t < 110000){ const b = document.querySelector('#mvFwd'); if (!b.disabled) b.click(); await new Promise(r => setTimeout(r, 40)); } }"); check(pg.locator('#mvNote').inner_text() == 'Solved.', 'the Yau solve plays to the end'); shot('solved'); pg.locator('#mvClose').click(); time.sleep(0.4)
                go('#learn'); J("document.querySelector('[data-mhelp=\"guides\"]').click()"); time.sleep(0.4); pg.locator('[data-mhelp="g-yau"]').click(); pg.wait_for_selector('#mhEx [data-lex]', timeout=90000); check(pg.locator('#mhBody .gfigs svg').count() == 4 and pg.locator('#mhEx [data-lex]').count() == 6, 'four pictures and six parts'); shot('guide1'); fits('guide')
                for i, sel in ((2, '#mhBody section:nth-of-type(4)'), (3, '#mhBody section:nth-of-type(6)'), (4, '#mhEx')): J("s => document.querySelector(s).scrollIntoView()", sel); time.sleep(0.2); shot(f'guide{i}')
                pg.locator('#mhEx [data-lex]').nth(2).click(); time.sleep(0.6); pg.locator('#mvStep').click(); time.sleep(1.2); pg.locator('#mvStep').click(); time.sleep(1.2); shot('example'); pg.locator('#mvClose').click(); time.sleep(0.4)
                J("document.querySelector('#mhClose').click()"); time.sleep(0.4); go('#stats'); shot('stats'); fits('stats'); check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_backspace():
            """Backspace deletes the last time in every drill on every puzzle: right after stopping with the key still down, with a dropdown focused, and never from the slap that stops the clock"""
            ctx = r.context(viewport={'width': 1200, 'height': 900}); pg = r.page(ctx, site.url); J = pg.evaluate
            K = {'2': 'cll-lab-v1', '3': 'cube-lab-333-v1', 'm': 'cube-lab-more-v1'}
            count = lambda p: J("k => { const d = JSON.parse(localStorage.getItem(k)) || {}; const n = o => Object.values(o || {}).reduce((a, l) => a + l.length, 0); return n(d.times) + n(d.prac) + n(d.atk); }", K[p])
            def is_(app, want):   # saving to storage comes a moment after the page changes
                time.sleep(0.6); return any(count(app) == want or time.sleep(0.2) for _ in range(8))
            def run(app, stop, hold=False):
                box = f'#app{app.upper() if app == "m" else app} ' + ('#ldBox' if app == 'm' else '#tBox')
                pg.wait_for_function("([b, s]) => { const e = document.querySelector(s); return e.textContent.trim() && !e.querySelector('.loading'); }", arg=[box, box.split()[0] + (' #ldScr' if app == 'm' else ' #tScr')], timeout=60000)
                pg.keyboard.down(' '); time.sleep(0.45); pg.keyboard.up(' '); time.sleep(0.4); pg.keyboard.down(stop)
                if not hold: pg.keyboard.up(stop)
            def each(app, what, reset=True):
                n = count(app); run(app, 'j'); time.sleep(0.4); check(is_(app, n + 1), f'{what}: the time is saved'); pg.keyboard.press('Backspace'); time.sleep(0.4); check(is_(app, n), f'{what}: Backspace deletes it')
                run(app, 'j', True); time.sleep(0.5); pg.keyboard.press('Backspace'); time.sleep(0.4); check(is_(app, n), f'{what}: with the stopping key still down'); pg.keyboard.up('j')
                run(app, 'j', True); pg.keyboard.press('Backspace'); time.sleep(0.3); check(is_(app, n + 1), f'{what}: a slap across the keyboard keeps the time'); pg.keyboard.up('j'); time.sleep(0.1); pg.keyboard.press('Backspace'); time.sleep(0.3); check(is_(app, n), f'{what}: and Backspace after it deletes it')
            for app, drills in (('2', ['algs', 'first']), ('3', ['algs', 'cross', 'f2l'])):
                J("p => CubeLab.go(p)", app); time.sleep(0.6); J("location.hash = '#timer'"); time.sleep(0.6); root = f'#app{app} '
                for d in drills: pg.locator(root + f'#tPrac [data-tp="{d}"]').click(); time.sleep(0.5); each(app, f'{app} {d}')
                pg.locator(root + '#tPrac [data-tp="algs"]').click(); time.sleep(0.4)
                # a dropdown still focused after you picked something from it
                n = count(app); run(app, 'j'); time.sleep(0.4); J("r => { const s = [...document.querySelectorAll(r + '#v-timer select')].find(x => x.offsetParent) || (() => { const x = document.createElement('select'); document.querySelector(r + '#v-timer').append(x); return x; })(); s.focus(); }", root); pg.keyboard.press('Backspace'); time.sleep(0.3); check(is_(app, n), f'{app}: with a dropdown focused')
                pg.locator(root + '#tKind [data-tk="atk"]').click(); time.sleep(0.5); each(app, f'{app} attack'); pg.locator(root + '#tKind [data-tk="scr"]').click(); time.sleep(0.4)
            for ev, drills in (('444', ['algs', 'cen']), ('pyram', ['algs', 'v'])):
                J("e => CubeLab.go('m', e)", ev); time.sleep(0.6); J("location.hash = '#timer'"); time.sleep(0.6)
                for d in drills: pg.locator(f'#ldKind [data-lk="{d}"]').click(); time.sleep(0.4); each('m', f'{ev} {d}')
                pg.locator('#ldKind [data-lk="algs"]').click(); time.sleep(0.4); run('m', 'j'); time.sleep(0.4); pg.keyboard.press('3'); time.sleep(0.3); check('DNF' in pg.locator('#ldResult').inner_text(), f'{ev}: 3 makes it a DNF'); pg.keyboard.press('1'); time.sleep(0.3); check('DNF (' not in pg.locator('#ldResult').inner_text(), f'{ev}: 1 makes it OK'); pg.keyboard.press('Backspace'); time.sleep(0.3)
            pg.locator('#ldTk [data-ltk="atk"]').click(); time.sleep(0.4); each('m', 'pyram attack')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_alg_groups():
            """Gd perm's algs are split into groups: same moves, still right, never broken mid-group, and plain text underneath"""
            for w in (360, 1280):
                ctx = r.context(viewport={'width': w, 'height': 800}); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.6); J("location.hash = '#case-PLL-Gd'"); time.sleep(0.8); body = '#app3 #caseBody'; visible(pg, body + ' .chead .alg')
                bad = J(r"""() => { const src = CubeLab.src('engine3'), Cube = new Function(src + '; return Cube;')(), S0 = Cube.solved(), el = [...document.querySelectorAll('#app3 #caseBody .chead .alg, #app3 #caseBody .altitem code')].filter(x => x.querySelector('.mvg')), out = [];
                  if (el.length !== 5) out.push('grouped algs: ' + el.length); const after = a => { const s = Cube.apply(S0, a).join(''); return s; }, main = el[0].textContent, want = ['', 'U', 'U2', "U'"].flatMap(u => ['', 'U', 'U2', "U'"].map(v => after([u, main, v].filter(Boolean).join(' '))));
                  for (const a of [...el.map(x => x.textContent), "D' R U R' U' D R2 U' R U' R' U R' U R2", "R U R' y' R2 u' R U' R' U R' u R2"]){ if (/[()]/.test(a)) out.push('parentheses in the text: ' + a); if (!['', ' y', " y'", ' y2'].some(y => want.includes(after(a + y)))) out.push('not Gd: ' + a); }
                  for (const g of document.querySelectorAll('#app3 #caseBody .mvg')) if (new Set([...g.getClientRects()].map(b => Math.round(b.y))).size !== 1) out.push('a group breaks over two lines: ' + g.textContent);
                  if (!/\(/.test(getComputedStyle(document.querySelector('#app3 .mvg'), '::before').content)) out.push('no parentheses drawn'); if (document.documentElement.scrollWidth > innerWidth) out.push('too wide'); return out; }""")
                check(not bad, f'{w}: {bad}')
                if os.environ.get('SHOTS'): pg.screenshot(path=f"{os.environ['SHOTS']}/gd-{w}.png"); J("document.querySelector('#app3 #caseBody .altitem').scrollIntoView()"); pg.screenshot(path=f"{os.environ['SHOTS']}/gdalts-{w}.png")
                # Show parts keeps the groups around the boxes, and the 3D viewer shows them too
                g = lambda sel: J("s => [...document.querySelectorAll(s + ' .mvg')].map(x => x.textContent)", sel); pg.locator(body + ' [data-act="parts"]').first.click(); time.sleep(0.3); check(g('#app3 #caseBody .chead') == ["R2 U' R U'", "R' U R' U"] and 'Sexy' in pg.locator(body + ' .chead .aparts').inner_text(), f"{w}: with parts: {g('#app3 #caseBody .chead')}")
                if os.environ.get('SHOTS'): J("scrollTo(0, 0)"); pg.screenshot(path=f"{os.environ['SHOTS']}/gdparts-{w}.png")
                pg.locator(body + ' [data-act="parts"]').first.click(); pg.locator(body + ' .chero [data-v3]').click(); time.sleep(1); check(len(g('#app3 #vAlgSel')) == 11, f"{w}: viewer: {g('#app3 #vAlgSel')}"); check(J("document.querySelectorAll('#app3 #vToks .gs').length") == 4, 'gaps between the groups on the move buttons')
                if os.environ.get('SHOTS'): J("document.querySelector('#app3 #vAlgSel').scrollIntoView({block:'end'})"); pg.screenshot(path=f"{os.environ['SHOTS']}/gdview-{w}.png")
                pg.locator('#app3 #vClose').click(); time.sleep(0.5)
# every PLL's main alg is grouped, and the grouped text is still the same alg
                names = 'Aa Ab E F Ga Gb Gc Gd H Ja Jb Na Nb Ra Rb T Ua Ub V Y Z'.split()
                for n in names:
                    J("n => { location.hash = '#case-PLL-' + n; }", n); pg.wait_for_function("n => document.querySelector('#app3 #caseBody').dataset.for === 'PLL-' + n", arg=n); q = J("""() => { const c = document.querySelector('#app3 #caseBody .chead .alg'), w = innerWidth; return {n:c.querySelectorAll('.mvg').length, wide:document.documentElement.scrollWidth > w, bad:/[()]/.test(c.textContent)}; }"""); check(q['n'] >= 1 and not q['wide'] and not q['bad'], f'{w}: {n}: {q}')
                check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_zbll_spot():
            """ZBLL: no two cases in a set share a Spot it line, and the lookalikes circle exactly the stickers that differ"""
            # the cases, read by code of our own from the site's own cube
            src = open(os.path.join(ROOT, 'src/js/3x3/zbll-data.js'), encoding='utf-8').read(); zb = json.JSONDecoder().raw_decode(src[src.index('const ZB_DATA = ') + 16:])[0]; names = {'t': 'T', 'u': 'U', 'l': 'L', 'h': 'H', 'pi': 'Pi', 's': 'S', 'as': 'AS'}; cnt = {}; ids = []
            for k, *_ in zb: cnt[k] = cnt.get(k, 0) + 1; ids.append((names[k], f'ZB-{names[k]}-{cnt[k]}'))
            check(len(ids) == 472, f'{len(ids)} cases')
            ctx = r.context(viewport={'width': 1280, 'height': 900}); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.6); t0 = time.time()
            got = J("""async ids => { const out = []; for (const id of ids){ location.hash = '#case-' + id; for (let i=0;i<200;i++){ await new Promise(r => setTimeout(r, 4)); if (document.querySelector('#app3 #caseBody').dataset.for === id) break; } const b = document.querySelector('#app3 #caseBody');
              out.push({id, tip:b.querySelector(':scope > .spot').textContent, rows:[...b.querySelectorAll('.zbrow')].map(x => ({to:x.querySelector('a').getAttribute('href'), says:[...x.querySelectorAll('p')].map(p => p.textContent), pics:[...x.querySelectorAll('svg')].map(v => ({f:[...v.querySelectorAll('rect:not(.ring)')].map(q => q.getAttribute('fill')), at:[...v.querySelectorAll('rect:not(.ring)')].map(q => [+q.getAttribute('x'), +q.getAttribute('y')]), ring:[...v.querySelectorAll('.ring')].map(q => [+q.getAttribute('x'), +q.getAttribute('y')])}))}))}); } return out; }""", [i for _, i in ids])
            by = {}
            for (st, i), g in zip(ids, got): check(g['id'] == i, i); by.setdefault((st, g['tip']), []).append(i)
            same = {k: v for k, v in by.items() if len(v) > 1}; check(not same, f'{len(same)} Spot it lines are shared: {list(same.items())[:2]}')
            for g in got:
                check(len(g['rows']) <= 3, f"{g['id']}: {len(g['rows'])} lookalikes")
                for w in g['rows']:
                    a, b = w['pics']; diff = [k for k in range(21) if a['f'][k] != b['f'][k]]; want = [[round(x - 2.5, 1), round(y - 2.5, 1)] for x, y in (a['at'][k] for k in diff)]
                    key = lambda l: sorted((round(x), round(y)) for x, y in l); check(diff and len(a['ring']) == len(b['ring']) == len(diff) and all(any(abs(x - p) < .2 and abs(y - q) < .2 for p, q in a['ring']) for x, y in want), f"{g['id']} and {w['to']}: circles {a['ring']}, differ {want}")
                    check(w['says'][0].split(' ', 2)[2] != w['says'][1].split(' ', 2)[2] and 'undefined' not in ''.join(w['says']), f"{g['id']}: {w['says']}")
            print('      longest:', max((g['tip'] for g in got), key=len), '| most parts:', max(g['tip'].count('matches') + g['tip'].count('opposite') for g in got), f'| {time.time() - t0:.0f}s')
            if os.environ.get('SHOTS'):
                for w in (1280, 390):
                    pg.set_viewport_size({'width': w, 'height': 900})
                    for i in ('ZB-S-7', 'ZB-H-3'): J("i => { location.hash = '#case-' + i; }", i); time.sleep(0.8); J("document.querySelector('#app3 .zblike').scrollIntoView({block:'center'})"); pg.screenshot(path=f"{os.environ['SHOTS']}/zb-{w}-{i}.png"); check(J('document.documentElement.scrollWidth <= innerWidth'), f'{w}: too wide')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_about_cases():
            """About this case: for every PLL and ZBLL, the corners and edges it says move are the ones that solve the case; 2x2 top layers too"""
            ctx = r.context(viewport={'width': 1280, 'height': 900}); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.6)
            zb = {'T': 72, 'U': 72, 'L': 72, 'H': 40, 'Pi': 72, 'S': 72, 'AS': 72}; ids = [f'ZB-{k}-{i}' for k, n in zb.items() for i in range(1, n + 1)] + ['PLL-' + n for n in 'Aa Ab E F Ga Gb Gc Gd H Ja Jb Na Nb Ra Rb T Ua Ub V Y Z'.split()]
            bad = J(r"""async ids => { const src = CubeLab.src('engine3'), Cube = new Function(src + '; return Cube;')(), S0 = Cube.solved(), out = [], CO = {'front-right':[8,20,9], 'front-left':[6,38,18], 'back-left':[0,47,36], 'back-right':[2,11,45]}, ED = {front:[7,19], right:[5,10], left:[3,37], back:[1,46]}, pick = {front:['front-left','front-right'], back:['back-left','back-right'], left:['front-left','back-left'], right:['front-right','back-right']};
              // turn the words into where each piece goes
              const go = (t, edge) => { const m = {}; if (/^Already/.test(t)) return m; let l; for (const x of t.replace(/\.$/, '').split(/, and (?=swap)/)){ if ((l = x.match(/^swap the two (?:in |on the |at the )(front|back|left|right)/i))){ const [a, b] = pick[l[1]]; m[a] = b; m[b] = a; } else if ((l = x.match(/^swap ([a-z-]+) and ([a-z-]+)/i))){ const [a, b] = [l[1].toLowerCase(), l[2].toLowerCase()]; m[a] = b; m[b] = a; } else for (const y of x.split(', ')){ const q = y.toLowerCase().match(/^([a-z-]+) to ([a-z-]+)$/); if (!q) return null; m[q[1]] = q[2]; } } return m; };
              for (const id of ids){ location.hash = '#case-' + id; for (let i=0;i<300;i++){ await new Promise(r => setTimeout(r, 4)); if (document.querySelector('#app3 #caseBody').dataset.for === id) break; }
                const b = document.querySelector('#app3 #caseBody'), box = b.querySelector('.aboutbox'); if (!box){ out.push(id + ': nothing'); continue; } const d = Object.fromEntries([...box.querySelectorAll('dt')].map(x => [x.textContent, x.nextElementSibling.textContent])), c = go(d.Corners), e = go(d.Edges); if (!c || !e || /undefined|NaN/.test(box.textContent)){ out.push(id + ': ' + d.Corners + ' / ' + d.Edges); continue; }
                const un = Cube.invert(b.querySelector('.chead .alg').textContent), s = ['', 'x ', "x' ", 'x2 ', 'y ', "y' ", 'y2 ', 'z ', "z' ", 'z2 '].map(q => Cube.apply(S0, q + un)).find(q => [4, 13, 22].every(i => q[i] === S0[i])), set = (s, l) => l.map(i => s[i]).sort().join(''), homes = {}; for (const [T, mv] of [[CO, c], [ED, e]]) for (const k in T){ const to = mv[k] || k; if (!T[to]) { out.push(id + ': ' + to); continue; } homes[set(s, T[k])] = [T, to]; }
                // after the swaps, every piece sits where a turn of the top puts it
                if (!['', 'U', 'U2', "U'"].some(u => { const t = Cube.apply(S0, u); return Object.entries(homes).every(([k, [T, to]]) => set(t, T[to]) === k); })) out.push(id + ': ' + d.Corners + ' ' + d.Edges); }
              return out; }""", ids); check(not bad, f'{len(bad)} wrong: {bad[:4]}')
            for h in ('OLL-27', 'COLL-T-1', 'CMLL-T-1'): J("h => { location.hash = '#case-' + h; }", h); time.sleep(0.3); check(pg.locator('#app3 #caseBody .aboutbox dt').count() >= 5, h)
            J("CubeLab.go('2')"); time.sleep(0.4)
            for h in ('CLL-T-2', 'EG1-Pi-3', 'EG2-U-1'): J("h => { location.hash = '#case-' + h; }", h); time.sleep(0.4); t = pg.locator('#app2 #caseBody .aboutbox').inner_text(); check('Bottom' in t and 'undefined' not in t, t)
            for ev, h in (('333oh', '333oh-opll-3'), ('444', '444-b4ll-3'), ('444', '444-ppar-3')): J("([e, h]) => { CubeLab.go('m', e); location.hash = '#case-' + h; }", [ev, h]); time.sleep(0.6); check(pg.locator('#appM #lkBody .aboutbox dt').count() >= 5, h)
            if os.environ.get('SHOTS'):
                for w in (1280, 390):
                    pg.set_viewport_size({'width': w, 'height': 900})
                    for go, h in (("CubeLab.go('3')", 'PLL-Gd'), ("CubeLab.go('3')", 'ZB-S-7'), ("CubeLab.go('3')", 'COLL-T-4'), ("CubeLab.go('3')", 'OLL-27'), ("CubeLab.go('2')", 'CLL-T-2'), ("CubeLab.go('m', '444')", '444-ppar-3'), ("CubeLab.go('m', '777')", '777-c7-5')): J(go); J("h => { location.hash = '#case-' + h; }", h); time.sleep(0.8); pg.screenshot(path=f"{os.environ['SHOTS']}/ab-{w}-{h}.png", full_page=True); check(J('document.documentElement.scrollWidth <= innerWidth'), f'{w} {h}: too wide')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_spot_unique():
            """No two cases in a set share a Spot it line, on any puzzle"""
            ctx = r.context(viewport={'width': 1280, 'height': 900}); pg = r.page(ctx, site.url); J = pg.evaluate; n = 0
            for ev in ('333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto'):
                J("e => CubeLab.go('m', e)", ev); time.sleep(0.4); J("location.hash = '#learn'"); time.sleep(0.4)
                got = J("""async ev => { const P = '#appM #lkBody', out = [], ids = CubeLab.caseIds(ev); for (const [set, id] of ids){ location.hash = '#case-' + id; for (let i=0;i<300;i++){ await new Promise(r => setTimeout(r, 4)); if (document.querySelector(P).dataset.for === id) break; } const e = document.querySelector(P + ' .spot'); out.push([set, id, e ? e.textContent : '']); } return out; }""", ev); check(len(got) > 5, f'{ev}: {len(got)} cases'); n += len(got); by = {}
                for st, i, t in got: check(t and 'undefined' not in t and 'NaN' not in t, f'{i}: {t!r}'); by.setdefault((st, t), []).append(i)
                same = [v for v in by.values() if len(v) > 1]; check(not same, f'{ev}: {same[:4]}')
            print(f'      {n} cases'); check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_looks_like():
            """Looks like only lists cases with the same pattern at a glance: E perm has none, N perms have each other"""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.5); want = {'E': '', 'F': '', 'T': '', 'H': 'Z', 'Z': 'H', 'Ua': 'Ub', 'Ub': 'Ua', 'Ja': 'Jb', 'Jb': 'Ja', 'Na': 'Nb', 'Nb': 'Na', 'V': 'Y', 'Y': 'V', 'Ra': 'Ga', 'Ga': 'Ra', 'Rb': 'Gc', 'Gc': 'Rb', 'Gb': 'Gd', 'Gd': 'Gb', 'Aa': '', 'Ab': ''}
            for n, o in want.items():
                J("n => { location.hash = '#case-PLL-' + n; }", n); pg.wait_for_function("n => document.querySelector('#app3 #caseBody').dataset.for === 'PLL-' + n", arg=n); got = J("[...document.querySelectorAll('#app3 #caseBody .zbrow a')].map(a => a.getAttribute('href').slice(10)).join()"); check(got == o, f'{n}: {got!r}, not {o!r}'); check((pg.locator('#app3 #caseBody .zblike').count() == 1) == bool(o), f'{n}: box')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_auto_groups():
            """Algs are split into groups on every puzzle, never changing the moves; parentheses you type are kept"""
            ctx = r.context(viewport={'width': 360, 'height': 800}); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.5)
            # no case page is too wide, no group breaks over two lines, and the text has no parentheses in it
            look = lambda root: J("""root => { const b = document.querySelector(root), out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('too wide'); for (const g of b.querySelectorAll('.mvg')){ if (new Set([...g.getClientRects()].map(q => Math.round(q.y))).size !== 1) out.push('broken: ' + g.textContent); if (/[()]/.test(g.textContent)) out.push('text: ' + g.textContent); } return {out, n:b.querySelectorAll('.chead .mvg').length}; }""", root); none = 0
            for i in range(1, 58):
                J("i => { location.hash = '#case-OLL-' + i; }", i); pg.wait_for_function("i => document.querySelector('#app3 #caseBody').dataset.for === 'OLL-' + i", arg=i); q = look('#app3 #caseBody'); check(not q['out'], f"OLL {i}: {q['out']}"); none += not q['n']
            check(none == 0, f'{none} OLLs have no groups')
            for ev, ids in {'2': ['CLL-Sune-1', 'EG1-Pi-3'], '333oh': ['333oh-opll-3'], '444': ['444-ppar-8', '444-b4ll-20'], '666': ['666-ppar6-3', '666-opar6-1'], '777': ['777-c7-9'], 'pyram': ['pyram-l4e-5'], 'skewb': ['skewb-sint-4'], 'minx': ['minx-mep-4', 'minx-mco-3'], 'fto': ['fto-flb-20']}.items():
                for i in ids: J("([e, i]) => { e === '2' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#case-' + i; }", [ev, i]); time.sleep(0.5); q = look('#app2 #caseBody' if ev == '2' else '#appM #lkBody'); check(not q['out'] and q['n'], f'{i}: {q}')
            J("CubeLab.go('m', 'sq1'); location.hash = '#case-sq1-sep-3'"); time.sleep(0.5); check(pg.locator('#appM #lkBody .mvg').count() == 0, 'Square-1 has its own parentheses')
            # your own algs: your parentheses win, a turn added in front keeps the Gd split, and anything else is worked out
            g = lambda root: J("s => [...document.querySelectorAll(s + ' .chead .mvg')].map(x => x.textContent)", root)
            def own(ev, i, a, root, box, btn): J("([e, i]) => { e === '3' || e === '2' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#case-' + i; }", [ev, i]); time.sleep(0.6); pg.locator(root + ' ' + box).fill(a); pg.locator(root + ' ' + btn).first.click(); time.sleep(0.5); return g(root), pg.locator(root + ' .chead .alg, ' + root + ' .chead .aparts').first.inner_text()
            A3 = ('#app3 #caseBody', '#cus3', '[data-act="savealg"]')
            check(own('3', 'PLL-Gd', "D' R U R' U' D R2 U' R U' R' U R' U R2", *A3)[0][:3] == ["R U R' U'", "R2 U' R U'", "R' U R' U"], f"{g('#app3 #caseBody')}")
            check(own('3', 'OLL-27', "(R U) (R' U R) (U2 R')", *A3)[0] == ['R U', "R' U R", "U2 R'"], f"{g('#app3 #caseBody')}"); check(own('3', 'OLL-27', "(R U R' U R U2 R'", *A3)[0] in (["R U R' U", "R U2 R'"], ['R U', "R' U R", "U2 R'"]), 'one parenthesis missing')
            check(own('3', 'OLL-26', "(R' U') (R U' R') (U2 R)", *A3)[0] == ["R' U'", "R U' R'", 'U2 R'], f"with a turn in front: {g('#app3 #caseBody')}")
            x = own('2', 'CLL-Sune-1', "(R U) (R' U R) (U2 R')", '#app2 #caseBody', '#cus', '[data-act="savealg"]')[0]; check(x == ['R U', "R' U R", "U2 R'"], f'2x2: {x}')
            x = own('444', '444-b4ll-27', "(R U) (R' U R) (U2 R')", '#appM #lkBody', '#lkNew', '[data-lsave]')[0]; check(x == ['R U', "R' U R", "U2 R'"], f'4x4: {x}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_groups_off():
            """Settings can turn the alg groups off: on every puzzle at once, in the 3D viewer too, and it's remembered"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate; go = lambda ev, h: (J("([e, h]) => { e.length === 1 ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = h; }", [ev, h]), time.sleep(0.6))
            CASE = {'3': '#case-PLL-Gd', '2': '#case-CLL-Sune-1', '444': '#case-444-b4ll-27'}; drawn = lambda: J("[...document.querySelectorAll('.mvg')].filter(e => e.offsetParent && /\\(/.test(getComputedStyle(e, '::before').content)).length")
            def every(on, why):
                for ev, h in CASE.items(): go(ev, h); n = drawn(); check((n > 0) == on, f'{why}: {ev}: {n} groups drawn'); check(J('document.documentElement.scrollWidth <= innerWidth'), 'too wide')
            every(True, 'to begin with')
            for ev, box in (('3', '#gGroups'), ('2', '#gGroups'), ('444', '#mGroups')):
                go(ev, '#prefs'); b = visible(pg, box); check(b.is_checked(), f'{ev}: starts on'); b.click(); time.sleep(0.5); every(False, f'off from {ev}')
                if ev == '3': go('3', CASE['3']); pg.locator('#app3 .chero [data-v3]').click(); time.sleep(1); check(drawn() == 0 and J("[...document.querySelectorAll('#app3 #vToks .gs')].every(e => getComputedStyle(e).marginRight === '0px')"), 'viewer'); pg.locator('#app3 #vClose').click(); time.sleep(0.5); pg.reload(); time.sleep(1.4); every(False, 'after a reload')
                go(ev, '#prefs'); b = visible(pg, box); check(not b.is_checked(), f'{ev}: shows off'); b.click(); time.sleep(0.5); every(True, f'back on from {ev}')
            if os.environ.get('SHOTS'): go('3', '#prefs'); visible(pg, '#gGroups').scroll_into_view_if_needed(); pg.screenshot(path=os.environ['SHOTS'] + '/groupset.png')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_long_algs():
            """Status suggestions allow for a long alg: a 21-move Na at a good pace stays Mastered, a slow one doesn't, and it can be Mastered too"""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate
            # PLLs that average about 2.37, like the report
            oth = {'PLL-T': 2.3, 'PLL-Ja': 2.1, 'PLL-Ua': 1.9, 'PLL-Ga': 2.5, 'PLL-Y': 2.6, 'PLL-F': 2.9}; NA = 'PLL-Na'
            def sugg(st, times, i=NA):
                t = {**{k: [v]*6 for k, v in oth.items()}, i: times}; n = len(times)
                J("o => CubeLab.restoreBackup({'3': o})", {'status': {**{k: 'learned' for k in oth}, i: st}, 'times': t, 'cstat': {k: {'n': len(v), 'd': 0, 'r': 0, 'rn': min(12, len(v))} for k, v in t.items()}}); time.sleep(0.5); J("CubeLab.go('3')"); J("location.hash = '#learn'"); time.sleep(0.2); J("i => { location.hash = '#case-' + i; }", i); time.sleep(0.5); q = pg.locator('#app3 #caseBody .sugg p'); return q.inner_text() if q.count() else ''
            real = [3.1, 3.2, 3.67, 3.36, 3.21, 2.86, 3.12]
            check(sugg('mastered', real) == '', f"6.7 TPS on 21 moves stays Mastered: {sugg('mastered', real)!r}")
            t = sugg('mastered', [5.2]*7); check('5.20s, vs about' in t and '21-move alg' in t, f'really slow: {t!r}')
            t = sugg('mastered', [3.2]*7, 'PLL-Ub'); check('3.20s, vs your PLL usual of' in t, f'a short alg at that time does slip: {t!r}')
            t = sugg('learned', [2.9]*10); check('averaging 2.90s' in t and '21-move alg' in t, f'up to Mastered: {t!r}'); check(sugg('learned', [4.5]*10) == '', 'too slow for Mastered')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_expected():
            """Expected on case pages: your usual for the set, scaled to the alg's length, on every kind of puzzle; not there until 3 cases are timed"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate; box = lambda root: J("""s => { const b = [...document.querySelectorAll(s + ' .cstat')].find(x => x.textContent.startsWith('Expected')); return b ? [parseFloat(b.querySelector('b').textContent), b.querySelector('b').className, document.querySelector(s + ' .exnote').textContent] : null; }""", root)
            def go(ev, i): J("([e, i]) => { e.length === 1 ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#case-' + i; }", [ev, i]); time.sleep(0.6)
            go('3', 'PLL-Na'); check(box('#app3 #caseBody') is None, 'nothing to go on yet')
            T3 = {'PLL-T': 2.3, 'PLL-Ja': 2.1, 'PLL-Ua': 1.9, 'PLL-Na': 3.1}; J("o => CubeLab.restoreBackup({'3': o})", {'status': {k: 'learned' for k in T3}, 'times': {k: [v]*6 for k, v in T3.items()}}); time.sleep(0.6)
            J("CubeLab.go('3')"); n = {k: int(re.search(r'a (\d+)-move alg', (go('3', k), box('#app3 #caseBody'))[1][2]).group(1)) for k in T3}; check(n['PLL-Na'] == 21, f'{n}'); mt, mv = sum(T3.values())/4, sum(n.values())/4
            for k, avg in T3.items():
                go('3', k); e = box('#app3 #caseBody'); want = mt*(.25 + .75*n[k]/mv); check(abs(e[0] - want) < .006 and (e[1] == 'good') == (avg <= want) and 'PLL usual' in e[2], f'{k}: {e}, want {want:.3f}'); check(J('document.documentElement.scrollWidth <= innerWidth'), 'too wide')
            go('3', 'PLL-Ga'); e = box('#app3 #caseBody'); check(e and e[1] == '', f'a case with no times still has one: {e}')
            J("o => CubeLab.restoreBackup({'2': o})", {'status': {f'CLL-Sune-{i}': 'learned' for i in range(1, 4)}, 'times': {f'CLL-Sune-{i}': [1.5]*5 for i in range(1, 4)}}); time.sleep(0.5); go('2', 'CLL-Sune-1'); check(box('#app2 #caseBody'), '2x2')
            ids = [f'333oh-opll-{i}' for i in (1, 2, 3)]; J("([ids]) => { const d = CubeLab.dataOf('m'); d.times = {...d.times, ...Object.fromEntries(ids.map(i => [i, [3, 3.2, 3.1]]))}; CubeLab.setData({m:d}); }", [ids]); time.sleep(0.5); go('333oh', ids[1]); e = box('#appM #lkBody'); check(e and 2 < e[0] < 5, f'OH: {e}')
            if os.environ.get('SHOTS'):
                for w in (390, 1280): pg.set_viewport_size({'width': w, 'height': 844}); go('3', 'PLL-Na'); J("document.querySelector('#app3 .cs-stats').scrollIntoView({block:'center'})"); pg.screenshot(path=f"{os.environ['SHOTS']}/exp-{w}.png")
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_solve_clock():
            """Auto solve's timer counts while it plays, keeps up with the clock, follows the steps and the speed, and isn't there for a single alg"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate
            for ev in ('2', '3', '444', 'sq1'):
                s = ev in '23'; p = '#app' + (ev if s else 'M') + ' '; v = 'v' if s else 'mv'; J("([e, s]) => { s ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#solve'; }", [ev, s]); time.sleep(1); clk = pg.locator(f'{p}#{v}Now .vclock') if s else pg.locator(f'#{v}Now .vclock')
                pg.locator(p + 'button:visible', has_text='Auto solve').first.click(); clk.wait_for(timeout=30000); time.sleep(0.5); q = (lambda i: pg.locator((p if s else '') + f'#{v}{i}')); num = lambda: [float(x) for x in re.findall(r'[\d.]+', clk.inner_text())]
                q('Speed').evaluate("(e, x) => { e.value = x; e.dispatchEvent(new Event('change', {bubbles:true})); }", '240'); time.sleep(0.2); n0 = num(); check(len(n0) == 1 and n0[0] > 1, f'{ev}: the whole solve first: {n0}'); q('Speed').evaluate("(e, x) => { e.value = x; e.dispatchEvent(new Event('change', {bubbles:true})); }", '420'); time.sleep(0.2); check(abs(num()[0]/n0[0] - 420/240) < .1, f'{ev}: slower takes longer: {num()} {n0}')
                q('Play').click(); time.sleep(0.5); a, t0 = num(), time.time(); time.sleep(1.5); b, dt = num(), time.time() - t0; check(len(a) == len(b) == 2 and abs((b[0] - a[0]) - dt) < .6, f'{ev}: {a} to {b} in {dt:.2f}s')
                if os.environ.get('SHOTS'): pg.screenshot(path=f"{os.environ['SHOTS']}/clk-{ev}.png")
                q('Play').click(); time.sleep(0.8); c = clk.inner_text(); time.sleep(0.6); check(clk.inner_text() == c, f'{ev}: paused')
                q('Reset').click(); time.sleep(0.7); q('Speed').evaluate("(e, x) => { e.value = x; e.dispatchEvent(new Event('change', {bubbles:true})); }", '60' if ev == '2' else '70'); q('Play').click(); pg.wait_for_function("id => /Replay/.test([...document.querySelectorAll('#' + id)].find(e => e.offsetParent).textContent)", arg=v + 'Play', timeout=60000); time.sleep(0.2); e = num(); check(len(e) == 1 and abs(e[0] - n0[0]*(60 if ev == '2' else 70)/240) < .2, f'{ev}: ends on the total: {e}, not {n0[0]*(60 if ev == '2' else 70)/240:.2f}: {q("Now").inner_html()[:300]} {q("Speed").input_value()}')
                q('Close').click(); time.sleep(0.6)
            J("CubeLab.go('3'); location.hash = '#case-PLL-T'"); time.sleep(0.6); pg.locator('#app3 .chero [data-v3]').click(); time.sleep(1); check(pg.locator('#app3 .vclock:visible').count() == 0, 'not for one alg')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_my_pace():
            """My pace plays at your usual TPS (there once 3 cases are timed, and remembered); a solve's moves are evenly spaced, and the step cards keep one border after a tap"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate; num = lambda s: float(re.findall(r'[\d.]+', s)[-1])
            menu = lambda v: J("v => { const fits = e => { const c = getComputedStyle(e), x = document.createElement('canvas').getContext('2d'); x.font = c.font; return x.measureText(e.selectedOptions[0].textContent).width <= e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) + .5 && e.parentNode.scrollWidth <= e.parentNode.clientWidth; }, e = [...document.querySelectorAll('#' + v)].find(x => x.offsetParent); return [e.value, [...e.options].map(o => o.textContent), fits(e)]; }", v); setv = lambda v, x: J("([v, x]) => { const e = [...document.querySelectorAll('#' + v)].find(x => x.offsetParent); e.value = x; e.dispatchEvent(new Event('change', {bubbles:true})); }", [v, x])
            # the line is '4x4 | 131 moves' with drawn separators, so read its last piece of text
            moves = lambda g: int(re.match(r'\s*(\d+) move', g.evaluate("e => { const w = document.createTreeWalker(e, 4); let t = '', n; while ((n = w.nextNode())) if (/\\d+ move/.test(n.textContent)) t = n.textContent.match(/\\d+ move/)[0]; return t; }")).group(1))
            def solve(ev):
                s = ev in '23'; p = '#app' + (ev if s else 'M') + ' '; J("([e, s]) => { s ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#solve'; }", [ev, s]); time.sleep(0.2); pg.locator(p + 'button:visible', has_text='Auto solve').first.click(); c = pg.locator('.vclock:visible'); c.wait_for(timeout=30000); time.sleep(0.4); return c, pg.locator(('#v' if s else '#mv') + 'Group:visible')
            c, g = solve('3'); check(menu('vSpeed')[1] == ['Slow', 'Normal', 'Fast', 'Pro'], f"no times yet: {menu('vSpeed')}"); check(J("[...document.querySelectorAll('#app3 #vToks .gs')].length") == 0, 'gaps between the moves of a solve'); pg.locator('#app3 #vClose').click(); time.sleep(0.5)
            J("o => CubeLab.restoreBackup(o)", {'3': {'status': {k: 'learned' for k in ('PLL-T', 'PLL-Y', 'PLL-Na')}, 'times': {'PLL-T': [2.8]*5, 'PLL-Y': [3.4]*5, 'PLL-Na': [4.2]*5}}, '2': {'times': {f'CLL-Sune-{i}': [2]*5 for i in (1, 2, 3)}}}); time.sleep(0.6)
            J("([ids]) => { const d = CubeLab.dataOf('m'); d.times = {...d.times, ...Object.fromEntries(ids.map(i => [i, [3, 3.2, 3.1]]))}; CubeLab.setData({m:d}); }", [[f'444-p4ll-{i}' for i in (1, 2, 3)]]); time.sleep(0.5); J("CubeLab.go('3')"); tl = []
            for k, x in (('PLL-T', 2.8), ('PLL-Y', 3.4), ('PLL-Na', 4.2)): J("k => { location.hash = '#case-' + k; }", k); time.sleep(0.4); tl.append(len([t for t in J("document.querySelector('#app3 #caseBody .chead .alg').textContent").split() if t[0] not in 'xyz'])/x)
            tps = sorted(tl)[1]; check(4 < tps < 6, f'{tps}')
            for ev in ('3', '2', '444'):
                c, g = solve(ev)
                for _ in range(8):
                    if moves(g) >= 9: break
                    pg.locator('#vClose:visible, #mvClose:visible').click(); time.sleep(0.5); pg.locator('button:visible', has_text='New scramble').first.click(); time.sleep(0.8); c, g = solve(ev)
                v = 'vSpeed' if ev in '23' else 'mvSpeed'; m = menu(v); check(m[1][-1] == 'My pace', f'{ev}: {m}'); setv(v, 'mine'); time.sleep(0.3); check(menu(v)[0] == 'mine', 'picked')
                for w in (320, 350, 360, 375, 393, 430):
                    pg.set_viewport_size({'width': w, 'height': 844}); J("for (const b of document.querySelectorAll('#vPlay, #mvPlay')) b.textContent = 'Replay'"); check(menu(v)[2], f'{ev}: {w}: the name fits beside Replay'); J("for (const b of document.querySelectorAll('#vPlay, #mvPlay')) b.textContent = 'Play'")
                pg.set_viewport_size({'width': 390, 'height': 844}); mv = moves(g); tot = num(c.inner_text())
                if ev == '3': check(mv/tps*.8 < tot < mv/tps*1.25 + 11, f'{mv} moves at {tps} TPS: {tot}s')   # the turning, and a look before each step
                else: check(.12 < tot/mv < .9, f'{ev}: {mv} moves in {tot}s')
                pl = pg.locator('#vPlay:visible, #mvPlay:visible'); pl.click(); time.sleep(1.2); pl.click(); time.sleep(0.6); check(0.7 < float(re.findall(r'[\d.]+', c.inner_text())[0]) < 2.2, f'{ev}: {c.inner_text()}')
                if os.environ.get('SHOTS'): pg.screenshot(path=f"{os.environ['SHOTS']}/pace-{ev}.png")
                st = pg.locator('.vstep.cur:visible').first; bg = lambda: st.evaluate("e => getComputedStyle(e).backgroundColor + getComputedStyle(e).boxShadow"); b0 = bg(); st.hover(); time.sleep(0.4); check(bg() == b0 and 'inset' in b0, f'{ev}: the current step looks the same after a tap: {b0}')
                pg.locator('#vClose:visible, #mvClose:visible').click(); time.sleep(0.6)
            pg.reload(); time.sleep(1.5); solve('3'); check(menu('vSpeed')[0] == 'mine', 'remembered'); check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_pace_plan():
            """My pace: steady turning at your TPS with no pauses, a case you've timed plays at your speed on it, and looking only counts when your own solve is compared"""
            ctx = r.context(viewport={'width': 1280, 'height': 900}); pg = r.page(ctx, site.url); J = pg.evaluate
            ms = J("CubeLab.paceOf([{t:\"R U R' U'\".split(' '), tps:5}, {t:\"y R U R' U' R' F R F' U2\".split(' '), tps:8}], t => /2/.test(t) ? 1.4 : 1)")
            check(len(ms) == 14 and all(abs(x - 200) < .01 for x in ms[:4]) and abs(sum(ms[4:]) - (9 + .7)/8*1000) < 1 and max(ms[4:13]) - min(ms[4:13]) < .01, f'{ms}')
            base = {'status': {k: 'learned' for k in ('PLL-T', 'PLL-Y', 'PLL-Na')}, 'times': {'PLL-T': [2.8]*5, 'PLL-Y': [3.4]*5, 'PLL-Na': [4.2]*5}, 'prefs': {'vSpeed': 'mine', 'asUse': ''}}; SCR = "R U2 F' R2 U' F R' U2 B L2 D R F2 U L' D2 B R2"
            def total(extra): J("o => CubeLab.restoreBackup({'3': o})", {**base, **extra}); time.sleep(0.5); J("CubeLab.go('3')"); J("location.hash = '#prefs'"); time.sleep(0.4); J("s => { document.querySelector('#app3 #pasteBox').open = true; document.querySelector('#pasteIn3').value = s; document.querySelector('#app3 #pasteGo').click(); }", SCR); pg.locator('#app3 .vclock:visible').wait_for(timeout=20000); time.sleep(0.4); t = float(re.findall(r'[\d.]+', pg.locator('#app3 .vclock').inner_text())[-1]); st = J("[...document.querySelectorAll('#app3 .vstep b')].map(b => b.textContent)"); pg.locator('#app3 #vClose').click(); time.sleep(0.5); return t, st
            for SCR in (SCR, "F2 R U' B2 D L' F R2 U B' L2 D2 F' R U2 L B D' R2 F", "L U2 R' F D2 B' U R2 F' L2 D B2 U' R F2 D' L B U2 R'"):   # one that doesn't skip OLL
                t0, steps = total({})
                if any(re.match(r'OLL \d', x) for x in steps): break
            oll = next(x for x in steps if x.startswith('OLL')); oid = oll.replace(' ', '-'); check(re.match(r'OLL-\d+$', oid), f'{steps}')
            t1, _ = total({'recog': {oid: [2.6]*5}}); check(abs(t1 - t0) < .05, f'recognition adds no pause: {t0} to {t1}')
            t2, _ = total({'times': {**base['times'], oid: [12]*5}}); check(t2 - t0 > 5, f'a case you are slow on takes longer: {t0} to {t2}')
            # played in full, it never stands still between moves
            J("o => CubeLab.restoreBackup({'3': o})", base); time.sleep(0.5); J("CubeLab.go('3')"); J("location.hash = '#prefs'"); time.sleep(0.3); J("s => { document.querySelector('#app3 #pasteBox').open = true; document.querySelector('#pasteIn3').value = s; document.querySelector('#app3 #pasteGo').click(); }", SCR); c = pg.locator('#app3 .vclock'); c.wait_for(timeout=20000); time.sleep(0.5)
            at = J("""async () => { const cur = () => (document.querySelector('#app3 .vstep.cur') || {}).textContent + '|' + ((document.querySelector('#app3 #vToks .cur') || {dataset:{}}).dataset.vt), out = []; let was = cur(); document.querySelector('#app3 #vPlay').click(); const t0 = performance.now(); while (performance.now() - t0 < 7000){ await new Promise(requestAnimationFrame); const x = cur(); if (x !== was){ out.push(performance.now()); was = x; } } return out.slice(1).map((t, i) => t - out[i]); }""")
            check(len(at) > 12 and max(at) < 700, f'a pause between moves: {[round(x) for x in at]}'); pg.locator('#app3 #vPlay').click(); time.sleep(0.8); cur = lambda: J("document.querySelector('#app3 #vToks .cur').dataset.vt"); x = cur(); time.sleep(1); check(cur() == x, 'pause stops it')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_fold_phone():
            """Advanced under Auto solve opens smoothly on a phone: the box only grows, and the page doesn't jump"""
            ctx, pg = seeded(r, site); J = pg.evaluate; J("CubeLab.go('3')"); pg.set_viewport_size({'width': 393, 'height': 760}); J("location.hash = '#solve'"); time.sleep(0.9); pg.locator('#app3 #sAuto').click(); pg.locator('#app3 #vAdv').wait_for(timeout=20000); time.sleep(0.8)
            run = lambda: J("""async () => { const d = document.querySelector('#app3 #vAdv'), b = () => d.getBoundingClientRect(); d.scrollIntoView({block:'center'}); const top = b().top, was = b().height; d.querySelector('summary').click(); const hs = [], t0 = performance.now(); let jump = 0; while (performance.now() - t0 < 600){ await new Promise(requestAnimationFrame); hs.push(b().height); if (d.open && hs.at(-1) > was) jump = Math.max(jump, Math.abs(b().top - top)); } return [was, hs, jump]; }""")
            was, hs, jump = run(); check(min(hs) >= was - 1 and hs[-1] > was + 100 and all(y >= x - 1 for x, y in zip(hs, hs[1:])), f'opening: {was} {[round(h) for h in hs]}'); check(jump < 2, f'the page jumped {jump}'); was, hs, _ = run(); check(min(hs) >= hs[-1] - 1 and hs[-1] < 60, f'closing: {[round(h) for h in hs]}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_solve_options():
            """Auto solve's Advanced: each technique is used only when it is on and helps, every mix solves, a change redoes the same scramble on the spot, and it is remembered. Not in Roux, and the rest of the site's solver is unchanged"""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate; J("CubeLab.go('3')"); time.sleep(0.6); import random as _r; rn = _r.Random(11); KNOW = {f'OLL-{i}' for i in range(21, 46)} | {'PLL-' + k for k in ('T', 'Ua', 'Ub', 'H', 'Z', 'Ja', 'Jb')}
            J("o => CubeLab.restoreBackup({'3': o})", {'status': {k: 'learned' for k in KNOW}}); time.sleep(0.5)
            def scr():
                o, l = [], ''
                while len(o) < 24:
                    f = rn.choice('URFDLB')
                    if f != l: o.append(f + rn.choice(['', '2', "'"])); l = f
                return ' '.join(o)
            ALL = ['x', 'xx', 'af2l', 'wv', 'sv', 'ocls', 'zbls', 'coll', 'zbll']; PRE = {'af2l': 'AF2L-', 'wv': 'WV-', 'sv': 'SV-', 'ocls': 'OCLS-', 'zbls': 'ZBLS-', 'coll': 'COLL-', 'zbll': 'ZB-'}
            solve = lambda s, use, two=False, known=False: J("([s, o]) => CubeLab.solveAdv(s, o)", [s, {'use': use, 'two': two, 'known': known}])
            def legal(a, use, two, known, s):
                check(a and a['ok'] and a['cost'] is not None, f'{use} {two} {known}: {s}'); c = next(x['label'] for x in a['steps'] if x['kind'] == 'cross'); check(c.startswith('Cross (') or (c.startswith('X-') and 'x' in use) or (c.startswith('Double') and 'xx' in use), f'{use}: {c}')
                for x in a['steps']:
                    i = x['id']; k = next((k for k, p in PRE.items() if i.startswith(p)), None)
                    if k: check(k in use and not known and not (two and k in ('coll', 'zbll')), f'{i} with {use}')
                    if two and i: check(not re.match(r'(OLL|PLL)-', i), f'{i} in 2-look')
                    if known and re.match(r'(OLL|PLL)-', i): check(i in KNOW, f'{i} is not known')
            costs = []
            for n in range(40):
                s = scr(); b = {}
                for name, use, two, known in (('none', [], False, False), ('x', ['x'], False, False), ('all', ALL, False, False), ('two', ALL, True, False), ('known', ALL, False, True), ('mix', rn.sample(ALL, 4), False, False)): a = solve(s, use, two, known); legal(a, use, two, known, s); b[name] = a
                check(len(b['x']['steps']) and b['all']['cost'] <= b['x']['cost'] + 8, f"{s}: {b['x']['cost']} to {b['all']['cost']}"); costs.append([b[k]['cost'] for k in ('none', 'x', 'all')])
            m = [sum(c[i] for c in costs)/len(costs) for i in range(3)]; check(m[0] > m[1] > m[2] + 8, f'each step up helps on average: {m}')
            # each set is picked when the scramble suits it, and left alone when it's off or doesn't fit
            inv = lambda a: ' '.join(t[:-1] if t.endswith("'") else t if t.endswith('2') else t + "'" for t in reversed(a.split()))
            T = "R U R' U' R' F R2 U' R' U' R U R' F'"; got = {}
            for k, ids in (('wv', range(1, 28)), ('sv', range(1, 28)), ('ocls', range(1, 40)), ('zbls', range(1, 30)), ('coll', range(1, 6)), ('zbll', range(1, 10)), ('af2l', range(1, 10))):
                for i in ids:
                    cid = {'wv': f'WV-{i}', 'sv': f'SV-{i}', 'ocls': f'OCLS-1-{i}', 'zbls': f'ZBLS-{i}-2', 'coll': f'COLL-T-{i}', 'zbll': f'ZB-T-{i}', 'af2l': f'AF2L-BS{i}'}[k]; g = J("([i, t]) => CubeLab.setupOf(i, t)", [cid, T if k in ('wv', 'sv', 'ocls') else ''])
                    if not g: continue
                    a = solve(g, [k]); check(a and a['ok'], f'{cid}: {g}'); got[k] = got.get(k, 0) + any(x['id'].startswith(PRE[k]) for x in a['steps']); check(not any(x['id'].startswith(PRE[k]) for x in solve(g, [])['steps']), f'{cid}: used while off')
            check(all(got.get(k, 0) >= 3 for k in PRE), f'picked when it fits: {got}'); print('      picked', got)
            # on the page
            J("location.hash = '#solve'"); time.sleep(1); pg.locator('#app3 #sAuto').click(); pg.locator('#app3 .vclock:visible').wait_for(timeout=20000); time.sleep(0.4); scrt = lambda: J("document.querySelector('#app3 #vScr').textContent"); s0 = scrt(); first = lambda: J("[...document.querySelectorAll('#app3 .vstep b')].map(b => b.textContent)"); check(J("!document.querySelector('#vAdv').open"), 'closed to begin with'); pg.locator('#vAdv summary').click(); time.sleep(0.3)
            on = lambda: J("[...document.querySelectorAll('#vAdvUse [aria-pressed=true]')].map(b => b.dataset.use)"); check(on() == ['x'], f'{on()}')
            for k in ALL[1:]: pg.locator(f'#vAdvUse [data-use="{k}"]').click(); time.sleep(0.5)
            check(on() == ['all'] + ALL, f'{on()}'); pg.locator('#vAdvUse [data-use="all"]').click(); time.sleep(0.5); check(on() == ['x'], 'All again goes back to the usual'); pg.locator('#vAdvUse [data-use="all"]').click(); time.sleep(0.5); check(on() == ['all'] + ALL and scrt() == s0 and J("document.querySelector('#vAdv').open"), f'{on()}'); note = lambda: pg.locator('#vUsed').inner_text(); check(note().startswith('Uses '), note()); cr = next(x for x in first() if 'ross' in x); check(('Double X-cross' in note()) == cr.startswith('Double'), f'{note()} / {cr}'); check(J('document.documentElement.scrollWidth <= innerWidth'), 'too wide')
            if os.environ.get('SHOTS'): pg.locator('#vAdv').scroll_into_view_if_needed(); pg.screenshot(path=os.environ['SHOTS'] + '/adv-390.png'); pg.set_viewport_size({'width': 1280, 'height': 900}); time.sleep(0.5); pg.screenshot(path=os.environ['SHOTS'] + '/adv-1280.png'); pg.set_viewport_size({'width': 390, 'height': 844})
            pg.locator('#vAdvTwo').click(); time.sleep(0.8); check(pg.locator('#vAdvUse [data-use="zbll"]').is_disabled() and not any(re.match(r'OLL \d|\w+ perm', x) for x in first()), f'{first()}'); pg.locator('#vAdvTwo').click(); time.sleep(0.6); check(on() == ['all'] + ALL, 'COLL and ZBLL come back'); pg.locator('#vAdvKnown').click(); time.sleep(0.8)
            pg.locator('#app3 #vClose').click(); time.sleep(0.5); pg.reload(); time.sleep(1.5); J("CubeLab.go('3'); location.hash = '#solve'"); time.sleep(1); pg.locator('#app3 #sAuto').click(); pg.locator('#app3 .vclock:visible').wait_for(timeout=20000); time.sleep(0.4); check(on() == ['all'] + ALL and J("document.querySelector('#vAdvKnown').checked"), 'remembered'); pg.locator('#app3 #vClose').click(); time.sleep(0.5)
            J("location.hash = '#case-PLL-T'"); time.sleep(0.6); pg.locator('#app3 .chero [data-v3]').click(); time.sleep(0.8); check(pg.locator('#vAdv').is_hidden(), 'not for a single alg'); pg.locator('#app3 #vClose').click(); time.sleep(0.4)
            J("CubeLab.go('m', '333oh'); location.hash = '#solve'"); time.sleep(1); pg.locator('#mAuto').click(); pg.locator('#mvNow .vclock').wait_for(timeout=20000); time.sleep(0.4); check(not J("[...document.querySelectorAll('#mvSteps b')].some(b => /Double|Yellow edges/.test(b.textContent))"), 'one-handed keeps the usual solver'); pg.locator('#mvClose').click()
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_solve_layout():
            """The Auto solve view: the step card sits under the cube and keeps its height, so the buttons stay put; turning the cube is part of the cross; each technique says what it saved; and your own solve with splits is compared step by step"""
            ctx, pg = seeded(r, site); J = pg.evaluate; J("CubeLab.go('3')"); KEY = 'cube-lab-333-v1'
            J("""() => { const d = CubeLab.dataOf('3'); d.prefs.asUse = 'x,xx,af2l,wv,sv,ocls,zbls,coll,zbll'; d.prefs.vSpeed = 'mine'; const x = d.sessions[0].solves.at(-1); x[3] = "R2 F2 L2 D F2 D F2 R2 D U2 R' F2 U' R F D2 B2 R' F' U B'"; x[0] = 20000; x[1] = 0; x[4] = [3000, 12500, 15700]; x.length = 5; CubeLab.setData({'3': d}); }"""); time.sleep(0.6)
            for w, h in ((393, 852), (360, 740), (1280, 900)):
                pg.set_viewport_size({'width': w, 'height': h}); J("CubeLab.go('3'); location.hash = '#solve'"); time.sleep(0.9); b = pg.locator('#app3 [data-sauto]')
                if not b.count(): pg.locator('#app3 #sList > *').first.click(); time.sleep(0.4)
                b.first.click(); pg.locator('#app3 .vclock:visible').wait_for(timeout=20000); time.sleep(0.6)
                lab = J("[...document.querySelectorAll('#app3 .vstep b')].map(b => b.textContent)"); check(not any(x.startswith('Hold') for x in lab) and J("document.querySelector('#app3 .vstep code').textContent").startswith('x2 '), f'{lab}'); check(J("document.querySelector('#app3 #vGroup').textContent").strip().endswith('moves'), 'move count')
                y = lambda q: J("q => { const b = document.querySelector('#app3 ' + q).getBoundingClientRect(); return [b.top, b.bottom]; }", q); c, k, l = y('.stepcard'), y('.ctrl'), y('#vSteps'); check(c[1] <= k[0] and k[1] <= l[0] and k[1] <= h, f'{w}: {c} {k} {l}'); tops = set()
                for n in range(len(lab)): J("n => document.querySelectorAll('#app3 .vstep')[n].click()", n); time.sleep(0.25); tops.add(round(y('.ctrl')[0])); check(J("() => { const c = document.querySelector('#app3 .stepcard'); return c.scrollHeight <= c.clientHeight + 1; }"), 'the card holds its moves')
                check(len(tops) == 1, f'{w}: the buttons moved: {tops}'); check(J('document.documentElement.scrollWidth <= innerWidth'), 'too wide')
                J("document.querySelectorAll('#app3 .vstep')[0].click()"); time.sleep(0.3); t = pg.locator('#app3 #vNow').inner_text(); check('go in with the cross' in t and 'Saves' in t, t); check(pg.locator('#app3 #vUsed').inner_text().startswith('Uses '), 'what it used')
                rows = J("[...document.querySelectorAll('#app3 #vCmp tbody tr')].map(r => [...r.children].map(c => c.textContent))"); check([x[0] for x in rows] == ['Cross', 'F2L', 'OLL', 'PLL', 'Total'] and [x[1] for x in rows] == ['3.00', '9.50', '3.20', '4.30', '20.00'], f'{rows}'); num = lambda v: 0 if v == '–' else float(v.replace('−', '-'))
                for x in rows: check(abs(num(x[1]) - num(x[2]) - num(x[3])) < .02, f'{x}')
                check(abs(sum(num(x[2]) for x in rows[:4]) - num(rows[4][2])) < .03 and abs(num(rows[4][2]) - float(re.findall(r'[\d.]+', pg.locator('#app3 .vclock').inner_text())[-1])) < .011, f'adds up to the clock: {rows}'); pg.locator('#app3 #vClose').click(); time.sleep(0.5)
            pg.locator('#app3 #sAuto').click(); pg.locator('#app3 .vclock:visible').wait_for(timeout=20000); time.sleep(0.4); check(pg.locator('#app3 #vCmp').is_hidden(), 'a fresh scramble has nothing to compare'); pg.locator('#app3 #vClose').click(); time.sleep(0.4)
            J("location.hash = '#case-PLL-T'"); time.sleep(0.6); pg.locator('#app3 .chero [data-v3]').click(); time.sleep(0.8); check(pg.locator('#app3 #vCmp').is_hidden() and pg.locator('#app3 #vUsed').is_hidden() and J("document.querySelector('#app3 .stepcard').style.minHeight") == '', 'a single alg is unchanged')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_compare():
            """Your own solve next to Auto solve's, on every puzzle and method with splits: the right steps, it adds up to the timer, and a new speed changes both"""
            ctx, pg = seeded(r, site); J = pg.evaluate; num = lambda v: 0 if v == '–' else float(v.replace('−', '-'))
            def look(what, app, names, want=None):
                t = pg.locator(f'{app} .vcmp:visible'); t.wait_for(timeout=90000); time.sleep(0.5); seen = []
                for sp in range(4):
                    J("([a, v]) => { const e = document.querySelector(a + ' select[id$=Speed]'); e.selectedIndex = v; e.dispatchEvent(new Event('change', {bubbles:true})); }", [app, sp]); time.sleep(0.25)
                    rows = J("a => [...document.querySelectorAll(a + ' .vcmp tbody tr')].map(r => [...r.children].map(c => c.textContent))", app); ck = pg.locator(f'{app} .vclock').inner_text(); check([x[0] for x in rows] == [*names, 'Total'], f'{what}: {rows}'); check(re.search(r'\d\.\d\ds$', ck), f'{what}: two decimals: {ck}')
                    check(abs(num(rows[-1][2]) - float(re.findall(r'[\d.]+', ck)[-1])) < .011 and abs(sum(num(x[2]) for x in rows[:-1]) - num(rows[-1][2])) < .04, f'{what} at {sp}: {rows} {ck}'); seen.append(num(rows[-1][2]))
                check(seen == sorted(seen, reverse=True) and seen[0] > seen[-1] * 3, f'{what}: the speed changes it: {seen}'); check(all(num(x[2]) > 0 for x in rows[:1]) or what == 'sq1', f'{what}: {rows}')
                if os.environ.get('SHOTS'): pg.locator(f'{app} .vcmp').scroll_into_view_if_needed(); pg.screenshot(path=f"{os.environ['SHOTS']}/cmp-{what}.png")
                pg.locator('#vClose:visible, #mvClose:visible').click(); time.sleep(0.5)
            S3 = "R2 F2 L2 D F2 D F2 R2 D U2 R' F2 U' R F D2 B2 R' F' U B'"
            for m, code, names in (('cfop', None, ['Cross', 'F2L', 'OLL', 'PLL']), ('roux', 'r', ['FB', 'SB', 'CMLL', 'LSE']), ('zz', 'z', ['EOCross', 'F2L', 'COLL', 'EPLL'])):
                J("([m, c, s]) => { const d = CubeLab.dataOf('3'); d.prefs.method = m; const x = d.sessions[0].solves.at(-1); x[0] = 20000; x[1] = 0; x[3] = s; x[4] = [3000, 12500, 15700]; x.length = 5; if (c) { x[5] = 0; x[6] = c; } CubeLab.setData({'3': d}); CubeLab.go('3'); location.hash = '#solve'; }", [m, code, S3]); time.sleep(1); b = pg.locator('#app3 [data-sauto]')
                if not b.count(): pg.locator('#app3 #sList > *').first.click(); time.sleep(0.4)
                b.first.click(); look(m, '#app3', names)
            J("() => { const d = CubeLab.dataOf('2'); d.sessions = [{id:'s1', name:'S', solves:[[4000, 0, \"R U' F2 R U2 F' R2 U F\", 1700000000, [1500]]]}]; const x = d.sessions[0].solves[0]; d.sessions[0].solves[0] = [x[0], 0, 1700000000, x[2], x[4]]; d.ses = 's1'; CubeLab.setData({'2': d}); CubeLab.go('2'); location.hash = '#solve'; }"); time.sleep(1); b = pg.locator('#app2 [data-sauto]')
            if not b.count(): pg.locator('#app2 #sList > *').first.click(); time.sleep(0.4)
            b.first.click(); look('222', '#app2', ['First side', 'Last layer'])
            big = ['Centers', 'Edges', '3x3']; yau = ['First two centers', 'Cross edges', 'Last four centers', 'Remaining edges', '3x3']
            for ev, names in (('333oh', ['Cross', 'F2L', 'OLL', 'PLL']), ('444', big), ('444', yau), ('555', big), ('555', yau), ('pyram', ['V', 'Last 4 edges']), ('skewb', ['First layer', 'The rest']), ('minx', ['First two layers', 'Sides', 'Last layer']), ('sq1', ['Cubeshape', 'Both layers', 'Order']), ('fto', ['First center', 'First triples', 'Last triples'])):
                J("e => { CubeLab.go('m', e); location.hash = '#solve'; }", ev); time.sleep(1); pg.wait_for_function("() => { const e = document.querySelector('#mScr'); return e && e.textContent.trim().length > 8 && !e.querySelector('.loading'); }", timeout=60000)
                J("""([ev, n]) => { const d = CubeLab.dataOf('m'), scr = document.querySelector('#mScr').innerText.trim(), at = [...Array(n)].map((_, i) => (i + 1)*9000); d.events[ev] = {sessions:[{id:'s1', name:'S', solves:[[n*9000, 0, 1700000000, scr, at]]}], cur:'s1'}; CubeLab.setData({m:d}); CubeLab.go('m', ev); location.hash = '#solve'; }""", [ev, len(names)]); time.sleep(0.8); b = pg.locator('#appM [data-msolve]')
                if not b.count(): pg.locator('#appM #mList > *').first.click(); time.sleep(0.4)
                b.first.click(); look(ev + ('-yau' if names is yau else ''), '#appM', names)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_look_times():
            """One-look keeps every round's time and Lookahead's, lists them on every puzzle, and a delete (with Undo) reaches the averages"""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate; now = int(time.time()) - 500; KEY = {'2': 'cll-lab-v1', '3': 'cube-lab-333-v1'}
            get = lambda ev: (lambda o: o if ev in '23' else o[ev])(json.loads(J('k => localStorage.getItem(k)', KEY.get(ev, 'cube-lab-more-v1')))['ol'])
            KIND = {'2': 'easy', '3': 'oll', '444': 'b4ll p4ll', 'pyram': 'start l4e', 'skewb': 'start sint', 'minx': 'meo mco', 'sq1': 'scp sep', 'fto': 'fpf ftc'}; IDS = {'2': 'CLL-Sune-1', '3': 'OLL-27', '444': '444-p4ll-1', 'pyram': 'pyram-l4e-1', 'skewb': 'skewb-sint-1', 'minx': 'minx-mco-1', 'sq1': 'sq1-sep-1', 'fto': 'fto-ftc-1'}
            for ev, k in KIND.items():
                s = ev in '23'; root = '#app' + (ev if s else 'M') + ' '; box = pg.locator(root + ('#olTimes' if ev == '2' else '#o3Times' if s else '#loTimes')); look = 'hon' if s else 'look'
                J("e => { e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#learn'; }", ev); time.sleep(0.4)
                o = {'n': 7, 'c': 6, 'miss': {}, 'rounds': [[4 + i, 0 if i == 6 else 1, IDS[ev], now + i, k] for i in range(7)] + [['x'], [1, 1, '<b>', now, k]], look: [[9.5, 1.25] + ([1] if s else []) + [now], [8.5, 0.75] + ([1] if s else []) + [now + 5]]}
                if s: o['by'] = {k: {'n': 7, 'c': 6}}
                J("([pz, ev, o]) => { const d = CubeLab.dataOf(pz); d.prefs = {...d.prefs, olMode: '', o3Mode: 'oll', o3Algs: 'full'}; if (pz === 'm') d.ol = {[ev]: o}; else d.ol = o; CubeLab.setData({[pz]: d}); }", [ev if s else 'm', ev, o]); time.sleep(0.5)
                pg.goto(site.url + '#onelook'); pg.reload(); time.sleep(1.2); J("e => { e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e); location.hash = '#onelook'; }", ev); time.sleep(0.6)
                pg.locator(root + 'section:not([hidden]) details.drawer > summary').click(); time.sleep(0.2)
                if s and ev == '2': pg.locator(root + '#olMode button', has_text='Predict').click(); time.sleep(0.2)
                t = box.inner_text(); check('Average 6.5s when right (last 6)' in t and 'best 4.0s' in t and box.locator('.crow').count() == 5 and 'Wrong' in t, f'{ev}: rounds are listed: {t!r}')
                box.locator('[data-lta]').click(); check(box.locator('.crow').count() == 7, f'{ev}: Show all'); box.locator('.cdel').first.click(); time.sleep(0.6); g = get(ev); check((g['n'], g['c'], len(g['rounds'])) == (6, 6, 6), f"{ev}: a deleted round leaves the counts: {g['n']}, {g['c']}")
                pg.locator('.toast button', has_text='Undo').first.click(); time.sleep(0.6); g = get(ev); check((g['n'], g['c'], len(g['rounds'])) == (7, 6, 7), f'{ev}: Undo'); box.locator('[data-lta]').click()
                pg.locator(root + 'section:not([hidden]) .drawer .seg button', has_text='Lookahead').click(); time.sleep(0.4); t = box.inner_text(); st = pg.locator(root + ('#olStats' if ev == '2' else '#o3Stats' if s else '#loStats')).inner_text()
                check(box.locator('.crow').count() == 2 and '8.50s' in t and '0.75s' in t and 'Last 2 lookahead solves' in st and '9.00s' in st and '1.00s' in st, f'{ev}: lookahead times: {t!r} {st!r}')
                box.locator('.cdel').first.click(); time.sleep(0.6); check(len(get(ev)[look]) == 1 and 'Last 1 lookahead solve:' in pg.locator(root + ('#olStats' if ev == '2' else '#o3Stats' if s else '#loStats')).inner_text(), f'{ev}: a lookahead time can be deleted'); pg.locator('.toast button', has_text='Undo').first.click(); time.sleep(0.4)
                check(J('document.documentElement.scrollWidth <= innerWidth'), f'{ev}: fits a phone')
            # a real round is kept with its time
            J("CubeLab.go('m', 'skewb'); location.hash = '#onelook'"); time.sleep(0.4); pg.locator('#loMode button').first.click(); time.sleep(0.2); n = 0; pg.locator('#loStage [data-lox="go"]').click(); time.sleep(0.4); pg.locator('#loStage [data-lox="arm"]').click(); time.sleep(0.6); pg.locator('#loStage [data-lop]').first.click(); time.sleep(0.5)
            l = get('skewb')['rounds']; check(len(l) == n + 1 and 0.5 < l[-1][0] < 5 and l[-1][4] == 'start sint', f'a real round is kept: {l[-1]}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_merge():
            """Phone into computer with Merge, then back the other way: both end up with everything, nothing twice, and Undo works."""
            m = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_merge.js')], capture_output=True, text=True).stdout.strip().split('\n')[-1]); check(not m['bad'], f"merge rules: {m['bad']}")
            fs = FakeFirestore(); K = {'2': 'cll-lab-v1', '3': 'cube-lab-333-v1', 'm': 'cube-lab-more-v1'}; now = int(time.time()) - 9000
            sv = lambda i, p=0: [10000 + i * 10, p, now + i, f"R U{'2' if i % 2 else ''}"]
            def device(seed, **k):
                c = r.context(**k); c.route('https://firestore.googleapis.com/**', fs.handle); p = r.page(c, site.url); time.sleep(0.5); p.evaluate('d => CubeLab.restoreBackup(d)', seed); time.sleep(0.8); p.goto(site.url + '#prefs'); p.reload(); time.sleep(1.2)
                d = visible(p, '#backup'); d.locator('> summary').click(); time.sleep(0.3); return c, p, d
            get = lambda p: {z: p.evaluate('k => JSON.parse(localStorage.getItem(k))', k) for z, k in K.items()}
            nums = lambda d: (sorted(x[0] for q in d['3']['sessions'] for x in q['solves']), sorted(x[0] for q in d['m']['events']['skewb']['sessions'] for x in q['solves']), d['3']['status'].get('PLL-T'), d['3']['status'].get('OLL-27'), d['2']['status'].get('ORT-OLL-1'), sorted(d['3']['times'].get('PLL-T', [])), d['3']['cstat']['PLL-T']['n'])
            def code(p, d):
                d.locator('.bkShort').click(); d.locator('.bkCode').wait_for(state='visible'); time.sleep(0.3); return d.locator('.bkCode').inner_text()
            def merge(p, d, c, want):
                d.locator('textarea:not([readonly])').fill(c); d.locator('.bkMerge').click(); got = wait_js(p, "[...document.querySelectorAll('#bkMsg')].find(m => m.offsetParent)?.textContent || ''", lambda t: t and 'Checking' not in t, 15); time.sleep(0.8)
                t = d.locator('#bkMsg').inner_text(); check(want in t, f'merge says {t!r}, not {want!r}')
            ses = lambda i, l: {'sessions': [{'id': i, 'name': 'Session 1', 'solves': l}], 'cur': i}
            phone = {'2': {'status': {'ORT-OLL-1': 'mastered'}, 'prefs': {}}, '3': {'status': {'PLL-T': 'mastered', 'OLL-27': 'mastered'}, 'times': {'PLL-T': [1.1, 1.2]}, 'cstat': {'PLL-T': {'n': 2, 'd': 0}}, 'prefs': {'coll': True, 'theme': 'dark'}, **ses('ph', [sv(1), sv(3)])}, 'm': {'events': {'skewb': ses('ps', [sv(5)])}, 'prefs': {}}}
            comp = {'2': {'status': {}, 'prefs': {}}, '3': {'status': {'PLL-T': 'learning'}, 'times': {'PLL-T': [2.5]}, 'cstat': {'PLL-T': {'n': 1, 'd': 0}}, 'prefs': {'method': 'cfop'}, **ses('co', [sv(2)])}, 'm': {'events': {'skewb': ses('cs', [sv(6)])}, 'prefs': {}}}
            c1, p1, d1 = device(phone, viewport={'width': 390, 'height': 844}); c2, p2, d2 = device(comp); before = nums(get(p2)); own = lambda p: {z: {k: v for k, v in d['prefs'].items() if k != 'coll'} for z, d in get(p).items()}; set1, set2 = own(p1), own(p2); every = ([10010, 10020, 10030], [10050, 10060], 'mastered', 'mastered', 'mastered', [1.1, 1.2, 2.5], 3)
            check(p1.evaluate('document.documentElement.scrollWidth') <= 390, 'the backup box fits a phone')
            k = code(p1, d1); merge(p2, d2, k, 'Added 3 solves and 2 drill times'); got = get(p2); check(nums(got) == every, f'phone into computer: {nums(got)}')
            check(len(got['3']['sessions']) == 1 and got['3']['cur'] == 'co' and got['3']['prefs'].get('coll') is True and own(p2) == set2, f"one session, own settings, sets on: {got['3']['prefs']}")
            merge(p2, d2, k, 'Nothing new'); check(nums(get(p2)) == every, 'the same code again changes nothing')
            merge(p1, d1, code(p2, d2), 'Added 2 solves and 1 drill time'); check(nums(get(p1)) == every, f'computer into phone: {nums(get(p1))}'); check(own(p1) == set1, f'the phone keeps its settings: {set1} {own(p1)}')
            merge(p2, d2, code(p1, d1), 'Nothing new')
            # Undo puts the phone back and keeps a solve made since. A bad code changes nothing
            merge(p1, d1, code(p2, d2), 'Nothing new'); c3, p3, d3 = device(comp); merge(p3, d3, k, 'Added'); p3.evaluate("s => { const d = CubeLab.dataOf('3'); d.sessions[0].solves.push(s); CubeLab.setData({3: d}); }", sv(9)); time.sleep(0.6)
            d3.locator('.bkUndo').click(); time.sleep(0.9); u = nums(get(p3)); check(u == ([10020, 10090],) + before[1:], f'undo keeps what came after: {u}, before {before}')
            merge(p3, d3, 'ZZZ-ZZZ', '24 hours'); check(nums(get(p3)) == u, 'a wrong code changes nothing')
            # a backup from before Roux had its own 2-look has no C2 cases: bringing it in either way keeps the cases it's linked to
            old = {'2': {'status': {'ORT-OLL-1': 'learned'}, 'prefs': {}}, '3': {'status': {'OLL-27': 'learned', '2LK-CO-sune': 'learned'}, 'prefs': {}}}; want = ['learned'] * 4
            for how in ('restoreBackup', 'mergeBackup'):
                c = r.context(); p = r.page(c, site.url); time.sleep(0.5); p.evaluate('([h, d]) => { CubeLab[h](d); }', [how, old]); time.sleep(0.8); p.reload(); time.sleep(1)
                g = p.evaluate("(() => { const a = CubeLab.dataOf('2').status, b = CubeLab.dataOf('3').status; return [a['ORT-OLL-1'], b['OLL-27'], b['2LK-CO-sune'], b['C2-CO-Sune']]; })()"); check(g == want, f'{how} with an older backup: {g}'); c.close()
            # a reload keeps it, and Restore still replaces after a Merge
            p2.reload(); time.sleep(1.2); check(nums(get(p2)) == every, 'still merged after a reload')
            for c in (c1, c2, c3): check(not c.errors, f'page errors: {c.errors}'); c.close()

        def t_backup_file():
            ctx, pg = seeded(r, site); orig = pg.evaluate(SNAP)
            pg.goto(site.url + '#prefs'); time.sleep(0.8)
            det = visible(pg, '#backup'); det.locator('> summary').click(); time.sleep(0.3)
            with pg.expect_download() as dl:
                det.locator('.bkFile').click()
            path = dl.value.path(); check(dl.value.suggested_filename.startswith('cube-lab-backup-'), 'file name')
            c2 = r.context(); p2 = r.page(c2, site.url + '#prefs')
            d2 = visible(p2, '#backup'); d2.locator('> summary').click(); time.sleep(0.3)
            d2.locator('.bkOpen').set_input_files(path); time.sleep(1.5)
            d2.locator('#bkRestore').click(); time.sleep(1)
            check('Restored' in d2.locator('#bkMsg').text_content(), 'file restore message')
            check(snap_when_saved(p2, orig) == orig, 'file restore did not bring back the same data')
            ctx.close(); c2.close()

        def t_updates():
            local = Site()
            try:
                ctx = r.context(); pg = r.page(ctx, local.url)
                pg.wait_for_function('() => navigator.serviceWorker.controller', timeout=20000); time.sleep(4)   # the app's own first check is a few seconds after opening
                check(pg.locator('.upd').count() == 0 or not pg.locator('.upd').is_visible(), 'no banner before an update')
                local.stamp('bbb2222')
                pg.goto(local.url + '#prefs'); time.sleep(1)
                visible(pg, '.updCheck').click(); time.sleep(2)
                check(pg.locator('.upd').is_visible(), 'update banner should show after a new deploy')
                pg.locator('.upd .go').click(); pg.wait_for_load_state(); time.sleep(1.5)
                check(pg.evaluate('document.documentElement.dataset.build') == 'bbb2222', 'Update should load the new build')
                ctx.set_offline(True); pg.reload(); time.sleep(1)
                check(pg.evaluate('document.documentElement.dataset.build') == 'bbb2222', 'should open offline from the saved copy')
                check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            finally:
                local.close()

        def t_drill_scramble():
            ctx = r.context(); pg = r.page(ctx, site.url)
            def solve():
                pg.wait_for_function("() => (()=>{const e=[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length>5})()", timeout=60000)
                before = pg.evaluate("[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent).textContent.trim()")
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space'); time.sleep(1); pg.keyboard.down('Space'); pg.keyboard.up('Space'); time.sleep(1)
                shown = pg.evaluate("(()=>{const e=[...document.querySelectorAll('.rscr')].find(x=>x.offsetParent); return e ? e.querySelector('.mono').textContent : null})()")
                return before, shown
            scr = lambda: pg.evaluate("(()=>{const e=[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent); return e && !e.querySelector('.loading') ? e.textContent.trim() : ''})()")
            def n_key(label):
                pg.wait_for_function("() => (()=>{const e=[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length>5})()", timeout=60000)
                a = scr(); pg.keyboard.press('n')
                pg.wait_for_function("a => { const e=[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length>5 && e.textContent.trim() !== a; }", arg=a, timeout=60000)
            open_puzzle(pg, '2'); visible(pg, 'a[href="#timer"]').click(); time.sleep(1)
            visible(pg, '[data-tp="first"]').click(); time.sleep(1)
            n_key('2x2 first')
            b, s = solve(); check(s == b, f'2x2 First side should keep the scramble ({b!r} vs {s!r})')
            n_key('2x2 first after a solve')
            open_puzzle(pg, '3'); visible(pg, 'a[href="#timer"]').click(); time.sleep(1)
            for tp in ['cross', 'f2l']:
                visible(pg, f'[data-tp="{tp}"]').click(); time.sleep(1)
                n_key(tp)
                b, s = solve(); check(s == b, f'3x3 {tp} should keep the scramble ({b!r} vs {s!r})')
                n_key(tp + ' after a solve')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_notes_clamp():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.notes = {'PLL-H':'Short note', 'PLL-Ua':'word '.repeat(80)}; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.5); pg.set_viewport_size({'width': 1180, 'height': 820}); time.sleep(0.8)
            cls = pg.evaluate("[...document.querySelectorAll('#app3 .case .notebox')].map(n => n.className)")
            check(any('clamp' in c for c in cls) and any('clamp' not in c for c in cls), f'long notes clamp, short ones do not: {cls}')
            visible(pg, '#app3 .case .notebox.clamp').click(); time.sleep(0.3)
            check(pg.locator('#app3 .case .notebox.open').count() == 1, 'tapping a long note opens it')
            ctx.close()

        def t_progress():
            ctx, pg = seeded(r, site)
            for pz in ['3', '2']:
                open_puzzle(pg, pz); pg.goto(site.url + '#solve'); time.sleep(1); visible(pg, 'nav.tabs a[href="#stats"]').click(); time.sleep(1)
                check(pg.evaluate("[...document.querySelectorAll('#v-stats')].find(x => x.offsetParent).querySelectorAll('details.tsec[open]:not([hidden])').length") == 4, 'every section starts open')
                sums = pg.evaluate("[...[...document.querySelectorAll('#v-stats')].find(x => x.offsetParent).querySelectorAll('.tsec:not([hidden]) .tsum')].map(e => e.textContent)")
                check(all(sums), f'folded sections show a summary: {sums}')
                st = pg.evaluate("""() => { const d = [...document.querySelectorAll('#v-stats')].find(x => x.offsetParent);
                  return Object.fromEntries(['#sTrendChart', '#sBreak', '#sDrill', '#sLearn'].map(s => { const e = d.querySelector(s); return [s, !e.hidden && !!e.querySelector('svg')]; })); }""")
                check(all(st.values()), f'{pz}x{pz} progress charts missing: {st}')
            lrn = pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1')).lrn")
            check(lrn and all(v[2] == 1 for v in lrn.values()), 'cases known before tracking get estimated dates')
            # a live status change gets today's date: open a new case's Details and tap its status to Learned
            open_puzzle(pg, '3'); pg.goto(site.url + '#learn'); time.sleep(1.2)
            cid = pg.evaluate("""() => { const st = JSON.parse(localStorage.getItem('cube-lab-333-v1')).status || {};
              const c = [...document.querySelectorAll('#app3 .case')].find(x => x.offsetParent && x.querySelector('a.morelink') && !st[x.querySelector('[data-id]')?.dataset.id || x.dataset.id]);
              const id = c && (c.dataset.id || c.querySelector('[data-id]').dataset.id); if (c) c.querySelector('a.morelink').click(); return id; }""")
            check(cid, 'could not find a new case to mark'); time.sleep(1)
            for _ in range(4):
                b = visible(pg, '[data-act="status"]')
                if b.text_content().strip().lower() == 'learned': break
                b.click(); time.sleep(0.3)
            time.sleep(2.5)
            rec = pg.evaluate("id => JSON.parse(localStorage.getItem('cube-lab-333-v1')).lrn[id]", cid)
            check(rec and abs(rec[0] / 1000 - time.time()) < 120 and len(rec) == 2, f'new Learned case should be dated now: {rec}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_pull_refresh():
            ctx = r.context(has_touch=True, is_mobile=True); pg = r.page(ctx, site.url)
            pg.wait_for_function('() => navigator.serviceWorker.controller', timeout=20000); time.sleep(1)
            cdp = ctx.new_cdp_session(pg)
            def pull(x, y1, y2):
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y1}]})
                for i in range(1, 13):
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y1 + (y2 - y1) * i / 12}]}); time.sleep(0.02)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            pg.evaluate('window.__mark = 1'); pull(200, 200, 450); time.sleep(3)
            check(pg.evaluate('!window.__mark'), 'pulling down from the top should reload')
            pg.goto(site.url + '#solve'); time.sleep(1.5); cdp = ctx.new_cdp_session(pg); pg.evaluate('window.__mark = 1')
            box = visible(pg, '.timer').bounding_box()
            pull(box['x'] + box['width'] / 2, box['y'] + 20, box['y'] + 300); time.sleep(2)
            check(pg.evaluate('window.__mark === 1'), 'pulling on the timer should not reload')
            ctx.close()


        def t_polish():
            ctx, pg = seeded(r, site)
            open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1)
            # the solve list starts short and expands
            n0 = pg.evaluate("[...document.querySelectorAll('#sList')].find(x => x.offsetParent).querySelectorAll('[data-sopen]').length")
            check(n0 == 12, f'solve list should show the latest 12, showed {n0}')
            visible(pg, '#sList [data-sall="1"]').click(); time.sleep(0.4)
            n1 = pg.evaluate("[...document.querySelectorAll('#sList')].find(x => x.offsetParent).querySelectorAll('[data-sopen]').length")
            check(n1 > 12, f'Show all should list more solves, listed {n1}')
            # stats card draws (3x3 has five groups) without errors
            visible(pg, '#sShare').click(); time.sleep(1.5)
            src = pg.evaluate("([...document.querySelectorAll('#shareImg')].find(x => x.offsetParent) || {}).src || ''")
            check(src.startswith('data:image/png'), 'stats card should render')
            # celebration appears and cleans up after itself
            pg.evaluate('celebrate(null, true)'); time.sleep(0.2)
            check(pg.locator('#celebrate').count() == 1, 'celebration canvas should appear')
            time.sleep(1.8)
            check(pg.locator('#celebrate').count() == 0, 'celebration canvas should be removed')
            # with Animations off, charts are fully drawn (not left invisible by the draw-in effect)
            pg.evaluate("document.body.classList.add('noanim')")
            pg.goto(site.url + '#stats'); time.sleep(0.8)
            off = pg.evaluate("(() => { const p = [...document.querySelectorAll('#sDrillChart path.draw')].find(x => x.getBoundingClientRect().width); return p ? getComputedStyle(p).strokeDasharray : 'none-found'; })()")
            check(off in ('none', ''), f'with Animations off the chart line should not use the draw-in dash: {off}')
            pg.evaluate('celebrate(null, true)'); time.sleep(0.1)
            check(pg.locator('#celebrate').count() == 0, 'no celebration when Animations are off')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()


        def t_split_taps():
            # a quick double tap through a skip counts both taps; a two-hand slap (under 0.1s) on the last split doesn't also stop the timer
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, '3')
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.entry = 'split'; localStorage.setItem(k, JSON.stringify(d)); }", ST3)
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.2)
            def press(): pg.keyboard.down('KeyA'); pg.keyboard.up('KeyA')
            def start(): pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space')
            running = lambda: pg.evaluate("[...document.querySelectorAll('#sHint')].find(e => e.offsetParent).textContent").startswith('Tap')
            start()
            for g in [1.0, 2.0, 0.15, 1.5]: time.sleep(g); press()
            time.sleep(0.4); check(not running(), 'a 0.15s double tap counts both taps, so the last tap stops the timer')
            time.sleep(0.8); start()
            for g in [1.0, 2.0, 1.5, 0.03]: time.sleep(g); press()
            time.sleep(0.4); check(running(), 'a two-hand slap on the OLL tap is one tap: the timer keeps going for PLL')
            press(); time.sleep(0.4); check(not running(), 'the next tap stops it')
            # an accidental double tap right after the cross is ignored (F2L can't be skipped), and the step strip shows each split
            time.sleep(0.8); start()
            time.sleep(1.0); press(); time.sleep(0.18); press(); time.sleep(1.2); press(); time.sleep(0.3)
            strip = pg.evaluate("[...document.querySelectorAll('#sSteps')].find(e => e.offsetParent).innerText.split(/\\s+/)")
            check(strip[:4] == ['Cross', strip[1], 'F2L', strip[3]] and float(strip[3]) > 1.0, f'double tap after the cross is one tap, F2L keeps its time: {strip}')
            press(); time.sleep(0.2); press(); time.sleep(0.5)
            check(not running() and pg.evaluate("[...document.querySelectorAll('#sSteps')].every(e => e.hidden)"), 'strip hides when the timer stops')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_hide_time():
            # Hide the time while solving: Solving shows while running, the time comes back on stop, and the setting is shared by every puzzle
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, '3'); pg.goto(site.url + '#prefs'); time.sleep(1)
            visible(pg, '#app3 #gHideT').check(); time.sleep(0.3)
            for pz, tid in [('3', '#sTime'), ('2', '#sTime'), ('m', '#mTime')]:
                open_puzzle(pg, pz)
                if pz != 'm': pg.goto(site.url + '#solve')
                time.sleep(2.5)
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space'); time.sleep(0.8)
                shown = pg.evaluate(f"[...document.querySelectorAll('{tid}')].find(e => e.offsetParent).textContent")
                check(shown == 'Solving', f'{pz}: running time is hidden ({shown})')
                pg.keyboard.down('KeyA'); pg.keyboard.up('KeyA'); time.sleep(0.6)
                shown = pg.evaluate(f"[...document.querySelectorAll('{tid}')].find(e => e.offsetParent).textContent")
                check(re.match(r'^\d+\.\d\d$', shown), f'{pz}: the time shows once stopped ({shown})')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_skip_fold():
            # an OLL skip double-tapped at the end puts PLL's time in the OLL split; marking OLL skip moves it to PLL
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, '3')
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.entry = 'split'; localStorage.setItem(k, JSON.stringify(d)); }", ST3)
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.2)
            def press(): pg.keyboard.down('Space'); pg.keyboard.up('Space')
            def split_solve(gaps):
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space')
                for g in gaps: time.sleep(g); press()
                time.sleep(1.2)
            split_solve([1.0, 2.0, 1.5, 1.5])
            split_solve([1.0, 2.0, 2.5, 0.15])
            visible(pg, '#sLast [data-sski][data-sk="4"]').click(); time.sleep(0.5)
            last = pg.evaluate("[...[...document.querySelectorAll('#sLast')].find(x => x.offsetParent).querySelectorAll('.splits b')].map(b => b.textContent)")
            check(last[2] == '–' and float(last[3]) > 2.4, f'OLL shows as skipped and PLL gets its time: {last}')
            avg = pg.evaluate("[...[...document.querySelectorAll('#sSplitBars')].find(x => x.offsetParent).querySelectorAll('.splits b')].map(b => b.textContent)")
            check(float(avg[3]) > 1.8, f'PLL average uses the moved time, not the 0.15 double tap: {avg}')
            # unmarking puts the splits back as tapped
            visible(pg, '#sLast [data-sski][data-sk="4"]').click(); time.sleep(0.5)
            last = pg.evaluate("[...[...document.querySelectorAll('#sLast')].find(x => x.offsetParent).querySelectorAll('.splits b')].map(b => b.textContent)")
            check(float(last[2]) > 2.4 and float(last[3]) < 0.5, f'unmarking restores the tapped splits: {last}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_skips():
            ctx = r.context(); pg = r.page(ctx, site.url)
            for pz, k in [('3', ST3), ('2', ST2)]:
                open_puzzle(pg, pz)
                pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.entry = 'split'; localStorage.setItem(k, JSON.stringify(d)); }", k)
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.2)
            def press(): pg.keyboard.down('Space'); pg.keyboard.up('Space')
            def split_solve(gaps):
                pg.wait_for_function("() => { const e = [...document.querySelectorAll('#sScr')].find(x => x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length > 8; }", timeout=30000)
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space')
                for g in gaps: time.sleep(g); press()
                time.sleep(1.2)
            chips = lambda: pg.evaluate("[...document.querySelectorAll('#sLast .skipseg button')].filter(b => b.offsetParent).map(b => b.textContent + (b.classList.contains('sug') ? '*' : ''))")
            split_solve([1.0, 2.0, 1.5, 1.5])
            split_solve([1.0, 2.0, 1.4, 0.35])
            check(chips() == ['OLL skip', 'PLL skip*', 'LL skip'], f'quick PLL should highlight PLL skip: {chips()}')
            visible(pg, '#sLast [data-sski][data-sk="8"]').click(); time.sleep(0.5)
            cells = pg.evaluate("[...[...document.querySelectorAll('#sSplitBars')].find(x => x.offsetParent).querySelectorAll('.splits b')].map(b => b.textContent)")
            check(float(cells[3]) > 1.3, f'skipped PLL should be left out of the PLL average (with it, the average would be near 0.9): {cells}')
            check(pg.evaluate("[...document.querySelectorAll('#sList .sktag')].some(x => x.offsetParent && x.textContent === 'PLL skip')"), 'session list should mark the skip')
            check(pg.evaluate("document.querySelectorAll('#sChart circle[stroke=\"var(--mast)\"]').length") == 1, 'chart should ring the skipped solve')
            stats = pg.evaluate("[...document.querySelectorAll('#sStats .v')].filter(x => x.offsetParent).map(x => x.textContent)")
            check(any(v not in ('', '–', '-') for v in stats), 'normal stats still count the solve')
            split_solve([1.0, 2.0, 0.3, 0.3])
            check(chips() == ['OLL skip', 'PLL skip', 'LL skip*'], f'quick OLL and PLL should highlight LL skip: {chips()}')
            orig = pg.evaluate(SNAP)
            # backup keeps skips
            code = pg.evaluate('CubeLab.backupCode()')
            c2 = r.context(); p2 = r.page(c2, site.url)
            p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.6)
            got2 = snap_when_saved(p2, orig)
            if got2 != orig:
                a, b2 = json.loads(orig), json.loads(got2)
                for pi in range(2):
                    for fi in range(len(a[pi])):
                        if a[pi][fi] != b2[pi][fi]: print('   diff puzzle', pi, 'field', fi, json.dumps(a[pi][fi])[:300], '||', json.dumps(b2[pi][fi])[:300])
            check(got2 == orig, 'backup should keep skips exactly')
            # csTimer: export writes the comment, import reads it back
            cst = pg.evaluate('CubeLab.cstFile()')
            check('"PLL skip"' in cst, 'csTimer export should put the skip in the comment')
            # importing skips solves already here, so clear the 3x3 sessions first and let the file bring them back
            p2.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.sessions = []; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            p2.reload(); time.sleep(1.2)
            p2.goto(site.url + '#solve'); open_puzzle(p2, '3'); time.sleep(0.8)
            p2.evaluate("t => { const e = [...document.querySelectorAll('#ctPaste')].find(x => x.closest('#app3')); e.value = t; }", cst)
            p2.evaluate("[...document.querySelectorAll('#ctPasteGo')].find(x => x.closest('#app3')).click()"); time.sleep(0.5)
            p2.evaluate("[...document.querySelectorAll('#ctImport')].find(x => x.closest('#app3')).click()"); time.sleep(0.8)
            want = pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1')).sessions.flatMap(s => s.solves).filter(x => x[5] === 8).length")
            got = p2.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1')).sessions.flatMap(s => s.solves).filter(x => x[5] === 8).length")
            check(got == want and got >= 1, f'csTimer import should bring the PLL skip back (found {got} of {want})')
            # 2x2: LL skip
            open_puzzle(pg, '2'); pg.goto(site.url + '#solve'); time.sleep(1)
            split_solve([1.5, 0.3])
            check(chips() == ['LL skip*'], f'2x2 quick last layer should highlight LL skip: {chips()}')
            check(not ctx.errors and not c2.errors, f'page errors: {ctx.errors + c2.errors}'); ctx.close(); c2.close()


        def t_roux():
            # every CMLL alg keeps both blocks and solves its corners (checked with the page's own 3x3 engine)
            src = open(os.path.join(ROOT, 'index.html')).read()
            m = re.search(r'const CM_DATA = (\[.*?\]);\n', src); check(m, 'CMLL data not found')
            rows = json.loads(m.group(1)); check(len(rows) == 42, f'expected 42 CMLL cases, found {len(rows)}')
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            bad = pg.evaluate("""rows => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), AUF = ['', 'U', 'U2', "U'"];
              const xyz = Cube.ST.map(s => s.p.map((v, i) => Math.round((v - s.n[i]) / 2))), keep = xyz.map((p, i) => i).filter(i => xyz[i][0] !== 0 && xyz[i][1] !== 1);
              const corners = xyz.map((p, i) => i).filter(i => xyz[i][1] === 1 && xyz[i][0] !== 0 && xyz[i][2] !== 0);
              const done = s => keep.every(i => s[i] === S0[i]) && AUF.some(a => { const t = Cube.apply(s, a); return corners.every(i => t[i] === S0[i]); });
              const out = []; for (const [set, n, alg, src, alts, st] of rows) for (const a of [alg, ...alts.map(x => x[0])]) {
                if (!AUF.some(p => done(Cube.apply(Cube.apply(st.split(''), p), a)))) out.push(set + ' ' + n + ': ' + a);
                const t = a.split(' '); if (t.some((x, i) => i && x[0] === t[i - 1][0])) out.push('doubled turn: ' + a); }
              return out; }""", rows)
            check(not bad, f"CMLL algs that don't solve their case: {bad}")
            # every LSE alg reaches its step's goal: EO (4a), UL and UR (4b), solved (4c)
            m = re.search(r'const LSE_DATA = (\[.*?\]);\n', src); check(m, 'LSE data not found')
            lse = json.loads(m.group(1)); check(len(lse) > 90, f'expected about 106 LSE cases, found {len(lse)}')
            bad = pg.evaluate("""rows => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved();
              const SL = {UF:[7,19], UB:[1,46], UL:[3,37], UR:[5,10], DF:[28,25], DB:[34,52]}, ud = c => c === 'U' || c === 'D';
              const xyz = Cube.ST.map(s => s.p.map((v, i) => Math.round((v - s.n[i]) / 2))), keep = xyz.map((p, i) => i).filter(i => xyz[i][0] !== 0 && xyz[i][1] !== 1);
              const corners = xyz.map((p, i) => i).filter(i => xyz[i][1] === 1 && xyz[i][0] !== 0 && xyz[i][2] !== 0);
              const eo = s => ud(s[4]) && Object.values(SL).every(([a]) => ud(s[a])) && keep.every(i => s[i] === S0[i]);
              const lr = s => eo(s) && corners.every(i => s[i] === S0[i]) && SL.UL.every(i => s[i] === S0[i]) && SL.UR.every(i => s[i] === S0[i]);
              const done = s => s.every((c, i) => c === S0[i]);
              const out = []; for (const [k, n, alg, st] of rows) { const t = Cube.apply(st.split(''), alg), ok = k === '4c' ? done(t) : k === '4b' ? lr(t) : eo(t); if (!ok) out.push(k + ' ' + n + ': ' + alg); }
              return out; }""", lse)
            check(not bad, f"LSE algs that miss their goal: {bad}")
            # the Method switch: Learn shows CMLL, solves get the Roux label and Roux splits
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '[data-gm="roux"]').click(); time.sleep(0.6)
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            groups = pg.evaluate("[...document.querySelectorAll('#groups [data-g]')].filter(b => b.offsetParent).map(b => b.dataset.g)")
            check(groups == ['CMLL', 'LSE', '2-look CMLL'], f'Roux Learn should show CMLL, LSE and its own 2-look: {groups}')
            wide = pg.viewport_size; pg.set_viewport_size({'width': 1280, 'height': 900}); time.sleep(0.4)
            sizes = pg.evaluate("[...document.querySelectorAll('#app3 .gsum .lw')].filter(x => x.offsetParent).map(x => [getComputedStyle(x).fontSize, getComputedStyle(x.parentElement).fontSize])")
            check(sizes and all(a == b for a, b in sizes), f"'learned' is the size of its count, in big sets too: {sizes}"); pg.set_viewport_size(wide); time.sleep(0.3)
            # 2-look CMLL: 9 cases, and marking one marks its twins (Sune: OLL 27 and 2-look OLL; Headlights: CMLL O 1)
            visible(pg, '#groups [data-g="2-look CMLL"]').click(); time.sleep(0.8)
            check(pg.locator('#app3 #learnSets .case').count() == 9, '2-look CMLL shows its 9 cases')
            check('2-look CMLL' not in visible(pg, '#v-learn').inner_text(), 'on screen the Roux set is just called 2-look')
            # every Drill setup plus its alg keeps both blocks and turns the corners up (or solves them)
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.tKind = 'alg'; d.prefs.tG = ['2-look CMLL']; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(1.5); seen = set()
            for _ in range(20):
                pg.wait_for_function("() => (document.querySelector('#app3 #tHold code')||{}).textContent", timeout=20000)
                setup = pg.evaluate("document.querySelector('#app3 #tScr').textContent.trim()"); alg = pg.evaluate("document.querySelector('#app3 #tHold code').textContent.trim()")
                done = pg.evaluate("""([a, b]) => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), s = Cube.apply(Cube.apply(S0, a), b), xyz = Cube.ST.map(t => t.p.map((v, i) => Math.round((v - t.n[i]) / 2)));
                    return xyz.every((p, i) => p[0] === 0 || p[1] === 1 || s[i] === S0[i]) && [0,2,6,8].every(i => s[i] === 'U'); }""", [setup, alg])
                check(done, f'2-look CMLL drill: {setup!r} then {alg!r} should keep both blocks and turn the corners up')
                seen.add(alg); pg.keyboard.press('n'); time.sleep(0.3)
            check(len(seen) >= 5, f'the 2-look drill should move through its cases: {len(seen)}')
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); delete d.prefs.tKind; delete d.prefs.tG; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }"); pg.reload(); time.sleep(1.2)
            pg.goto(site.url + '#timer'); time.sleep(3)
            kinds = pg.evaluate("[...document.querySelectorAll('#tPrac [data-tp]')].filter(x => x.closest('#app3')).map(x => x.dataset.tp)")
            check(kinds == ['algs', 'fb', 'sb', 'f2b'], f'Roux Drill should offer Algs, FB, SB and F2B (not Cross and F2L): {kinds}')
            # EOLR drill: its scramble leaves both blocks and the top corners solved
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gEOLR').check(); time.sleep(0.4)
            pg.goto(site.url + '#timer'); time.sleep(0.6); visible(pg, '[data-tp="eolr"]').click()
            scr = ''
            for _ in range(40):
                time.sleep(0.25); scr = pg.evaluate("(() => { const e = [...document.querySelectorAll('#tScr')].find(x => x.closest('#app3')); return e.querySelector('.loading') ? '' : e.textContent; })()")
                if scr: break
            check(scr, 'EOLR drill should build a scramble')
            ok = pg.evaluate("""scr => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), s = Cube.apply(S0, scr);
              const xyz = Cube.ST.map(t => t.p.map((v, i) => Math.round((v - t.n[i]) / 2))), keep = xyz.map((p, i) => i).filter(i => xyz[i][0] !== 0 && xyz[i][1] !== 1);
              const corners = xyz.map((p, i) => i).filter(i => xyz[i][1] === 1 && xyz[i][0] !== 0 && xyz[i][2] !== 0);
              return keep.every(i => s[i] === S0[i]) && ['', 'U', 'U2', "U'"].some(a => { const t = Cube.apply(s, a); return corners.every(i => t[i] === S0[i]); }); }""", scr)
            check(ok, f'EOLR scramble should leave the blocks and corners solved: {scr}')
            # block drills (first, second, both) build a scramble, and a timed solve shows the shortest block
            for kind in ['fb', 'sb', 'f2b']:
                visible(pg, f'[data-tp="{kind}"]').click(); scr = ''
                for _ in range(60):
                    time.sleep(0.25); scr = pg.evaluate("(() => { const e = [...document.querySelectorAll('#tScr')].find(x => x.closest('#app3')); return e.querySelector('.loading') ? '' : e.textContent; })()")
                    if scr: break
                check(scr, f'{kind} drill should build a scramble')
                pg.keyboard.down('Space'); time.sleep(0.6); pg.keyboard.up('Space'); time.sleep(0.5); pg.keyboard.press('KeyA'); time.sleep(0.8)
                res = pg.evaluate("(() => { const e = [...document.querySelectorAll('#tResult')].find(x => x.closest('#app3')); return e.hidden ? '' : e.textContent; })()")
                check('Shortest' in res, f'{kind} drill should show the shortest block: {res[:200]!r}')
            # both blocks: the two parts shown solve the first block, then both, from the scramble it saved. In white and in any color
            F2B = '''() => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), box = [...document.querySelectorAll('#tResult')].find(x => x.closest('#app3')), a = [...box.querySelectorAll('.alg')].map(x => x.textContent.replace('Already built', '')), xyz = Cube.ST.map(t => t.p.map((v, i) => Math.round((v - t.n[i]) / 2)));
              const p = JSON.parse(localStorage.getItem('cube-lab-333-v1')).prac, r = (p.f2bcn || p.f2b).slice(-1)[0], side = x => xyz.map((q, i) => i).filter(i => xyz[i][0] === x && xyz[i][1] !== 1), st = [r[2], r[5]].filter(Boolean).reduce((s, m) => Cube.apply(s, m), S0);
              const one = (s, x) => { const f = {}; return side(x).every(i => { const k = S0[i], v = s[i]; if (f[k] === undefined) f[k] = v; return f[k] === v; }) && new Set(Object.values(f)).size === Object.keys(f).length; }, s1 = a[0] ? Cube.apply(st, a[0]) : st, s2 = a[1] ? Cube.apply(s1, a[1]) : s1;
              return {n: a.length, joined: a.filter(Boolean).join(' ') === r[3], first: one(s1, -1), both: one(s2, -1) && one(s2, 1), text: box.textContent}; }'''
            got = pg.evaluate(F2B); check(got['n'] == 2 and got['joined'] and got['first'] and got['both'] and 'Both blocks' in got['text'], f'both blocks: {got}')
            visible(pg, '#tResult [data-pv3]').click(); time.sleep(1.2); check(all(x in visible(pg, '#sheet').inner_text() for x in ('First block', 'Second block')), 'both steps in 3D'); pg.keyboard.press('Escape'); time.sleep(0.4)
            visible(pg, '[data-tp="algs"]').click(); time.sleep(0.3)
            # drill times (with their scrambles) survive a reload
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3')
            kept = pg.evaluate("k => { const p = JSON.parse(localStorage.getItem(k)).prac; return (p.fb||[]).length + (p.sb||[]).length + (p.f2b||[]).length; }", ST3)
            check(kept >= 3, f'drill times should survive a reload (kept {kept})')
            # One-look in Roux: Pair → CMLL
            pg.goto(site.url + '#onelook'); time.sleep(0.6)
            check('CMLL' in pg.evaluate("[...document.querySelectorAll('#o3Summary')].find(x => x.closest('#app3')).textContent"), 'Roux One-look should be Pair → CMLL')
            visible(pg, '#o3Go').click(); time.sleep(3)
            check(pg.evaluate("!![...document.querySelectorAll('#o3Arm')].find(x => x.offsetParent)"), 'a Roux One-look round should start')
            set_entry(pg, site.url, 'split')
            def press(): pg.keyboard.down('Space'); pg.keyboard.up('Space')
            def split_solve(gaps):
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space')
                for g in gaps: time.sleep(g); press()
                time.sleep(1.2)
            split_solve([0.6, 0.6, 0.6, 0.6])
            names = pg.evaluate("[...document.querySelectorAll('#sLast .splits i')].filter(x => x.offsetParent).map(x => x.textContent)")
            check(names == ['FB', 'SB', 'CMLL', 'LSE'], f'Roux splits should be FB, SB, CMLL, LSE: {names}')
            # Roux auto solve: blocks, CMLL and LSE steps that end solved
            visible(pg, '#sLast [data-sauto]').click(); grp = ''
            for _ in range(40):
                time.sleep(0.25); grp = pg.evaluate("(() => { const e = [...document.querySelectorAll('#vGroup')].find(x => x.offsetParent); return e ? e.textContent : ''; })()")
                if grp: break
            check('Roux' in grp, f'auto solve in Roux mode should use Roux steps: {grp!r}')
            labels = pg.evaluate("[...document.querySelectorAll('#sheet *')].filter(x => x.offsetParent && x.children.length === 0).map(x => x.textContent).join('|')")
            check('First block' in labels and 'Second block' in labels and 'CMLL' in labels, 'Roux auto solve should list its steps')
            pg.keyboard.press('Escape'); time.sleep(0.4)
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '[data-gm="cfop"]').click(); time.sleep(0.4)
            pg.goto(site.url + '#solve'); time.sleep(1)
            split_solve([0.6, 0.6, 0.6, 0.6])
            solves = pg.evaluate("k => JSON.parse(localStorage.getItem(k)).sessions[0].solves", ST3)
            check(len(solves) == 2 and solves[0][6] == 'r' and len(solves[1]) == 5, f'first solve should be labeled Roux, the second not: {solves}')
            tags = pg.evaluate("[...document.querySelectorAll('#sList .mtag')].filter(x => x.offsetParent).map(x => x.textContent)")
            check(tags == ['CFOP', 'Roux'], f'a mixed session should tag each solve: {tags}')
            visible(pg, '[data-smf="roux"]').click(); time.sleep(0.5)
            rows_shown = pg.evaluate("[...document.querySelectorAll('#sList [data-sopen]')].filter(x => x.offsetParent).length")
            check(rows_shown == 1, f'the Roux filter should show only the Roux solve ({rows_shown} shown)')
            orig = pg.evaluate(SNAP)
            code = pg.evaluate('CubeLab.backupCode()')
            c2 = r.context(); p2 = r.page(c2, site.url)
            p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.6)
            got2 = snap_when_saved(p2, orig)
            if got2 != orig:
                a, b2 = json.loads(orig), json.loads(got2)
                for pi in range(len(a)):
                    for fi in range(len(a[pi])):
                        if a[pi][fi] != b2[pi][fi]: print('   diff', pi, fi, json.dumps(a[pi][fi])[:400], '||', json.dumps(b2[pi][fi])[:400])
            check(got2 == orig, 'backup should keep the method labels exactly')
            cst = pg.evaluate('CubeLab.cstFile()')
            check('"Roux"' in cst, 'csTimer export should name Roux in the comment')
            # importing skips solves already here, so clear the 3x3 sessions first and let the file bring them back
            p2.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.sessions = []; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            p2.reload(); time.sleep(1.2)
            p2.goto(site.url + '#solve'); open_puzzle(p2, '3'); time.sleep(0.8)
            p2.evaluate("t => { const e = [...document.querySelectorAll('#ctPaste')].find(x => x.closest('#app3')); e.value = t; }", cst)
            p2.evaluate("[...document.querySelectorAll('#ctPasteGo')].find(x => x.closest('#app3')).click()"); time.sleep(0.5)
            p2.evaluate("[...document.querySelectorAll('#ctImport')].find(x => x.closest('#app3')).click()"); time.sleep(0.8)
            q = "JSON.parse(localStorage.getItem('cube-lab-333-v1')).sessions.flatMap(s => s.solves).filter(x => x[6] === 'r' && Array.isArray(x[4]) && x[4].length === 3).length"
            want, got = pg.evaluate(q), p2.evaluate(q)
            check(got == want and got >= 1, f'csTimer import should bring back Roux solves with their splits (found {got} of {want})')
            check(not ctx.errors and not c2.errors, f'page errors: {ctx.errors + c2.errors}'); ctx.close(); c2.close()

        def t_zz():
            # every ZZ F2L alg puts the pair in, keeps the cross, the edge orientation and each slot the pair wasn't in
            src = open(os.path.join(ROOT, 'index.html')).read()
            m = re.search(r'const ZF_DATA = (\[.*?\]);\n', src); check(m, 'ZZ F2L data not found')
            rows = json.loads(m.group(1)); check(len(rows) == 83, f'expected 83 ZZ F2L cases, found {len(rows)}')
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            JS = """const Cube = new Function(CubeLab.src('moves') + '; ' + CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), AUF = ['', 'U', 'U2', "U'"], H = 'URFDLB';
              const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]], EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
              const at = (s, L, id) => L.findIndex(f => f.map(i => s[i]).sort().join('') === id), ok = (s, l) => l.every(i => s[i] === S0[i]);
              const ud = c => 'UD'.includes(c), eo = s => EF.every(([p, q]) => ud(s[p]) || ('FB'.includes(s[p]) && !ud(s[q])));
              const norm = s => { const t = Cube.reorient(s).s, m = {}; [...H].forEach((f, i) => m[t[i*9+4]] = f); return t.map(c => m[c]); };
              const done = (s, open) => ok(s, [28,30,32,34,25,16,43,52]) && [0,1,2,3].every(k => open.includes(k) || ok(s, [...CF[4+k], ...EF[8+k]])) && eo(s);
              const openOf = s => [at(s, CF, 'DFR') - 4, at(s, EF, 'FR') - 8].filter(k => k > 0);
              const finishes = (s, a) => AUF.some(p => done(norm(Cube.apply(Cube.apply(s, p), a)), openOf(s)));"""
            bad = pg.evaluate('rows => {' + JS + """ const out = [], seen = new Set();
              rows.forEach(([k, ...algs], i) => { const s = Cube.apply(S0, Cube.invert(algs[0])), open = openOf(s);
                const c = at(s, CF, 'DFR'), e = at(s, EF, 'FR'), want = c < 4 ? (e < 4 ? 0 : e === 8 ? 1 : 4) : c === 4 ? (e < 4 ? 2 : e === 8 ? 3 : 4) : e < 4 || e === 8 ? 5 : 6;
                if (!eo(s) || done(s, open)) out.push(`${i+1}: bad start`); if (k !== want) out.push(`${i+1}: wrong set`);
                const key = AUF.map(a => { const t = Cube.apply(s, a); return [at(t, CF, 'DFR'), CF[at(t, CF, 'DFR')].findIndex(x => t[x] === 'D'), at(t, EF, 'FR')].join(); }).sort()[0]; if (seen.has(key)) out.push(`${i+1}: repeated`); seen.add(key);
                for (const a of algs) if (!finishes(s, a)) out.push(`${i+1}: ${a}`); });
              return out; }""", rows)
            check(not bad, f"ZZ F2L cases that don't check out: {bad}")
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '[data-gm="zz"]').click(); time.sleep(0.6)
            check(pg.evaluate("[...document.querySelectorAll('#app3 #gXSets .srow')].filter(x => x.offsetParent).length") == 6, 'ZZ Extra sets should offer ZBLL, WV, SV, ZZ-C, ZZ-D and ZZ-CT')
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            groups = pg.evaluate("[...document.querySelectorAll('#groups [data-g]')].filter(b => b.offsetParent).map(b => b.querySelector('strong').textContent + ' ' + b.querySelector('span').textContent)")
            check([g.split('/')[1] for g in groups] == ['83 learned', '40 learned', '4 learned'] and groups[2].startswith('EPLL'), f'ZZ Learn should show ZZ F2L, COLL and EPLL: {groups}')
            # scrambles land on the case, with the edges oriented, whichever slot the pair is stuck in
            read = "(() => { const e = [...document.querySelectorAll('#tScr')].find(x => x.closest('#app3')); return e.querySelector('.loading') ? '' : e.textContent; })()"
            for i in [1, 14, 20, 30, 45, 60, 83]:
                pg.goto(site.url + f'#case-ZZF-{i}'); time.sleep(0.4); visible(pg, '[data-act="drillit"]').click(); time.sleep(0.4); scr = ''
                for _ in range(60):
                    if scr := pg.evaluate(read): break
                    time.sleep(0.25)
                check(scr, f'ZZ F2L {i} should build a scramble')
                res = pg.evaluate('([scr, algs]) => {' + JS + " const s = Cube.apply(S0, scr); return eo(s) && !done(s, openOf(s)) && algs.every(a => finishes(s, a)); }", [scr, rows[i-1][1:]])
                check(res, f'ZZ F2L {i} scramble should leave that case: {scr}')
            # a U perm learned in ZZ is the same case as in PLL
            pg.goto(site.url + '#case-PLL-Ua'); time.sleep(0.5); check('1 in 3' in visible(pg, '.cfreq').text_content(), 'EPLL odds should count edges only')
            visible(pg, '[data-act="status"]').click(); time.sleep(0.6)
            # One-look: a round starts, and its answer is a COLL case or a skip
            pg.goto(site.url + '#onelook'); time.sleep(0.6)
            check('COLL' in pg.evaluate("[...document.querySelectorAll('#o3Summary')].find(x => x.closest('#app3')).textContent"), 'ZZ One-look should be Pair → COLL')
            visible(pg, '#o3Go').click(); time.sleep(3); check(pg.evaluate("!![...document.querySelectorAll('#o3Arm')].find(x => x.offsetParent)"), 'a ZZ One-look round should start')
            # splits, label and filter
            set_entry(pg, site.url, 'split')
            def press(): pg.keyboard.down('Space'); pg.keyboard.up('Space')
            def split_solve():
                pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space')
                for _ in range(4): time.sleep(0.6); press()
                time.sleep(1.2)
            split_solve()
            names = pg.evaluate("[...document.querySelectorAll('#sLast .splits i')].filter(x => x.offsetParent).map(x => x.textContent)")
            check(names == ['EOCross', 'F2L', 'COLL', 'EPLL'], f'ZZ splits: {names}')
            visible(pg, '#sLast [data-sauto]').click(); time.sleep(4)
            check(pg.evaluate("[...document.querySelectorAll('#vGroup')].some(x => x.offsetParent && x.textContent.includes('ZZ'))"), 'auto solve in ZZ mode should be a ZZ solve')
            labels = pg.evaluate("[...document.querySelectorAll('#sheet')].find(x => x.offsetParent !== null || x.getClientRects().length).innerText")
            check('EOCross' in labels and 'Pair 2' in labels and ('COLL' in labels or 'perm' in labels), 'ZZ auto solve should list its steps')
            pg.keyboard.press('Escape'); time.sleep(0.4)
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '[data-gm="cfop"]').click(); time.sleep(0.4); pg.goto(site.url + '#solve'); time.sleep(1)
            split_solve()
            check(pg.evaluate("[...document.querySelectorAll('#sList .mtag')].filter(x => x.offsetParent).map(x => x.textContent)") == ['CFOP', 'ZZ'], 'a mixed session should tag each solve')
            check(pg.evaluate("[...new Set([...document.querySelectorAll('#app3 [data-smf]')].filter(x => x.offsetParent).map(x => x.dataset.smf))]") == ['all', 'cfop', 'zz'], 'the filter should list only the methods in use')
            pg.goto(site.url + '#learn'); time.sleep(0.6)
            check(pg.evaluate("k => JSON.parse(localStorage.getItem(k)).status['PLL-Ua']", ST3) == 'learning', 'EPLL progress should be the PLL progress')
            check(pg.evaluate("![...document.querySelectorAll('#app3 #groups [data-g]')].some(b => b.dataset.g === 'ZZ F2L' || b.textContent.includes('EPLL'))"), 'CFOP should not show the ZZ groups')
            orig = pg.evaluate(SNAP); code = pg.evaluate('CubeLab.backupCode()'); cst = pg.evaluate('CubeLab.cstFile()')
            c2 = r.context(); p2 = r.page(c2, site.url); p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.6)
            check(snap_when_saved(p2, orig) == orig, 'backup should keep ZZ solves exactly'); check('"ZZ"' in cst, 'csTimer export should name ZZ')
            p2.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.sessions = []; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            p2.reload(); time.sleep(1.2); p2.goto(site.url + '#solve'); open_puzzle(p2, '3'); time.sleep(0.8)
            p2.evaluate("t => { const e = [...document.querySelectorAll('#ctPaste')].find(x => x.closest('#app3')); e.value = t; }", cst)
            for b in ['#ctPasteGo', '#ctImport']: p2.evaluate("b => [...document.querySelectorAll(b)].find(x => x.closest('#app3')).click()", b); time.sleep(0.8)
            got = p2.evaluate("k => JSON.parse(localStorage.getItem(k)).sessions.flatMap(s => s.solves).filter(x => x[6] === 'z' && Array.isArray(x[4]) && x[4].length === 3).length", ST3)
            check(got == 1, f'csTimer import should bring back the ZZ solve with its splits (found {got})')
            check(not ctx.errors and not c2.errors, f'page errors: {ctx.errors + c2.errors}'); ctx.close(); c2.close()

        def t_zz_sets():
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_zz.js')], capture_output=True, text=True, check=True).stdout)
            check(not out['bad'], f"ZZ sets or solvers: {out['bad'][:10]}")
            check(out['counts'] == {'OCLS': 502, 'CPLS': 114, 'TSLE': 98, 'TTLL': 72, '2GLL': 80}, f"ZZ set sizes: {out['counts']}")
            check(out['avg'] < 60, f"ZZ auto solves average {out['avg']:.1f} moves")
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '[data-gm="zz"]').click(); time.sleep(0.5)
            def groups():
                pg.goto(site.url + '#learn'); time.sleep(0.8)
                return pg.evaluate("[...document.querySelectorAll('#groups [data-g]')].filter(b => b.offsetParent).map(b => b.querySelector('strong').textContent)")
            def toggle(*ids):
                pg.goto(site.url + '#prefs'); time.sleep(0.5)
                for i in ids: visible(pg, i).click(); time.sleep(0.4)
            toggle('#gZD'); got = groups(); check(got == ['ZZ F2L', 'COLL', 'EPLL', '2GLL', 'CPLS'], f'ZZ-D sets: {got}')
            toggle('#gZB'); got = groups(); check(got == ['ZZ F2L', 'COLL', 'EPLL', 'ZBLL', 'CPLS'], f'ZZ-D with ZBLL on: {got}')
            toggle('#gZB', '#gZC', '#gZT', '#gWV', '#gSV'); got = groups(); check(got == ['ZZ F2L', 'COLL', 'PLL', '2GLL', 'WV', 'SV', 'OCLS', 'CPLS', 'TSLE', 'TTLL'], f'every ZZ set on: {got}')
            # every set opens in Learn, and a scramble lands on the case: its alg (after a top turn, if any) finishes it
            read = "(() => { const e = [...document.querySelectorAll('#tScr')].find(x => x.closest('#app3')); return e.querySelector('.loading') ? '' : e.textContent; })()"
            JS = """([scr, alg, g]) => { const Cube = new Function(CubeLab.src('moves') + '; ' + CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), ud = c => 'UD'.includes(c), ok = (s, l) => l.every(i => s[i] === S0[i]);
              const three = s => ok(s, [28,25,30,43,32,16,34,52, 27,44,24,21,41, 33,53,42,50,39, 35,17,51,48,14]), pair = s => ok(s, [29,26,15,23,12]), top = [0,1,2,3,5,6,7,8], C = [[8,9,20],[6,18,38],[0,36,47],[2,45,11]], ids = C.map(f => f.map(i => S0[i]).sort().join(''));
              const done = {OCLS: s => pair(s) && top.every(i => s[i] === 'U'), CPLS: s => { const p = C.map(f => ids.indexOf(f.map(i => s[i]).sort().join(''))); return pair(s) && [1,3,5,7].every(i => s[i] === 'U') && p.every((v, i) => (v - p[0] - i + 8) % 4 === 0); },
                TSLE: s => ok(s, [23,12]) && [...top, 29].every(i => ud(s[i])), TTLL: s => ['', 'U', 'U2', "U'"].some(a => Cube.isSolved(Cube.apply(s, a)))}[g];
              const s = Cube.apply(S0, scr); return three(s) && !done(s) && ['', 'U', 'U2', "U'"].some(a => { const t = Cube.reorient(Cube.apply(Cube.apply(s, a), alg)).s; return three(t) && done(t); }); }"""
            for cid in ['OCLS-1-3', 'OCLS-14-20', 'OCLS-20-8', 'CPLS-2-4', 'CPLS-17-1', 'CPLS-19-2', 'TSLE-5', 'TSLE-60', 'TSLE-97', 'TTLL-3', 'TTLL-50']:
                pg.goto(site.url + f'#case-{cid}'); time.sleep(0.5); alg = visible(pg, '.chead .alg').text_content().strip()
                visible(pg, '[data-act="drillit"]').click(); time.sleep(0.4); scr = ''
                for _ in range(60):
                    if scr := pg.evaluate(read): break
                    time.sleep(0.25)
                check(scr and pg.evaluate(JS, [scr, alg, cid.split('-')[0]]), f'{cid} scramble should leave that case: {scr!r} for {alg}')
            # drills: an EOCross with its shortest answer, and F2L with the EOCross done; both keep their times and scrambles
            for cn in (False, True):
                if cn: toggle('#gCN')
                pg.goto(site.url + '#timer'); time.sleep(0.6)
                for kind in ['eoc', 'zf2l']:
                    visible(pg, f'[data-tp="{kind}"]').click(); time.sleep(0.3); scr = ''
                    for _ in range(60):
                        if scr := pg.evaluate(read): break
                        time.sleep(0.25)
                    check(scr, f'{kind} drill should build a scramble')
                    pg.keyboard.down('Space'); time.sleep(0.6); pg.keyboard.up('Space'); time.sleep(0.5); pg.keyboard.press('KeyA'); time.sleep(0.8)
                    res = pg.evaluate("[...document.querySelectorAll('#tResult')].find(x => x.closest('#app3')).textContent"); check(('Shortest EOCross' if kind == 'eoc' else 'ZZ F2L') in res, f'{kind} result: {res[:160]!r}')
            prac = pg.evaluate("k => JSON.parse(localStorage.getItem(k)).prac", ST3) if time.sleep(0.6) is None else None
            check(sorted(prac) == ['eoc', 'eoccn', 'zf2l', 'zf2lcn'], f'drill records: {sorted(prac)}')
            res = pg.evaluate("""p => { const Cube = new Function(CubeLab.src('moves') + '; ' + CubeLab.src('engine3') + '; return Cube;')(), S0 = Cube.solved(), H = ['U','R','F','D','L','B'];
              const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]], ud = c => c === 'U' || c === 'D';
              const done = s0 => { const m = {}; H.forEach((f, i) => m[s0[i*9+4]] = f); const s = s0.map(c => m[c]); return [28,25,30,43,32,16,34,52].every(i => s[i] === S0[i]) && EF.every(([a, b]) => ud(s[a]) || ('FB'.includes(s[a]) && !ud(s[b]))); };
              const TO = {D:'x2', U:'', F:"x'", B:'x', L:'z', R:"z'"}, W2 = {U:'D',D:'U',R:'L',L:'R',F:'F',B:'B'};
              return ['eoc','eoccn','zf2l','zf2lcn'].filter(k => { const [, , scr, sol, col, rot] = p[k][0], st = Cube.apply(S0, scr).map(c => W2[c]); return !(k[0] === 'e' ? done(Cube.apply(Cube.apply(st, rot), sol)) : done(Cube.apply(st, TO[col]))); }); }""", prac)
            check(not res, f'these drill scrambles or answers miss the EOCross: {res}')
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3'); check(len(pg.evaluate("k => JSON.parse(localStorage.getItem(k)).prac", ST3)) == 4, 'ZZ drill times should survive a reload')
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '[data-gm="cfop"]').click(); got = groups()
            check('WV' in got and 'PLL' in got and not set(got) & {'ZZ F2L', 'OCLS', 'CPLS', 'TSLE', 'TTLL', '2GLL', 'EPLL'}, f'CFOP should not show ZZ sets: {got}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_guides():
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_guides.js')], capture_output=True, text=True, check=True).stdout)
            check(not out['bad'], f"guide examples: {out['bad']}"); check(out['n'] == 18, f"expected 18 examples, found {out['n']}")
            ctx = r.context(); pg = r.page(ctx, site.url)
            body = "(() => { const e = [...document.querySelectorAll('#hBody')].find(x => x.offsetParent || x.getClientRects().length); return e ? e.innerText : ''; })()"
            for pz, n in (('2', 9), ('3', 11)):
                open_puzzle(pg, pz); pg.goto(site.url + '#learn'); time.sleep(0.5); check(pg.locator('#startCard:visible').count() == 1, f'someone new should see the start card on the {pz}x{pz}')
                visible(pg, '.gbtn').click(); time.sleep(0.3); check(pg.locator('#hBody .grow:visible').count() == (5 if pz == '2' else 6), 'the Guides menu'); visible(pg, '#hBody [data-help="moves"]').click(); time.sleep(0.4)
                check('quarter turn' in pg.evaluate(body), f'the letters page should open on the {pz}x{pz}')
                check(pg.locator('#hBody svg.gpic:visible').count() == n, f'letters page pictures on the {pz}x{pz}'); pg.keyboard.press('Escape'); time.sleep(0.4)
            for m, link, tabs in (('cfop', 'How to do the cross', ['cross']), ('roux', 'How to build the blocks', ['fb', 'sb', 'f2b']), ('zz', 'How to do the EOCross', ['eoc'])):
                pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, f'[data-gm="{m}"]').click(); time.sleep(0.4)
                pg.goto(site.url + '#timer'); time.sleep(0.5)
                for t in tabs: visible(pg, f'[data-tp="{t}"]').click(); time.sleep(0.4); check(visible(pg, '#pracGuide').text_content() == link, f'{t} drill should link to its guide')
                visible(pg, '[data-tp="algs"]').click(); time.sleep(0.3); check(pg.locator('#pracGuide:visible').count() == 0, 'no guide link while drilling algs')
                pg.goto(site.url + '#learn'); time.sleep(0.6); steps = pg.locator('#startCard .grow:visible'); check(steps.count() == {'cfop': 6, 'roux': 5, 'zz': 5}[m] and 'A whole solve' in steps.nth(0).text_content() and link in steps.nth(2).text_content() and 'Read' in steps.nth(1).text_content(), f'{m} start card')
                # the pages around the first step: every one opens from the card, draws its pictures and is ticked off
                for k in range(steps.count() - 1):
                    if k in (1, 2): continue
                    steps.nth(k).click(); time.sleep(0.4); g = pg.evaluate("(() => { const b = document.querySelector('#app3 #hBody'), f = [...b.querySelectorAll('figure')]; return [f.length, f.every(x => x.querySelector('polygon, rect')), b.innerText.length, /undefined|NaN/.test(b.innerHTML)]; })()"); check(g[0] >= 2 and g[1] and g[2] > 700 and not g[3], f'{m} guide {k}: {g}')
                    for i in range(pg.locator('[data-gex]:visible').count()):
                        visible(pg, f'[data-gex="{i}"]').click(); time.sleep(0.6); check(pg.locator('#app3 #vSteps .vstep').count() >= 2, f'{m} guide {k} example {i}'); pg.keyboard.press('Escape'); time.sleep(0.5); check(pg.locator(f'[data-gex="{i}"]:visible').count() == 1, 'and back to the guide')
                    pg.keyboard.press('Escape'); time.sleep(0.4); check('Read' in steps.nth(k).text_content(), f'{m} guide {k} is ticked off')
                visible(pg, '#startCard .btn').click(); time.sleep(0.4)
                check(pg.locator('[data-gex]:visible').count() == 3, f'{m} guide should have 3 examples')
                for i in range(3):
                    visible(pg, f'[data-gex="{i}"]').click(); time.sleep(0.6); st = pg.locator('#app3 #vSteps .vstep').count(); check(st >= 3, f'{m} example {i+1} has {st} steps'); whys = [(pg.locator('#app3 #vSteps .vstep').nth(k).click(), time.sleep(0.15), pg.locator('#app3 #vNow').inner_text())[2] for k in range(st) if pg.locator('#app3 #vSteps .vstep').nth(k).locator('code').count()]; check(all(len(w) > 45 for w in whys) and len(set(whys)) == len(whys), f'{m} example {i+1} should say why: {whys}'); pg.locator('#app3 #vSteps .vstep').first.click(); time.sleep(0.15)
                    pg.locator('#vSteps .vstep:visible').last.click(); time.sleep(0.2); pg.keyboard.press('Escape'); time.sleep(0.5)
                    check(pg.locator('[data-gex]:visible').count() == 3, 'closing an example should go back to the guide')
                visible(pg, '#hBody [data-help="moves"]').click(); time.sleep(0.3); visible(pg, '#hBody [data-help="step"]').click(); time.sleep(0.3); check(pg.locator('[data-gex]:visible').count() == 3, 'Back to the guide should work')
                pg.keyboard.press('Escape'); time.sleep(0.4); check(pg.locator('#hBody:visible').count() == 0, 'Escape should close the guide')
                check('Read' in steps.nth(2).text_content(), f'{m} start card should tick the guide off')
                pg.goto(site.url + '#timer'); time.sleep(0.4); visible(pg, f'[data-tp="{tabs[0]}"]').click(); time.sleep(0.4); check(pg.locator('#pracGuide:visible').count() == 0, 'the drill link goes away once the guide is read')
                pg.goto(site.url + '#learn'); time.sleep(0.5)
                if m == 'roux':
                    visible(pg, '[data-gknow]').click(); time.sleep(0.3); check(pg.locator('#startCard:visible').count() == 0, 'I know this should hide the card')
                else:
                    visible(pg, '#startCard .btn').click(); time.sleep(0.5); got = pg.evaluate("[...document.querySelectorAll('#app3 #groups [data-g]')].find(b => b.getAttribute('aria-pressed') === 'true').dataset.g")
                    check(got == {'cfop': '2-look', 'zz': 'ZZ F2L'}[m] and pg.locator('#startCard:visible').count() == 0, f'the last step should open its set and finish the card: {got}')
            pg.reload(); time.sleep(1.2); open_puzzle(pg, '3'); pg.goto(site.url + '#learn'); time.sleep(0.4); check(pg.locator('#startCard:visible').count() == 0, 'the card should stay away after a reload')
            # someone who already learned a case never sees it
            c2 = r.context(); p2 = r.page(c2, site.url); open_puzzle(p2, '3')
            p2.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {'PLL-T': 'learned'}; localStorage.setItem(k, JSON.stringify(d)); }", ST3); p2.reload(); time.sleep(1.2); open_puzzle(p2, '3'); p2.goto(site.url + '#learn'); time.sleep(0.5)
            check(p2.locator('#startCard:visible').count() == 0, 'no start card once a case is learned'); p2.goto(site.url + '#prefs'); time.sleep(0.4); visible(p2, '[data-gm="zz"]').click(); time.sleep(0.4); p2.goto(site.url + '#learn'); time.sleep(0.5)
            check(p2.locator('#startCard:visible').count() == 1, 'ZZ is still new to them'); check(not c2.errors, f'page errors: {c2.errors}'); c2.close()
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_builds():
            ctx = r.context(); pg = r.page(ctx, site.url)
            chip = "[data-set=\"known\"]"
            for pz, key in (('2', ST2), ('3', ST3)):
                open_puzzle(pg, pz); pg.goto(site.url + '#learn'); time.sleep(0.5); visible(pg, chip).click(); time.sleep(0.4)
                check('Mark a few algs Learned' in visible(pg, '.lkmsg').text_content(), f'{pz}x{pz}: with nothing learned it should say what to do')
                visible(pg, '#learnFilter [data-set="All"]').click(); time.sleep(0.2)
            learned = {ST2: ['CLL-Sune-1', 'CLL-Sune-2', 'CLL-Anti-Sune-1'], ST3: ['PLL-T', 'PLL-Jb', 'PLL-Ua', 'OLL-27']}
            pg.evaluate("l => { for (const [k, ids] of Object.entries(l)){ const d = JSON.parse(localStorage.getItem(k)); d.status = Object.fromEntries(ids.map(i => [i, 'learned'])); d.times = Object.fromEntries(ids.map(i => [i, [1.5]])); d.prefs = {...d.prefs, hints: false}; localStorage.setItem(k, JSON.stringify(d)); } }", learned)
            pg.reload(); time.sleep(1.5)
            for pz, key in (('3', ST3), ('2', ST2)):
                open_puzzle(pg, pz); known = []
                for q, qid in ((x, y) for y, x in learned.items()):
                    for i in q:
                        if qid == key: pg.goto(site.url + f'#case-{i}'); time.sleep(0.4); known.append(visible(pg, '.chead .alg').text_content().strip())
                known += [a.split(' ', 1)[1] for a in known if a[0] == 'U']
                pg.goto(site.url + '#learn'); time.sleep(0.5); visible(pg, chip).click(); time.sleep(0.5)
                got = pg.evaluate("""() => [...document.querySelectorAll('.lkcase')].filter(x => x.offsetParent).map(c => ({id: c.dataset.id, near: !!c.querySelector('.ap.near'), n: c.querySelectorAll('.aparts code, .apraw').length,
                  box: [...c.querySelectorAll('.ap.known code')].map(x => x.textContent.trim()), len: [...c.querySelectorAll('.aparts code, .apraw')].map(x => x.textContent.trim().split(' ').length).reduce((a, b) => a + b, 0), why: c.querySelector('.apin').textContent}))""")
                check(len(got) >= 3, f'{pz}x{pz}: some cases should build on these ({len(got)})')
                check(all(g['id'] not in learned[key] and g['box'] and g['why'] for g in got), f'{pz}x{pz}: each card should box what you know and leave out learned cases')
                kinds = [g['near'] for g in got]; check(kinds == sorted(kinds), 'whole algs come before almost ones')
                for g in got:
                    if g['near']: check(any(g['box'][0] in k for k in known) or pz == '2' or '2x2' in g['why'], f"{g['id']}: {g['box']} should be most of a known alg")
                    elif '2x2' not in g['why'] and '3x3' not in g['why']: check(all(b in known for b in g['box']), f"{g['id']}: {g['box']} should be a known alg")
                cov = [round(10 * sum(len(b.split()) for b in g['box']) / g['len']) for g in got if not g['near']]; check(cov == sorted(cov, reverse=True), f'biggest overlap first: {cov}')
                if pz == '3':
                    ids = [g['id'] for g in got]; check('PLL-F' in ids and 'PLL-Nb' in ids or 'PLL-Na' in ids, f'F perm (almost T) and an N perm (has J) should be there: {ids}')
                    check(not any(i.startswith('F2L') for i in ids), 'F2L cases are left out')
                # only the set you're on, and a button for the rest. It closes again on another set
                sets = pg.evaluate("[...document.querySelectorAll('#groups [data-g]')].filter(x => x.offsetParent).map(x => x.dataset.g)"); mine = lambda: pg.evaluate("[...document.querySelectorAll('.lkcase')].filter(x => x.offsetParent).map(c => c.dataset.id)")
                home = lambda: pg.evaluate("p => [...document.querySelectorAll(`#app${p} .lkcase .rec`)].map(x => x.textContent)", pz)
                for g in sets[1:] + sets[:1]:
                    visible(pg, f'#groups [data-g="{g}"]').click(); time.sleep(0.2); ids = mine(); check(all(x.startswith(g) for x in home()), f'{g}: only its own cases {home()[:4]}'); check(visible(pg, chip).get_attribute('aria-pressed') == 'true' and (ids or visible(pg, '.lkmsg').count() == 1), f'{g}: stays on the list, and says so when it is empty')
                    b = visible(pg, '[data-lkmore]'); more = int(re.search(r'\d+', b.text_content())[0]); check(b.get_attribute('aria-expanded') == 'false', 'closed to start with'); b.click(); time.sleep(0.2); full = mine(); check(len(full) == len(ids) + more and full[:len(ids)] == ids and len(set(full)) == len(full), f'{g}: the button shows the other {more}')
                    check(not any(x.startswith(g + ' ') or x == g for x in home()[len(ids):]) and visible(pg, '[data-lkmore]').evaluate('e => e === document.activeElement'), f'{g}: the rest are from other sets')
                visible(pg, '[data-lkmore]').click(); time.sleep(0.2); check(mine() == [g['id'] for g in got], 'and closes again')
                visible(pg, '#learnFilter [data-set="All"]').click(); time.sleep(0.4); check(pg.locator('.lkcase:visible').count() == 0 and pg.locator('#learnSets .case:visible').count() > 5, 'All goes back to every case')
                visible(pg, chip).click(); time.sleep(0.3); visible(pg, '#learnQ').fill('sune'); time.sleep(0.4); check(pg.locator('.lkcase:visible').count() == 0, 'searching shows normal results'); visible(pg, '#learnQ').fill(''); time.sleep(0.4); check(pg.locator('.lkcase:visible').count() == len(got), 'clearing the search brings the list back')
            # with every big set on it stays quick and shows them all
            open_puzzle(pg, '3'); pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#gZB').check(); time.sleep(0.4); pg.goto(site.url + '#learn'); time.sleep(0.8); visible(pg, '#learnFilter [data-set="All"]').click() if pg.locator('#learnFilter [data-set="All"]:visible').count() else None
            ms = pg.evaluate("() => { const b = [...document.querySelectorAll('[data-set=known]')].find(x => x.offsetParent), t = performance.now(); b.click(); return performance.now() - t; }"); print(f'      {ms:.0f} ms with ZBLL on'); check(ms < 3000, f'the list took {ms:.0f} ms')
            visible(pg, '[data-lkmore]').click(); time.sleep(0.5); n = sum(int(re.search(r'\d+$', x.strip())[0]) for x in pg.locator('#learnSets h2:visible').all_text_contents()); check(n > 48 and pg.locator('.lkcase:visible').count() == n, 'every match shows')
            # the big sets have All too, with every case in it
            visible(pg, '#groups [data-g="ZBLL"]').click(); time.sleep(0.4); check(len(set(pg.evaluate("[...document.querySelectorAll('.lkcase')].filter(x => x.offsetParent).map(c => c.dataset.id.slice(0, 3))"))) == 1, 'ZBLL: only ZBLLs'); visible(pg, '#learnFilter [data-set="All"]').click(); time.sleep(0.6); check(pg.locator('#app3 #learnSets .case').count() == 472 and visible(pg, '#learnFilter [data-set="All"]').get_attribute('aria-pressed') == 'true', 'all 472 ZBLLs under All')
            pg.locator('#app3 #learnFilter .chip', has_text='Pi').click(); time.sleep(0.3); check(0 < pg.locator('#app3 #learnSets .case').count() < 100, 'one ZBLL set'); visible(pg, '#groups [data-g="PLL"]').click()
            # an alternate made only of algs you know counts as containing them, even when your alg almost has one (COLL U 1: two Sunes)
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gCOLL').check(); visible(pg, '#gZB').uncheck(); time.sleep(0.6)
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {...d.status, 'OLL-26': 'learned', 'OLL-27': 'learned'}; localStorage.setItem(k, JSON.stringify(d)); }", ST3); pg.reload(); time.sleep(1.5); open_puzzle(pg, '3')
            pg.goto(site.url + '#learn'); time.sleep(0.6); visible(pg, '#groups [data-g="COLL"]').click(); visible(pg, chip).click(); time.sleep(0.4)
            c = visible(pg, '.lkcase[data-id="COLL-U-1"]'); why = c.locator('.apin').text_content(); check(c.locator('.ap.near').count() == 0 and why.startswith('Alg ') and 'Uses your' in why, f'COLL U 1 should be in the first list: {why}')
            # an alg that is one of yours twice isn't the same moves as doing it once
            t = pg.evaluate('''() => { const s = "R U R' U R U2 R'", K = [{name:'S', id:'S', t:s.split(' ')}]; return [s, s + ' ' + s].map(a => AlgParts.knownCov(a, K).hits.length); }'''); check(t == [1, 2], f'repeats: {t}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # opening a case and going straight back, faster than the animation, is no error and keeps your place on Learn
            ctx = r.context(reduced_motion='no-preference'); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#learn'); time.sleep(0.8); visible(pg, '#groups [data-g="OLL"]').click(); time.sleep(0.4)
            pg.evaluate('scrollTo(0, 1500)'); time.sleep(0.3); y0 = pg.evaluate('scrollY')
            tap = "() => { const l = [...document.querySelectorAll('#app3 #learnSets a.morelink')].find(x => x.offsetParent && x.getBoundingClientRect().top > 80); if (l) l.click(); return !!l; }"
            for i in range(3): pg.wait_for_function(tap, timeout=5000); pg.wait_for_timeout(30); pg.evaluate('history.back()'); pg.wait_for_timeout(30)
            time.sleep(1.2); y1 = pg.evaluate('scrollY'); check(abs(y1 - y0) < 60, f'Learn should keep its place: {y0} then {y1}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_more_sets():
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_walk.js'), '4'], capture_output=True, text=True, check=True).stdout); check(not out['bad'] and out['steps'] > 300, f'worked examples: {out}')
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_more.js'), '6'], capture_output=True, text=True, check=True).stdout)
            check(not out['bad'], f"More sets, solvers or drills: {out['bad'][:8]}")
            check(out['counts'] == {'333oh': 120, '444': 136, '555': 128, '666': 134, '777': 114, 'pyram': 50, 'skewb': 277, 'sq1': 654, 'minx': 502, 'fto': 315}, f"More set sizes: {out['counts']}")
            t = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_turns.js')], capture_output=True, text=True, check=True).stdout.strip().split('\n')[-1]); check(t['n'] > 25 and not t['bad'], f'3D turns that do not line up: {t}')
            most = {'444': 190, '555': 270, '666': 520, '777': 780, 'pyram': 18, 'skewb': 22, 'sq1': 30, 'minx': 200, 'fto': 60}; check(all(out['moves'][k] <= v for k, v in most.items()), f"More auto solves got long: {out['moves']}")

        def t_more_parity():
            """More's tabs work the way the 2x2's and 3x3's do."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate; go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.4)); data = lambda: J("JSON.parse(localStorage.getItem('cube-lab-more-v1'))")
            hold = lambda: (pg.keyboard.down('Space'), time.sleep(0.4), pg.keyboard.up('Space'), time.sleep(0.4), pg.keyboard.press('Space'), time.sleep(0.5))
            for ev in ['333oh', '444', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                go('#learn'); pick(pg, ev); time.sleep(0.3)
                n = J("() => [...document.querySelectorAll('#lpGroups [data-lg]')].map(b => b.dataset.lg).map(g => { document.querySelector(`#lpGroups [data-lg=\"${g}\"]`).click(); const t = +document.querySelector(`#lpGroups [data-lg=\"${g}\"] span`).textContent.split('/')[1].split(' ')[0]; return [t, document.querySelectorAll('#lpSets .case').length]; })"); check(all(a == b for a, b in n), f'{ev}: every case shows without a button {n}')
                check(J("!document.querySelector('[data-lmore]') && !/lowcubes/i.test(document.body.innerHTML)"), 'no show more, no outside links')
                go('#timer'); ready = lambda: pg.wait_for_function("() => document.querySelector('#ldScr .mv') || document.querySelector('#ldHold .atklist')", timeout=30000); ready()
                check(pg.locator('#ldNext').inner_text() == 'New scramble' and pg.locator('#ldLabel').text_content() == 'Scramble', f'{ev} drill words')
                J("document.querySelector('#ldPrevWrap').open = true"); visible(pg, '#ldPrevView [data-pv="3d"]').click(); pg.wait_for_function("() => document.querySelector('#ldPrev canvas.m3d')", timeout=15000); visible(pg, '#ldPrevView [data-pv="net"]').click(); check(pg.locator('#ldPrev svg.mnet').count() == 1, f'{ev} drill net'); J("document.querySelector('#ldPrevWrap').open = false")
                visible(pg, '[data-ltk="alg"]').click(); ready(); time.sleep(0.2); check(pg.locator('#ldNext').inner_text() == 'New case' and pg.locator('#ldHold code').count() == 1, f'{ev} alg only shows the alg')
                visible(pg, '[data-ltk="atk"]').click(); time.sleep(0.3); check(pg.locator('#ldHold .atklist code').count() > 0, f'{ev} attack lists algs'); visible(pg, '[data-ltk="scr"]').click(); time.sleep(0.2)
            # the scramble really is the case: solving with the listed alg works
            bad = J("""async () => { const I = CubeLab.lab.info, out = []; for (const [ev, set] of [['444','b4ll'],['444','opa4'],['minx','moll'],['skewb','seg2'],['pyram','l3c'],['sq1','sep']]) for (let i=0;i<MORE_SETS[set].length;i+=9){ const c = MORE_SETS[set][i], s = I.start(ev, set, c[2]); for (const a of c.slice(2)) if (I.solves(ev, set, s, a) === null) out.push(set + c[0]); } return out; }"""); check(not bad, f'cases: {bad}')
            # R is the outside layer, r the one inside it, and Rw both; on a 3x3 r is still wide. Turning in 3D keeps the angle you dragged to
            check(J("() => { const C = CubeLab.lab.core, q = C.nxn(4), t = C.nxn(3), same = (z, a, b) => { const x = z.alg(a), y = z.alg(b); return x.every((v, i) => v === y[i]); }; return same(q, 'Rw', 'R r') && same(q, 'r', '2R') && !same(q, 'r', 'Rw') && same(t, 'r', 'Rw') && same(C.nxn(7), '3Rw', 'R r 3r'); }"), 'big cube letters')
            check(not J("Object.entries(MORE_SETS).filter(([k, l]) => /^(c[4-7]|l2e|e4|opar|opa4|ppar|[bp]\\dll)/.test(k) && l.flat().some(a => /(^|[ (])[2-7][RUFLDB](?=[2' )]|$)/.test(a)))").__len__(), 'no old letters left')
            # penalties, deleting, sorting and one case at a time
            pick(pg, 'pyram'); go('#timer'); pg.wait_for_function("() => document.querySelector('#ldScr .mv')"); hold(); d = data(); k = list(d['times'])[0]; check(len(d['times'][k]) == 1 and d['cstat'][k]['n'] == 1, 'a drill time is saved')
            visible(pg, '#ldResult [data-lrpen="2"]').click(); d = data(); check(not d['times'].get(k) and d['cstat'][k]['d'] == 1, 'DNF takes the time out and counts'); visible(pg, '#ldResult [data-lrpen="0"]').click(); check(len(data()['times'][k]) == 1, 'and back')
            visible(pg, '#ldTable [data-lsort="best"]').click(); check(pg.locator('#ldTable th[aria-sort="descending"]').count() == 1, 'columns sort'); visible(pg, '#ldTable tr[data-lrow]').click(); time.sleep(0.3); check(pg.locator('#ldFocus').is_visible(), 'a row drills that case'); visible(pg, '#ldFocusOff').click()
            visible(pg, '#ldHist [data-lrdel]').click(); check(not data()['times'].get(k), 'a recent solve can be deleted')
            visible(pg, '#ldOpts summary').click(); visible(pg, '[data-ltm="daily"]').click(); time.sleep(0.3); check('Daily' in pg.locator('#ldOptSum').text_content() and '0 of 5' in pg.locator('#ldOptSum').text_content(), 'daily list ' + pg.locator('#ldOptSum').text_content()); hold(); check('1 of 5' in pg.locator('#ldOptSum').text_content(), 'daily counts'); visible(pg, '[data-ltm="weak"]').click()
            visible(pg, '[data-ltk="atk"]').click(); time.sleep(0.3); pg.keyboard.down('Space'); time.sleep(0.4); pg.keyboard.up('Space'); time.sleep(0.3); check(J("document.body.classList.contains('atkrun')") and pg.locator('#ldHold .atklist').is_visible(), 'the list stays up during an attack'); pg.keyboard.press('Space'); time.sleep(0.4); check(len(data()['prac']['pyram-atk']) == 1 and 'attack' in pg.locator('#ldResult').inner_text(), 'attack saves'); visible(pg, '[data-ltk="scr"]').click()
            # timed cards
            go('#cards'); visible(pg, '[data-lm="timed"]').click(); visible(pg, '[data-larm]').click(); time.sleep(0.3); check(pg.locator('#lcClock').is_visible(), 'the clock runs'); pg.keyboard.press('Space'); time.sleep(0.9); visible(pg, '[data-lgot="1"]').click(); check(len(data()['recog']) == 1, 'recognition is saved')
            # cards: they flip, Undo takes the last answer back, 1 and 2 answer, and a missed card is remembered
            visible(pg, '[data-lm="self"]').click(); visible(pg, '[data-lshow]').click(); time.sleep(0.06); check(J("document.querySelector('#lcStage').getAnimations().length > 0"), 'the card flips'); time.sleep(0.9)
            sm = lambda k: sum(c.get(k, 0) for c in data()['cstat'].values()); m0 = sm('m'); pg.keyboard.press('1'); time.sleep(0.2); check(sm('m') == m0 + 1 and any(c.get('t') and c.get('cl', '').endswith('m') for c in data()['cstat'].values()), '1 marks it missed and says when')
            visible(pg, '[data-lundo]').click(); time.sleep(0.2); check(sm('m') == m0 and pg.locator('#lcStage [data-lgot]').count() == 2 and not any(c.get('cl') == 'm' for c in data()['cstat'].values()), 'Undo'); pg.keyboard.press('2'); time.sleep(0.2)
            visible(pg, '[data-lm="timed"]').click(); time.sleep(0.2)
            # Solve: type, name, target, chart, rounds, share, and Stats
            go('#solve'); pg.wait_for_function("() => document.querySelector('#mScr .mv')"); hold(); time.sleep(0.4); hold(); check(pg.locator('#mChart circle').count() == 2, 'times chart'); visible(pg, '#mSettings summary').click()
            pg.fill('#mGoalIn', '1000'); visible(pg, '#mGoalSave').click(); check('target' in pg.locator('#mChart').inner_html(), 'target line'); visible(pg, '#mRenameBtn').click(); pg.fill('#mRenameIn', '<b>Evening'); visible(pg, '#mRenameSave').click(); check(data()['events']['pyram']['sessions'][0]['name'] == '<b>Evening' and pg.locator('#mNameNow b').count() == 0, 'rename')
            visible(pg, '#mShare').click(); pg.wait_for_function("() => document.querySelector('#mShareImg').src.startsWith('data:image/png')"); visible(pg, '#mShareClose').click()
            go('#stats'); check(pg.locator('#mPbList div').count() >= 1 and pg.locator('#mCons').is_visible(), 'bests and consistency'); go('#solve'); visible(pg, '#mType [data-mtype="c"]').click(); check(data()['events']['pyram']['sessions'][0].get('comp') is True and pg.locator('#mRounds').is_visible(), 'competition rounds')
            pg.reload(); time.sleep(1); check(list(data()['prefs']['goals'].values()) == [10000] and len(data()['recog']) == 1, 'all kept after a reload')
            # the 3x3's scrambled cube has the same Net and 3D switch
            open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5); J("[...document.querySelectorAll('#sPrevWrap')].find(x => x.offsetParent).open = true"); visible(pg, '#sPrevView [data-pv="3d"]').click(); time.sleep(1.5); check(pg.locator('#app3 #sPrev canvas').count() == 1, '3x3 solve in 3D'); visible(pg, '#sPrevView [data-pv="net"]').click()

        def t_builds_more():
            """Builds on what you know, on every puzzle in More."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate
            pg.goto(site.url + '#learn'); time.sleep(0.4); pick(pg, 'skewb'); visible(pg, '[data-lf="~known"]').click(); time.sleep(0.2); check('Nothing to build on yet' in visible(pg, '#lpSets').inner_text(), 'says so when you know nothing')
            # learn every third case of every set
            J('''([k, k3]) => { const st = {}, e = CubeLab.lab.info.PZ; for (const ev of Object.keys(e)) for (const d of e[ev].sets) (MORE_SETS[d[0]] || []).forEach((c, i) => { if (i % 3 === 0 || d[0] === 'l3e') st[`${ev}-${d[0]}-${i+1}`] = i % 2 ? 'learned' : 'mastered'; });
              const d = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({v:1, ev:'444', events:{}, act:{}, times:{}, prac:{}, ...d, prefs:{...(d.prefs || {})}, status:st})); const t = JSON.parse(localStorage.getItem(k3)); t.status = {...t.status, 'OLL-27':'learned', 'PLL-T':'learned'}; localStorage.setItem(k3, JSON.stringify(t)); }''', ['cube-lab-more-v1', ST3]); pg.reload(); time.sleep(1.2)
            for ev in ['333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                pick(pg, ev); time.sleep(0.2); ms = J("() => { const t = performance.now(); document.querySelector('[data-lf=\"~known\"]').click(); return performance.now() - t; }"); check(ms < 2500, f'{ev} took {ms:.0f} ms')
                sets = J("[...document.querySelectorAll('#lpGroups [data-lg]')].map(b => b.dataset.lg)")
                for g in sets:
                    if len(sets) > 1: visible(pg, f'#lpGroups [data-lg="{g}"]').click()
                    ids = J("[...document.querySelectorAll('#lpSets .lkcase')].map(c => c.dataset.id)"); check(J("document.querySelector('[data-lf=\"~known\"]').getAttribute('aria-pressed')") == 'true' and all(i.startswith(f'{ev}-{g}-') for i in ids), f'{ev} {g}: only its own cases {ids[:4]}'); check(ids or pg.locator('#lpSets .lkmsg').count() == 1, f'{ev} {g}: says so when there are none')
                    b = pg.locator('#lpSets [data-lkmore]'); more = int(re.search(r'\d+', b.text_content())[0]) if b.count() else 0
                    if more: b.click(); full = J("[...document.querySelectorAll('#lpSets .lkcase')].map(c => c.dataset.id)"); check(len(full) == len(ids) + more and full[:len(ids)] == ids and not any(i.startswith(f'{ev}-{g}-') for i in full[len(ids):]), f'{ev} {g}: the button shows the other {more}')
                got = J('''() => { const D = JSON.parse(localStorage.getItem('cube-lab-more-v1')), on = id => /^(learned|mastered)$/.test(D.status[id] || ''), out = [];
                  const known = Object.keys(D.status).filter(on).map(id => { const m = id.match(/^(.+)-([^-]+)-(\\d+)$/); return ' ' + MORE_SETS[m[2]][m[3]-1][2].replace(/[()]/g, x => x) + ' '; });
                  document.querySelectorAll('#lpSets .lkcase').forEach(c => { const id = c.dataset.id, m = id.match(/^(.+)-([^-]+)-(\\d+)$/), all = MORE_SETS[m[2]][m[3]-1].slice(2), nm = s => s.replace(/2'/g, '2').replace(/\\s+/g, ' ').trim();
                    const txt = nm([...c.querySelectorAll('.aparts code, .apraw')].map(x => x.textContent.trim()).join(' ')), why = c.querySelector('.apin').textContent;
                    out.push({id, learned:on(id), whole:all.some(a => nm(a.replace(/\\//g, ' / ')) === txt || nm(a).replace(/([RLUDFB])w/g, (_, f) => f.toLowerCase()) === txt), near:!!c.querySelector('.ap.near'), why, other:/ 3x3 |[4-7]x[4-7] /.test(why), txt, box:[...c.querySelectorAll('.ap.known code')].map(x => nm(x.textContent)), inside:[...c.querySelectorAll('.ap.known:not(.near) code')].every(x => known.some(k => nm(k.replace(/\\//g, ' / ')).includes(nm(x.textContent))))}); }); return out; }''')
                check(got, f'{ev}: nothing builds'); bad = [g for g in got if g['learned'] or not g['box'] or not g['whole'] or not g['why']]; check(not bad, f'{ev}: {bad[:3]}')
                bad = [g for g in got if not g['near'] and not g['other'] and not g['inside']]; check(not bad, f'{ev}: boxes should be algs you know {bad[:3]}'); k = [g['near'] for g in got]; here = [g['near'] for g in got if g['id'].startswith(f'{ev}-{sets[-1]}-')]; check(here == sorted(here) and k[len(here):] == sorted(k[len(here):]), f'{ev}: whole algs first')
                check(sum(int(re.search(r'\d+$', x.strip())[0]) for x in pg.locator('#lpSets h2').all_text_contents()) == len(got), f'{ev}: every match shows')
            # the 3x3's algs count on a bigger cube, the case page says so, and learning it takes it off the list
            J("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {}; localStorage.setItem(k, JSON.stringify(d)); }", 'cube-lab-more-v1'); pg.reload(); time.sleep(1.2); pick(pg, '444'); visible(pg, '#lpGroups [data-lg="b4ll"]').click(); visible(pg, '[data-lf="~known"]').click(); time.sleep(0.2)
            c = pg.locator('#lpSets .lkcase').filter(has_text='Same moves as your 3x3 Sune').first; cid = c.get_attribute('data-id'); c.locator('a.morelink').click(); time.sleep(0.5); check('3x3 Sune' in pg.locator('#lkBody .apin').first.text_content(), 'the case page points it out'); visible(pg, '#lkBack').click(); time.sleep(0.4)
            check(pg.locator(f'#lpSets .lkcase[data-id="{cid}"]').count() == 1 and J("document.querySelector('[data-lf=\"~known\"]').getAttribute('aria-pressed')") == 'true', f'back to the list: {pg.locator("#lpSets .lkcase").count()}'); b = pg.locator(f'#lpSets .lkcase[data-id="{cid}"] [data-mst]')
            for _ in range(2): b.click(); time.sleep(0.2)
            visible(pg, '[data-lf="~known"]').click(); time.sleep(0.2)
            check(pg.locator(f'#lpSets .lkcase[data-id="{cid}"]').count() == 0, 'learned cases leave the list')
            visible(pg, '#mGear').click(); time.sleep(0.3); check(pg.locator('#mHints').is_checked(), 'hints start on'); pg.locator('#mHints').uncheck(); pg.goto(site.url + '#learn'); time.sleep(0.4); visible(pg, '[data-lf="All"]').click(); time.sleep(0.2); check(pg.locator('#lpSets .case').count() > 3 and pg.locator('#lpSets .apin').count() == 0, 'hints off'); visible(pg, '#mGear').click(); time.sleep(0.2); pg.locator('#mHints').check(); pg.goto(site.url + '#learn'); time.sleep(0.4); check(pg.locator('#lpSets .apin').count() > 0, 'and back on')
            pg.fill('#lpQ', 'oll 2'); time.sleep(0.3); check(pg.locator('.lkcase:visible').count() == 0, 'search shows normal results'); pg.fill('#lpQ', ''); time.sleep(0.3); visible(pg, '[data-lf="All"]').click(); time.sleep(0.2); check(pg.locator('.lkcase:visible').count() == 0 and pg.locator('#lpSets .case').count() > 3, 'All goes back to every case')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_views_match():
            """Net, 3D and the player look and work the same on every puzzle."""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate
            # a cube's net in More is the 3x3's net: same places, same colors, for any scramble
            open_puzzle(pg, 'm'); time.sleep(0.5)
            for _ in range(6):
                pg.goto(site.url + '#solve'); pick(pg, '333oh'); pg.wait_for_function("() => document.querySelector('#mScr .mv')"); scr = J("[...document.querySelectorAll('#mScr .mv')].map(x => x.textContent).join(' ')")
                J("document.querySelector('#mPrevWrap').open = true"); visible(pg, '#mPrevView [data-pv="net"]').click(); time.sleep(0.2)
                got = J("[...document.querySelectorAll('#mPrev rect')].map(x => [Math.round(+x.getAttribute('x')), Math.round(+x.getAttribute('y')), x.getAttribute('fill')])"); C3 = {'U': [1, 0], 'L': [0, 1], 'F': [1, 1], 'R': [2, 1], 'B': [3, 1], 'D': [1, 2]}; hexes = {'U': '#FFFFFF', 'R': '#D6322E', 'F': '#1FA34A', 'D': '#F5D80F', 'L': '#F2851D', 'B': '#2463D6'}
                st = pg.evaluate("scr => { const Cube = new Function(CubeLab.src('engine3') + '; return Cube;')(); return Array.from(Cube.apply(Cube.solved(), scr)); }", scr); want = [[round(1 + C3[f][0]*32 + (k % 3)*10), round(1 + C3[f][1]*32 + (k//3)*10), hexes[st['URFDLB'.index(f)*9 + k]]] for f in C3 for k in range(9)]; check(sorted(got) == sorted(want), f'OH net for {scr}')
            for ev, n in (('444', 96), ('777', 294), ('minx', 132), ('pyram', 36), ('skewb', 30), ('fto', 72)):
                pick(pg, ev); pg.wait_for_function("() => document.querySelector('#mScr .mv') && document.querySelector('#mPrev svg')", timeout=30000); check(J("document.querySelectorAll('#mPrev svg rect, #mPrev svg path').length") == n, f'{ev} net stickers')
            sp = J("['#app2 #vSpeed', '#app3 #vSpeed', '#mvSpeed'].map(q => [...document.querySelector(q).options].map(o => o.textContent.split(' ')[0]))"); check(sp[0] == sp[1] == sp[2] == ['Slow', 'Normal', 'Fast', 'Pro'], f'speeds {sp}')
            # Pro speed keeps up, and the choice is remembered
            pg.goto(site.url + '#learn'); pick(pg, '777'); time.sleep(0.3); J("document.querySelector('#lpSets [data-m3d]').click()"); pg.wait_for_function("() => document.querySelector('#mvStage canvas')", timeout=20000); pg.select_option('#mvSpeed', '70')
            ms = J("async () => { const t = performance.now(), n = document.querySelectorAll('#mvToks span').length; document.querySelector('#mvPlay').click(); while (!/Replay|again/.test(document.querySelector('#mvPlay').textContent) && performance.now() - t < 9000) await new Promise(r => setTimeout(r, 10)); return (performance.now() - t)/n; }"); check(ms < 400, f'Pro on 7x7: {ms:.0f} ms a move')
            check(J("JSON.parse(localStorage.getItem('cube-lab-more-v1')).prefs.vSpeed") == '70', 'speed kept'); pg.keyboard.press('Escape'); time.sleep(0.4)
            # Drill shows the scrambled cube for algs on the 2x2 and 3x3 too
            for pz in ('2', '3'):
                open_puzzle(pg, pz); pg.goto(site.url + '#timer'); a = f'#app{pz} '; pg.wait_for_function("a => !document.querySelector(a + '#tPrevWrap').hidden", arg=a, timeout=20000); visible(pg, a + '#tPrevWrap summary').click(); time.sleep(0.4); check(pg.locator(a + '#tPrev svg.net').count() == 1, f'{pz} drill net')
                visible(pg, a + '#tPrevView [data-pv="3d"]').click(); pg.wait_for_function("a => document.querySelector(a + '#tPrev canvas')", arg=a, timeout=15000); visible(pg, a + '#tPrevView [data-pv="net"]').click(); was = J("a => document.querySelector(a + '#tPrev').innerHTML", a); visible(pg, a + '#tNext').click(); pg.wait_for_function("([a, w]) => { const h = document.querySelector(a + '#tPrev').innerHTML; return h.includes('<svg') && h !== w; }", arg=[a, was], timeout=20000)
                visible(pg, a + '[data-tk="atk"]').click(); time.sleep(0.5); check(not pg.locator(a + '#tPrevWrap').is_visible(), 'not during an attack'); visible(pg, a + '[data-tk="scr"]').click(); time.sleep(0.3)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_welcome():
            """The puzzle picker on a first visit and from the logo, and the opening animation."""
            def fresh(before='', **kw):
                c = r.browser.new_context(**{'viewport': {'width': 390, 'height': 844}, **kw}); c.errors = []
                if before: c.add_init_script(before)
                p = c.new_page(); p.on('pageerror', lambda e: c.errors.append(str(e))); p.on('console', lambda m: m.type == 'error' and 'Content Security Policy' in m.text and c.errors.append(m.text)); return c, p
            up = lambda p: p.locator('#welcome:not([hidden])').count() == 1
            # first visit: animation, then the picker. Leaving without picking brings it back; picking doesn't
            c, p = fresh(); p.goto(site.url); check(p.locator('#splash').count() == 1, 'the animation plays'); p.wait_for_function("() => !document.querySelector('#splash')", timeout=15000); check(up(p), 'the picker opens on a first visit'); check(p.locator('#welcome [data-wp]').count() == 14 and p.locator('#welcome .wtile svg').count() == 14, 'every puzzle has a picture')
            p.keyboard.press('Escape'); check(up(p), 'a first visit picks one'); p.reload(); time.sleep(1.5); check(p.locator('#splash').count() == 0 and up(p), 'still there after a reload, with no second animation')
            p.locator('[data-wp="minx"]').click(); time.sleep(0.5); check(not up(p) and p.locator('#appM [data-pzn]').text_content() == 'Megaminx' and p.evaluate("location.hash") == '#learn' and p.locator('#appM #lpSets .case').count() > 0, 'Megaminx opens on Learn')
            p.reload(); time.sleep(1.5); check(not up(p) and p.locator('#appM').is_visible() and p.locator('#appM [data-pzn]').text_content() == 'Megaminx', 'the next visit opens on the last puzzle')
            # the logo opens it from any puzzle, the current one is marked, and every tile goes to its puzzle
            for pid in ['2', '3', '333oh', '444', '555', '666', '777', 'pyram', 'minx', 'skewb', 'sq1', 'fto', 'clock', 'rmini']:
                visible(p, '[data-home]').click(); time.sleep(0.15); p.locator(f'[data-wp="{pid}"]').click(); time.sleep(0.35); got = p.evaluate("CubeLab.where()"); check(got == {'rmini': 'rminic'}.get(pid, pid) and not up(p), f'{pid} opened {got}'); visible(p, '[data-home]').click(); time.sleep(0.1)
                check(p.locator('#welcome [aria-current]').get_attribute('data-wp') == pid, f'{pid} is marked'); p.keyboard.press('Escape'); time.sleep(0.1); check(not up(p), 'Escape closes it')
            # from Settings or a case page, picking a puzzle leaves them
            for h, pid, on in (('#prefs', '444', '#appM #lpSets'), ('#case-444-ooll-1', '2', '#app2 #learnSets'), ('#prefs', '2', '#app2 #learnSets')): p.goto(site.url + h); time.sleep(0.5); visible(p, '[data-home]').click(); time.sleep(0.1); p.locator(f'[data-wp="{pid}"]').click(); time.sleep(0.6); check(p.locator(on).is_visible(), f'{pid} from {h}')
            # keys and taps behind it do nothing
            visible(p, '[data-home]').click(); p.locator('[data-wp="3"]').click(); time.sleep(0.4); p.goto(site.url + '#solve'); time.sleep(2); visible(p, '[data-home]').click(); time.sleep(0.2); p.keyboard.down('Space'); time.sleep(0.8); p.keyboard.up('Space'); time.sleep(0.3); check(up(p) and not p.evaluate("document.body.classList.contains('focus')"), 'Space starts no timer behind it')
            p.keyboard.press('Tab'); check(p.evaluate("!!document.activeElement.closest('#welcome')"), 'Tab stays in it'); p.locator('[data-wx]').click(); time.sleep(0.3); check(p.evaluate("location.hash") == '#solve' and p.evaluate("document.body.style.overflow") == '', 'closing changes nothing'); p.keyboard.down('Space'); time.sleep(0.8); p.keyboard.up('Space'); time.sleep(0.3); check(p.evaluate("document.body.classList.contains('focus')"), 'and the timer works again')
            check(not c.errors, f'page errors: {c.errors}'); c.close()
            # someone with progress never sees the picker by itself; a tap skips the animation; it lands on the header's logo
            c, p = fresh("if (!localStorage.getItem('cube-lab-333-v1')) { localStorage.setItem('cube-lab-333-v1', JSON.stringify({status:{'PLL-T':'learned'}})); localStorage.setItem('cube-lab-puzzle', '3'); }"); p.goto(site.url); check(p.locator('#splash .spc i').count() == 9, 'the 3x3 logo'); p.wait_for_function("() => !document.querySelector('#splash')", timeout=15000); check(not up(p) and p.evaluate("getComputedStyle(document.querySelector('#app3 .mark')).visibility") == 'visible', 'straight to the app, logo back'); check(not c.errors, f'{c.errors}'); c.close()
            c, p = fresh(); p.goto(site.url); p.evaluate("document.querySelector('#splash') && document.querySelector('#splash').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))"); time.sleep(0.5); check(p.locator('#splash').count() == 0, 'a tap skips it'); c.close()
            # every puzzle has its own logo, and the opening builds that one
            c, p = fresh("if (!localStorage.getItem('cube-lab-more-v1')) { localStorage.setItem('cube-lab-more-v1', JSON.stringify({v:1, ev:'skewb', status:{'skewb-sint-1':'learned'}})); localStorage.setItem('cube-lab-puzzle', 'm'); }"); p.goto(site.url); check(p.locator('#splash .spc i').count() == 5, 'the Skewb logo has 5 pieces'); p.wait_for_function("() => !document.querySelector('#splash')", timeout=15000)
            logos = {}
            for ev in ('skewb', '444', '555', '666', '777', 'pyram', 'minx', 'sq1', 'fto', 'clock', 'rmini'): p.evaluate("e => CubeLab.go('m', e)", ev); logos[ev] = p.locator('#appM .mark').inner_html(); check('NaN' not in logos[ev] and len(logos[ev]) > 100, f'{ev} logo')
            check(len(set(logos.values())) == len(logos), 'no two are the same'); check(not c.errors, f'{c.errors}'); c.close()
            # none with Animations off or reduced motion, and a link to a case goes to the case
            c, p = fresh(reduced_motion='reduce'); p.goto(site.url); check(p.locator('#splash').count() == 0, 'reduced motion'); time.sleep(1); check(up(p), 'the picker still opens'); c.close()
            c, p = fresh("localStorage.setItem('cll-lab-v1', JSON.stringify({status:{}, prefs:{anim:false}}))"); p.goto(site.url); check(p.locator('#splash').count() == 0, 'Animations off'); c.close()
            c, p = fresh(); p.goto(site.url + '#case-CLL-Sune-1'); p.wait_for_function("() => !document.querySelector('#splash')", timeout=15000); check(not up(p), 'a case link opens the case'); c.close()
            # small and wide screens
            for w, h in ((320, 568), (1280, 800)):
                c, p = fresh(viewport={'width': w, 'height': h}); p.goto(site.url); time.sleep(2.5); check(p.evaluate("(() => { const e = document.querySelector('#welcome'); return e.scrollWidth <= e.clientWidth && [...e.querySelectorAll('.wtile span')].every(x => x.scrollWidth <= x.parentNode.clientWidth); })()"), f'fits {w} wide'); c.close()

        def t_same():
            """Every puzzle has the same parts as the 3x3 on every page, wherever they apply."""
            ctx = r.context(viewport={'width': 1200, 'height': 860}); pg = r.page(ctx, site.url); J = pg.evaluate
            # the same words on the same page: what the 3x3 shows, every puzzle shows
            MUST = {'learn': ['Your progress', 'Guides', 'New to', 'Start here', 'I know this', 'Learn next in', 'Start learning', 'Details', 'All', 'Builds on what you know', 'How to spot', 'Spot the set:', 'Hold:'],
                    'cards': ['Flashcards', 'Options', 'Cases to include', 'Unlearned', 'Learning', 'Learned', 'Mastered', 'View', 'Top', '3D', 'Self-check', 'Timed', 'Pick the case', 'Show answer'],
                    'timer': ['Case timer', 'Scramble', 'Alg only', 'Attack', 'Algs', 'How cases are picked', 'Weak first', 'Shuffled deck', 'Random', 'Daily', 'Cases to include', 'Unlearned', 'New scramble', 'Show the scrambled', 'Recent solves', 'Case stats', 'Show cases with no data yet'],
                    'solve': ['Solve', 'Session', 'Practice', 'Competition', 'Rename', 'Target time', 'New session', 'Auto solve', 'New scramble', 'Show the scrambled', 'show up after your first solve'],
                    'onelook': ['One-look drill', 'Options', 'Round', 'Lookahead', 'cases to', 'Start a round', 'or press space'], 'stats': ['Stats', 'No practice solves yet'],
                    'prefs': ['Settings', 'Practice', 'How to record times', 'Timer', 'Splits', 'Type', '15-second inspection', 'Inspection calls', 'Hide the time', 'Keep the screen on', 'More than one alg per case', 'Alg hints', 'Theme', 'Animations', 'Backup and restore', 'csTimer', 'Reset data', 'About']}
            CASE = ['Drill it', 'Setup:', 'Your stats', 'Nothing yet. Drill it', 'Algorithms', 'Tap Mine on the alg you use', 'Default', 'Your own algorithm', 'Known algs', 'Save', 'Fingertricks for your alg', 'Your notes', 'Save notes']
            VIEW = ['Reset', 'Play', 'Algs', 'Fingertricks', 'Turn it', 'Alg 1', 'Mine', 'You use the default (Alg 1).', 'Details', 'Drag to look around']
            text = lambda sel: J("s => { const e = [...document.querySelectorAll(s)].find(x => x.offsetParent || getComputedStyle(x).position === 'fixed'); if (!e) return ''; e.querySelectorAll('details').forEach(d => d.open = true); return e.textContent.replace(/\\s+/g, ' '); }", sel)
            for ev, cid in [('3', 'OLL-33'), ('333oh', '333oh-ooll-33'), ('444', '444-b4ll-33'), ('555', '555-c5-2'), ('666', '666-p6ll-3'), ('777', '777-c7-2'), ('pyram', 'pyram-l4e-3'), ('skewb', 'skewb-sint-3'), ('minx', 'minx-moll-9'), ('sq1', 'sq1-scs-6'), ('fto', 'fto-f3t-9')]:
                J("e => e === '3' ? CubeLab.go('3') : CubeLab.go('m', e)", ev); root = '#app3' if ev == '3' else '#appM'; time.sleep(0.3)
                check(J("r => [...document.querySelectorAll(r + ' nav.tabs a')].filter(a => !a.hidden).map(a => a.textContent)", root) == ['Learn', 'Cards', 'Drill', 'Solve', 'One-look', 'Stats'], f'{ev} tabs')
                for h, words in MUST.items():
                    J("h => { location.hash = '#' + h; }", h); time.sleep(0.4); t = text(root + ' section.view:not([hidden])'); miss = [w for w in words if w.lower() not in t.lower() and not (w == 'Top' and 'Picture' in t)]; check(not miss, f'{ev} {h} is missing {miss}')
                J("h => { location.hash = '#case-' + h; }", cid); time.sleep(0.4); t = text(root + ' .cpage'); miss = [w for w in CASE if w.lower() not in t.lower()]; check(not miss, f'{ev} case page is missing {miss}')
                visible(pg, root + ' .chero .dbtn').click(); time.sleep(0.5); t = text(root + ' .sheet:not([hidden])'); miss = [w for w in VIEW if w.lower() not in t.lower()]; check(not miss, f'{ev} viewer is missing {miss}')
                for tab in ('Algs', 'Fingertricks', 'Turn it'): pg.locator(root + ' .sheet:not([hidden]) .vtabs button', has_text=tab).click(); check(pg.locator(root + ' .sheet:not([hidden]) .setuprow').is_visible() and pg.locator(root + ' .sheet:not([hidden]) .setuprow button').is_visible(), f'{ev}: the setup shows on {tab}')
                g = J("r => { const s = document.querySelector(r + ' .sheet:not([hidden])'), a = s.querySelector('.vleft').getBoundingClientRect(), b = s.querySelector('.vright').getBoundingClientRect(); return [Math.round(a.left), Math.round(b.left), Math.round(b.top - a.top), Math.round(a.width - b.width), s.querySelectorAll('.toks .cur').length, s.querySelector('[aria-label=\"Step back\"]').disabled]; }", root)
                check(g[1] > g[0] + 300 and abs(g[2]) < 3 and abs(g[3]) < 3 and g[4] == 1 and g[5], f'{ev} viewer layout {g}'); pg.keyboard.press('Escape'); time.sleep(0.3)
            # with a time saved, the full stats take the place of that line
            J("() => { for (const [k, id] of [['cube-lab-333-v1', 'OLL-33'], ['cube-lab-more-v1', '444-b4ll-33']]) { const d = JSON.parse(localStorage.getItem(k)) || {}; d.times = {...d.times, [id]: [2.5]}; localStorage.setItem(k, JSON.stringify(d)); } }"); pg.reload(); time.sleep(1.5)
            for ev, cid in [('3', 'OLL-33'), ('444', '444-b4ll-33')]:
                J("e => e === '3' ? CubeLab.go('3') : CubeLab.go('m', e)", ev); J("h => { location.hash = '#case-' + h; }", cid); time.sleep(0.5); t = text(('#app3' if ev == '3' else '#appM') + ' .cpage')
                miss = [w for w in ['Case avg', '2.50s', 'Solves', 'DNF', 'Recognition', 'Alg TPS', 'Flashcards'] if w not in t]; check(not miss and 'Nothing yet' not in t, f'{ev} stats are missing {miss}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_new_more():
            """The 3D viewer, case pages, One-look and splits on the other puzzles really work."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate; go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.35)); data = lambda: J("JSON.parse(localStorage.getItem('cube-lab-more-v1'))"); note = lambda: pg.locator('#mvNote').text_content()
            for ev, cid in [('333oh', 'ooll-3'), ('444', 'c4-1'), ('777', 'c7-3'), ('pyram', 'l3e-1'), ('skewb', 'sint-4'), ('minx', 'meo-1'), ('sq1', 'scs-3'), ('fto', 'fpf-1')]:
                J("e => CubeLab.go('m', e)", ev); go(f'#case-{ev}-{cid}'); visible(pg, '#lkBody .dbtn').click(); pg.wait_for_function("() => document.querySelector('#mvStage canvas')", timeout=20000); pg.select_option('#mvSpeed', '70')
                shot = lambda: J("() => new Promise(r => requestAnimationFrame(() => r(document.querySelector('#mvStage canvas').toDataURL().length)))"); J("() => document.querySelector('#mvPlay').click()"); pg.wait_for_function("() => document.querySelector('#mvPlay').textContent === 'Replay'", timeout=15000); check(note() in ('Step done.', 'Solved.', 'Solved (up to a final U turn).'), f'{ev} end note {note()}')
                J("() => document.querySelector('#mvReset').click()"); time.sleep(0.3); visible(pg, '[data-mvt="turn"]').click(); n = pg.locator('#mvPad button').count(); check(n >= 7, f'{ev} pad {n}'); visible(pg, '#mvPad button').click(); pg.wait_for_function("() => document.querySelector('#mvNote').textContent.includes('1 move of your own')", timeout=8000); check(pg.locator('#mvFwd').is_disabled(), 'steps are off after your own move'); visible(pg, '#mvReset').click(); time.sleep(0.3); check(note() == '' and not pg.locator('#mvFwd').is_disabled(), f'{ev} reset')
                # every button on the pad is a turn this puzzle has
                bad = J("""e => { const I = CubeLab.lab.info; if (e === 'sq1') return []; const z = I.q(e); return [...document.querySelectorAll('#mvPad button')].map(b => b.dataset.mp).filter(t => !z.move(t)); }""", ev); check(not bad, f'{ev} pad turns {bad}')
                visible(pg, '#mvSetupBtn').click(); pg.wait_for_function("() => !document.querySelector('#mvSetupBtn').disabled && document.querySelector('#mvNote').textContent === ''", timeout=15000); visible(pg, '[data-mvt="ft"]').click(); check(pg.locator('#mvFt .ftk').count() == pg.locator('#mvToks span').count(), f'{ev} fingertricks for every move'); visible(pg, '[data-mvt="algs"]').click()
                if pg.locator('#mvAlgSel button').count() > 1: pg.locator('#mvAlgSel button').nth(1).click(); time.sleep(0.2); visible(pg, '#mvMine').click(); time.sleep(0.2); check(data()['pick'][f'{ev}-{cid}'] == 1 and 'your alg' in pg.locator('#mvMineMsg').text_content(), f'{ev} mine')
                pg.keyboard.press('Escape'); time.sleep(0.3)
            # Spot it says something true: compare a few with the pictures' own state
            t = J("""() => { const out = {}; for (const id of ['444-b4ll-33','minx-moll-1','pyram-l3e-3','skewb-sint-1','555-p5ll-1']) { location.hash = '#case-' + id; } return out; }""")
            for cid, want in (('pyram-l3e-3', 'Edges in place: 4 of 6'), ('444-b4ll-33', '2 edges in a line'), ('sq1-scs-3', 'Top: Left Fist')): J("e => CubeLab.go('m', e)", cid.split('-')[0]); go('#case-' + cid); s = pg.locator('#lkBody .spot').text_content(); check(want in s, f'{cid}: {s}')
            # a typo gets a suggestion, Use it saves it, and times can be deleted and brought back
            J("e => CubeLab.go('m', e)", 'skewb'); go('#case-skewb-sint-1'); pg.locator('#lkNew').fill("R' F R F"); visible(pg, '[data-lsave]').click(); time.sleep(0.4); check(pg.locator('#lkFix [data-apfix]').count() >= 1, 'did you mean'); pg.locator('#lkFix [data-apfix]').first.click(); time.sleep(0.3)
            J("() => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)); d.times['skewb-sint-1'] = [1.5, 2.5, 3.5]; d.status = {...d.status, 'skewb-sint-1': 'learning'}; d.cstat = {...d.cstat, 'skewb-sint-1': {n: 6, d: 0, l: 'oooooo'}}; localStorage.setItem(k, JSON.stringify(d)); }"); pg.reload(); time.sleep(1.2); go('#case-skewb-sint-1'); pg.locator('#lkBody .ctimes summary').first.click(); pg.locator('#lkBody [data-ltd]').first.click(); time.sleep(0.2); check(data()['times']['skewb-sint-1'] == [1.5, 2.5], 'time deleted'); visible(pg, '.toast button').click(); time.sleep(0.2); check(data()['times']['skewb-sint-1'] == [1.5, 2.5, 3.5], 'and back')
            visible(pg, '#lkBody [data-lsgo]').click(); time.sleep(0.2); check(data()['status']['skewb-sint-1'] == 'learned', '5 clean solves offers Learned')
            # Cards: views and filters
            go('#cards'); J("document.querySelector('#lcOpts').open = true"); visible(pg, '[data-lcv="3d"]').click(); pg.wait_for_function("() => document.querySelector('#lc3d canvas')", timeout=15000); visible(pg, '[data-lcv="top"]').click(); check(pg.locator('#lcGr button').count() == 4, 'the sets inside Intermediate'); [pg.locator('#lcGr button').nth(k).click() for k in (2, 3)]; check('1 Trigger' in pg.locator('#lcSum').text_content(), 'one set'); pg.locator('#lcGr button').nth(0).click(); check('All sets' in pg.locator('#lcSum').text_content(), 'all again')
            # One-look: the answer it calls right is right, on every puzzle and round
            for ev in ['333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                J("e => CubeLab.go('m', e)", ev); go('#onelook')
                for i in range(pg.locator('#loMode button').count() - 1):
                    J("i => document.querySelectorAll('#loMode button')[i].click()", i)
                    for _ in range(3):
                        J("document.querySelector('#loStage [data-lox=\"go\"]').click()"); check(pg.locator('#loStage .mv').count() > 0, f'{ev}: a scramble'); J("document.querySelector('[data-lox=\"arm\"]').click()"); J("document.querySelector('[data-lox=\"skip\"]').click()"); check('leaves' in pg.locator('#loStage .result').text_content(), f'{ev}: shows the answer')
                J("document.querySelector('[data-lox=\"home\"]').click()")
            n0 = data()['ol']['fto']['n'] if 'fto' in data().get('ol', {}) else 0; J("document.querySelector('#loStage [data-lox=\"go\"]').click()"); J("document.querySelector('[data-lox=\"arm\"]').click()"); J("() => { const g = document.querySelector('[data-log]'); if (g) g.click(); }"); J("document.querySelector('[data-lop]').click()"); check(data()['ol']['fto']['n'] == n0 + 1, 'an answer counts')
            # the 3D badge sits on top of every picture, and small pictures don't have one
            for ev in ('333oh', '444', 'pyram', 'skewb', 'minx', 'sq1', 'fto'):
                J("e => CubeLab.go('m', e)", ev); go('#learn'); check(pg.locator('#lpNext .tag3d:visible').count() == 0, f'{ev}: no badge on Learn next')
                top = J("() => { const t = document.querySelector('#lpSets .case .tag3d'); t.scrollIntoView({block: 'center'}); const r = t.getBoundingClientRect(); return [[4, 4], [r.width/2, r.height/2], [4, r.height - 4]].every(([x, y]) => document.elementFromPoint(r.left + x, r.top + y) === t); }"); check(top, f'{ev}: badge on top')
            # splits: a tap for each step, kept with the solve and averaged
            go('#prefs'); visible(pg, '#mEntry [data-men="split"]').click(); J("e => CubeLab.go('m', e)", '444'); go('#solve'); pg.wait_for_function("() => document.querySelector('#mScr .mv')", timeout=20000); check('Splits' in pg.locator('#mEntryChip').text_content(), 'the chip says Splits')
            pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.8); check('Centers, 1 of 3' in pg.locator('#mHint').text_content(), pg.locator('#mHint').text_content())
            for _ in range(3): pg.keyboard.press('Space'); time.sleep(0.8)
            x = data()['events']['444']['sessions'][0]['solves'][-1]; check(len(x[4]) == 3 and x[4][-1] == x[0], f'splits saved: {x}'); check('Centers' in pg.locator('#mBlind').text_content() and '3x3' in pg.locator('#mBlind').text_content(), 'split averages'); pg.reload(); time.sleep(1.2); check(len(data()['events']['444']['sessions'][0]['solves'][-1][4]) == 3, 'splits are kept')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_relays():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate; go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.35))
            go('#learn'); pick(pg, J("CubeLab.relayNow()")); time.sleep(0.5)
            ready = lambda n: pg.wait_for_function("n => document.querySelectorAll('#mScr .rrow').length === n && !document.querySelector('#mScr .loading')", arg=n, timeout=30000)
            names = lambda: J("[...document.querySelectorAll('#mScr .rrow b')].map(b => b.textContent)")
            data = lambda: J("JSON.parse(localStorage.getItem('cube-lab-more-v1'))")
            ready(11); check(names() == ['2x2', '3x3', '4x4', '5x5', '3x3 OH', 'Pyraminx', 'Megaminx', 'Skewb', 'Square-1', 'FTO', 'Clock'], f'Mini Guildford: {names()}')
            check(J("[...document.querySelectorAll('#appM nav.tabs a')].filter(a => !a.hidden).map(a => a.textContent)") == ['Solve', 'Stats'], 'relays have Solve and Stats')
            check(J("[...document.querySelectorAll('#mScr .rrow .rs')].every(x => x.textContent.trim().length > 8)"), 'every puzzle has a scramble')
            # each puzzle draws
            visible(pg, '#mPrevWrap summary').click(); time.sleep(0.2)
            for i in range(11):
                visible(pg, f'#mRelPrev [data-rp="{i}"]').click(); check(J("!!document.querySelector('#mPrev svg path, #mPrev svg circle, #mPrev svg polygon, #mPrev svg rect')"), f'relay picture {i}')
            # without Clock it's a separate relay
            clock = lambda: visible(pg, '#mRelClock').click(); clock(); ready(10); check(names()[-1] == 'FTO' and data()['ev'] == 'rminif', 'Clock comes out'); clock(); ready(11)
            # the full Guildford adds 6x6 and 7x7, with its own times and the same Clock switch
            visible(pg, '#mRel [data-mev="rfull"]').click(); ready(13); check(names() == ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7', '3x3 OH', 'Pyraminx', 'Megaminx', 'Skewb', 'Square-1', 'FTO', 'Clock'], f'Guildford: {names()}')
            check(pg.locator('#mTitle').inner_text() == 'Guildford' and pg.locator('#mRel [aria-pressed="true"]').count() == 1, 'one button is on'); pg.keyboard.down('Space'); time.sleep(0.4); pg.keyboard.up('Space'); time.sleep(0.6); pg.keyboard.press('Space'); time.sleep(0.6)
            s = data()['events']['rfull']['sessions'][0]['solves']; check(len(s) == 1 and sum(') ' in l[:12] for l in s[0][3].split('\n')) == 13, 'timed, with all 13 scrambles'); ready(13)
            clock(); ready(12); check(data()['ev'] == 'rfulln' and names()[-1] == 'FTO' and pg.locator('#mTitle').inner_text() == 'Guildford', 'without Clock'); visible(pg, '#mRel [data-mev="rminif"]').click(); ready(10); clock(); ready(11)
            pg.reload(); time.sleep(1.2); check(len(data()['events']['rfull']['sessions'][0]['solves']) == 1, 'kept after a reload'); ready(11)
            # times from before FTO was in Mini Guildford keep a button of their own, and the new one opens
            check(pg.locator('#mRel [data-mev="rmini"]').count() == 0, 'no old button without old times')
            J("() => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)); delete d.prefs.fto; d.ev = d.prefs.relay = 'rmini'; d.events.rmini = {sessions:[{id:'s1', name:'Session 1', solves:[[300000, 0, 1780000000, '']]}], cur:'s1'}; window.OLD = JSON.stringify(d); addEventListener('pagehide', () => localStorage.setItem(k, OLD)); }")
            pg.reload(); time.sleep(1.2); ready(11); check(pg.locator('#mTitle').inner_text() == 'Mini Guildford' and names()[-2:] == ['FTO', 'Clock'], 'the new one opens')
            visible(pg, '#mRel [data-mev="rmini"]').click(); ready(10); check('FTO' not in names() and pg.locator('#mTitle').inner_text() == 'Mini Guildford, no FTO' and len(data()['events']['rmini']['sessions'][0]['solves']) == 1, 'old times are still there')
            pg.reload(); time.sleep(1.2); ready(10); check(data()['ev'] == 'rmini', 'and it stays open if you pick it')
            # one time, then splits
            visible(pg, '#mRel [data-mev="r24"]').click(); ready(3); box = '#mBox'
            hold = lambda: (pg.keyboard.down('Space'), time.sleep(0.4), pg.keyboard.up('Space'))
            hold(); time.sleep(0.3); pg.keyboard.press('Space'); time.sleep(0.5); s = data()['events']['r24']['sessions'][0]['solves']; check(len(s) == 1 and len(s[0]) == 4, f'one tap, one time: {s}')
            ready(3); visible(pg, '#mRelSplit').click(); hold(); time.sleep(0.7); check('2x2, 1 of 3' in pg.locator('#mHint').inner_text(), 'the timer says which puzzle')
            pg.keyboard.press('Space'); pg.keyboard.press('Space'); check('3x3, 2 of 3. 2x2 took' in pg.locator('#mHint').inner_text(), 'a double tap counts once: ' + pg.locator('#mHint').inner_text())
            time.sleep(0.7); pg.keyboard.press('Space'); time.sleep(0.7); pg.keyboard.press('Space'); time.sleep(0.5); s = data()['events']['r24']['sessions'][0]['solves']
            check(len(s) == 2 and len(s[1][4]) == 3 and s[1][4][2] == s[1][0], f'splits: {s[-1][0]} {s[-1][4:]}'); check('4x4' in pg.locator('#mBlind').text_content(), 'average splits show')
            check('2x2' in pg.locator('#mLast').inner_text(), 'splits on the last solve')
            old = s[1][3]; visible(pg, '#mList [data-mopen="1"]').click(); visible(pg, '#mList [data-mredo="1"]').click(); time.sleep(0.4); check(J("document.querySelector('#mScr .rs').textContent.trim()") in old, 'do it again brings the same scrambles back')
            go('#stats'); check('2x2 to 4x4' in pg.locator('#lsTrendNote').inner_text(), 'relay stats'); go('#solve')
            # build your own: changing a timed relay starts a new session, so times never mix
            visible(pg, '#mRel [data-mev="rmine"]').click(); time.sleep(0.3); check('two or more' in pg.locator('#mScr').inner_text(), 'an empty relay asks for puzzles'); pg.keyboard.press('Space'); check(J("!document.body.classList.contains('focus')"), "can't time nothing")
            for k in ['333', '333', 'fto']: visible(pg, f'#mRelBox [data-radd="{k}"]').click(); time.sleep(0.1)
            ready(3); check(names() == ['3x3 (1)', '3x3 (2)', 'FTO'], f'own relay: {names()}')
            hold(); time.sleep(0.6)
            for _ in range(3): pg.keyboard.press('Space'); time.sleep(0.6)
            e = data()['events']['rmine']; check(len(e['sessions'][0]['solves']) == 1 and len(e['sessions'][0]['solves'][0]) == 5, 'own relay timed with splits')
            ready(3); visible(pg, '#mRelBox [data-rdel="2"]').click(); ready(2); e = data()['events']['rmine']; check([x.get('rl') for x in e['sessions']] == [['333', '333', 'fto'], ['333', '333']] and e['cur'] == e['sessions'][1]['id'], f"new session for a new relay: {[x.get('rl') for x in e['sessions']]}")
            check('–' in pg.locator('#mStats').inner_text(), 'no best from the other relay'); visible(pg, '#mRelBox [data-radd="fto"]').click(); ready(3); check(len(data()['events']['rmine']['sessions']) == 2, 'an empty session just changes')
            # survives a reload, a damaged save, a backup and a csTimer round trip
            pg.reload(); time.sleep(1); check(data()['ev'] == 'rmine' and pg.locator('#mRelBox [data-rdel]').count() == 3, 'your relay is still there')
            n = J("""async () => { const c = await CubeLab.backupCode(), p = await CubeLab.parseBackup(c); return [p.m.events.r24.sessions[0].solves[1][4].length, p.m.events.rmine.sessions[0].rl.length]; }"""); check(n == [3, 3], f'backup keeps splits and puzzles {n}')
            c = J("() => { const o = JSON.parse(CubeLab.cstFile()); return Object.keys(o).filter(k => /^session\\d+$/.test(k)).map(k => typeof o[k] === 'string' ? JSON.parse(o[k]) : o[k]).filter(l => l.some(x => x[0].length === 4)).length; }"); check(c >= 1, 'csTimer export has the splits')
            J("() => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)); d.events.rmine.sessions[0].rl = ['333', '<img>', 4, 'constructor']; d.events.r24.sessions[0].solves[1][4] = [9, 3, 'x']; localStorage.setItem(k, JSON.stringify(d)); }"); pg.reload(); time.sleep(1); check(pg.locator('#mRel').is_visible(), 'a damaged relay save still opens')
            for w in (320, 390):
                pg.set_viewport_size({'width': w, 'height': 800}); visible(pg, '#mRel [data-mev="r27"]').click(); ready(6); check(J("document.documentElement.scrollWidth <= innerWidth"), f'relays fit at {w}'); visible(pg, '#mRel [data-mev="rmine"]').click(); time.sleep(0.3); check(J("document.documentElement.scrollWidth <= innerWidth"), f'own relay fits at {w}')

        def t_more_pages():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate
            go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.35))
            for ev in ['333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                go('#learn'); pick(pg, ev); time.sleep(0.3)
                check(pg.locator('#lpStart .grow:visible').count() >= 2, f'{ev}: someone new sees the start card')
                for g in J("[...document.querySelectorAll('#lpGroups [data-lg]')].map(b => b.dataset.lg)"):
                    J("g => document.querySelector(`#lpGroups [data-lg=\"${g}\"]`).click()", g); time.sleep(0.08)
                    n = J("() => { const c = [...document.querySelectorAll('#lpSets .case')]; return [c.length, c.filter(x => !x.querySelector('svg.lpic :is(path, rect, polygon)')).length]; }"); check(n[0] and not n[1], f'{ev} {g}: cards and pictures {n}')
                visible(pg, '#v-mlearn .gbtn').click(); time.sleep(0.15); ks = J("[...document.querySelectorAll('#mhBody [data-mhelp]')].map(b => b.dataset.mhelp)"); check(len(ks) >= 2, f'{ev}: guides')
                for k in ks:
                    visible(pg, f'#mhBody [data-mhelp="{k}"]').click(); time.sleep(0.1); check(J("[...document.querySelectorAll('#mhBody figure')].every(f => f.querySelector('path, rect, polygon'))"), f'{ev} {k}: every figure draws'); visible(pg, '#mhBody [data-mhelp="guides"]').click(); time.sleep(0.1)
                pg.keyboard.press('Escape'); time.sleep(0.3); go('#solve'); pg.wait_for_function("() => document.querySelector('#mScr .mv')", timeout=30000); visible(pg, '#mAuto').click()
                pg.wait_for_function("() => !document.querySelector('#mvSheet').hidden", timeout=90000); check(J("document.querySelector('#mvSheet').dataset.solved") == '1', f'{ev}: auto solve should end solved')
                visible(pg, '#mvFwd').click(); pg.wait_for_function("() => document.querySelectorAll('#mvToks .done').length > 0 || document.querySelectorAll('#mvSteps .done').length > 0", timeout=8000); pg.keyboard.press('Escape'); time.sleep(0.3)
                go('#timer')
                for k in J("[...document.querySelectorAll('#ldKind [data-lk]')].map(b => b.dataset.lk)"):
                    visible(pg, f'#ldKind [data-lk="{k}"]').click(); pg.wait_for_function("() => document.querySelector('#ldScr .mv')", timeout=60000)
                    pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.2); pg.keyboard.press('KeyA'); time.sleep(0.2); check(pg.locator('#ldResult:visible .rbig').count() == 1, f'{ev} {k}: a result after the drill')
                go('#cards'); visible(pg, '[data-lshow]').click(); time.sleep(0.8); visible(pg, '[data-lgot="1"]').click(); visible(pg, '[data-lm="pick"]').click(); time.sleep(0.1); visible(pg, '#lcStage [data-larm]').click(); time.sleep(0.2); visible(pg, '#lcStage [data-lo]').click(); time.sleep(0.2); check(pg.locator('#lcStage .verdict:visible').count() == 1 and pg.locator('#lcRecent .crow').count() == 1, f'{ev}: Pick the case says if you were right')
                go('#stats'); check(J("document.documentElement.scrollWidth <= innerWidth + 1"), f'{ev}: fits the phone')
            # a case page: status, your own alg (a wrong one is refused), a note, and all of it in a backup
            go('#case-pyram-l4e-1'); visible(pg, '#lkBody [data-mst]').click(); visible(pg, '#lkBody [data-mst]').click()
            visible(pg, '#lkNew').fill("R U R'"); visible(pg, '[data-lsave]').click(); time.sleep(0.2); check("doesn't solve" in visible(pg, '#lkMsg').text_content(), 'a wrong alg is refused')
            visible(pg, '#lkNew').fill('R Q9'); visible(pg, '[data-lsave]').click(); time.sleep(0.2); check("can't read" in visible(pg, '#lkMsg').text_content(), 'nonsense is refused')
            visible(pg, '#lkNew').fill("U R U' R' R U R' U R U R' U'"); visible(pg, '[data-lsave]').click(); time.sleep(0.2); m = visible(pg, '#lkMsg').text_content(); check('Saved' in m or "doesn't solve" in m, m)
            visible(pg, '#lkNew').fill("R U R' U R U R' U U' "); visible(pg, '[data-lsave]').click(); time.sleep(0.2); check('Saved' in visible(pg, '#lkMsg').text_content(), 'an alg that solves the case is saved')
            visible(pg, '#lkNote').fill('bottom done'); pg.locator('#lkNote').blur(); time.sleep(0.6); K = 'cube-lab-more-v1'; d = json.loads(J("k => localStorage.getItem(k)", K)); i = 'pyram-l4e-1'
            check(d['status'][i] == 'learned' and d['notes'][i] == 'bottom done' and d['custom'][i] and len(d['prac']) >= 20 and len(d['times']) >= 8, f"saved: {[len(d[k]) for k in ('status','prac','times')]}")
            code = J('CubeLab.backupCode()'); c2 = r.context(); p2 = r.page(c2, site.url); p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.6); e = json.loads(p2.evaluate("k => localStorage.getItem(k)", K))
            check(all(e[k] == d[k] for k in ('status', 'notes', 'custom', 'times', 'prac', 'cstat', 'algt')), 'a backup keeps everything from More')
            # Extra sets are off until you turn them on in that puzzle's Settings, and they come along in a backup
            pick(p2, 'skewb'); p2.goto(site.url + '#learn'); time.sleep(0.3); sets = lambda: p2.evaluate("[...document.querySelectorAll('#lpGroups [data-lg]')].map(b => b.dataset.lg)"); check(sets() == ['sint'], f"Sarah's Advanced and EG2 start off: {sets()}")
            p2.goto(site.url + '#prefs'); time.sleep(0.3); visible(p2, '#mXSets [data-xs="sadv"]').click(); visible(p2, '#mXSets [data-xs="seg2"]').click(); p2.goto(site.url + '#learn'); time.sleep(0.3); check(sets() == ['sint', 'sadv', 'seg2'], 'turned on')
            pick(p2, 'pyram'); p2.goto(site.url + '#prefs'); time.sleep(0.3); check(p2.locator('#mXSets').is_hidden(), 'a puzzle with no extra sets has no such part'); c3 = r.context(); p3 = r.page(c3, site.url); p3.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', p2.evaluate('CubeLab.backupCode()')); time.sleep(0.5); pick(p3, 'skewb'); check(p3.locator('#lpGroups [data-lg="seg2"]').count() == 1, 'a backup keeps which sets are on')
            # an older backup: big cube algs in the old letters are rewritten, and an extra set you had worked on is on
            old = p3.evaluate('''async () => { const c = await CubeLab.parseBackup(await CubeLab.backupCode()), f = o => { if (o && typeof o === 'object'){ if (o.events && o.prefs && 'innerR' in o.prefs){ delete o.prefs.innerR; delete o.prefs.x_moll; o.custom = {'444-b4ll-1':"2R U Rw r' 3R2", 'pyram-l4e-1':"r U R'"}; o.status = {'minx-moll-3':'learned', '444-b4ll-1':'learned'}; return true; } return Object.values(o).some(f); } }; const hit = f(c); CubeLab.restoreBackup(c); return hit; }'''); time.sleep(0.5); e = json.loads(p3.evaluate("k => localStorage.getItem(k)", K))
            check(old and e['custom']['444-b4ll-1'] == "r U Rw Rw' 3r2" and e['custom']['pyram-l4e-1'] == "r U R'" and e['prefs'].get('x_moll') is True, f"an older backup is brought up to date: {e.get('custom')} {e['prefs'].get('x_moll')}"); p3.reload(); time.sleep(0.8); check(json.loads(p3.evaluate("k => localStorage.getItem(k)", K))['custom']['444-b4ll-1'] == "r U Rw Rw' 3r2", 'and only once'); check(not c3.errors, f'page errors: {c3.errors}'); c3.close()
            # a damaged save opens anyway
            p2.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {'pyram-l4e-1':'learned', 'x<img>':'learned', 'fto-fll-9':7}; d.times = {'pyram-l4e-1':'no'}; d.prac = [1]; d.custom = {'pyram-l4e-2':'<img src=x onerror=alert(1)>'}; d.notes = {'pyram-l4e-2':'<b>hi</b>'}; localStorage.setItem(k, JSON.stringify(d)); }", K); p2.reload(); time.sleep(1.2)
            p2.goto(site.url + '#case-pyram-l4e-2'); open_puzzle(p2, 'm'); p2.goto(site.url + '#case-pyram-l4e-2'); time.sleep(0.4); check(p2.locator('#lkBody b:has-text("hi")').count() == 0 and p2.evaluate("document.querySelector('#lkNote').value") == '<b>hi</b>', 'notes stay text')
            e = json.loads(p2.evaluate("k => { document.querySelector('#lkBody [data-mst]').click(); return localStorage.getItem(k); }", K)); check('x<img>' not in e['status'] and 'custom' not in e, 'only known cases and real algs get through'); check(not c2.errors, f'page errors: {c2.errors}'); c2.close()
            # every guide with an example builds one, plays a step with its reason under the moves, and closing it comes back to the guide
            for ev in ['333oh', '444', '777', 'pyram', 'skewb', 'sq1', 'minx', 'fto']:
                pick(pg, ev); go('#learn'); visible(pg, '#appM .gbtn').click(); time.sleep(0.2); gs = J("[...document.querySelectorAll('#mhBody [data-mhelp^=\"g-\"]')].map(b => b.dataset.mhelp)"); seen = 0
                for g in gs:
                    visible(pg, f'#mhBody [data-mhelp="{g}"]').click(); time.sleep(0.15)
                    if pg.locator('#mhEx').count():
                        pg.wait_for_selector('#mhEx [data-lex]', timeout=90000); seen += 1; n = pg.locator('#mhEx [data-lex]').count(); check(n == (6 if g == 'g-yau' else 5 if g == 'g-cen' and ev in ('444', '777') else 1), f'{ev} {g}: {n} parts'); pg.locator('#mhEx [data-lex]').last.click(); time.sleep(0.5)
                        t = visible(pg, '#mvNow').inner_text(); check('Step 1 of' in t and len(t) > 60, f'{ev} {g}: {t}'); visible(pg, '#mvStep').click(); time.sleep(0.3); pg.locator('#mvClose').click(); time.sleep(0.4); check(pg.locator('#mhSheet').is_visible() and pg.locator('#mhEx [data-lex]').count() == n, f'{ev} {g}: back in the guide')
                    visible(pg, '#mhBody [data-mhelp="guides"]').click(); time.sleep(0.15)
                check(seen > 0, f'{ev} has examples'); visible(pg, '#mhClose').click(); time.sleep(0.3)
            open_puzzle(pg, '2'); go('#learn'); visible(pg, '#app2 [data-help="guides"]').click(); visible(pg, '#app2 #hBody [data-help="first"]').click(); time.sleep(0.2); visible(pg, '#app2 [data-gex="1"]').click(); time.sleep(0.6); check('Step 1 of 3' in visible(pg, '#app2 #vNow').inner_text(), 'the 2x2 example says why'); visible(pg, '#app2 #vClose').click(); time.sleep(0.4); check(pg.locator('#app2 #helpSheet').is_visible(), 'back in the 2x2 guide'); visible(pg, '#app2 #hClose').click(); time.sleep(0.3); pick(pg, 'pyram')
            go('#learn'); check(pg.locator('.pz, #mEv').count() == 0, 'the logo is the only switch')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_drill_catalog():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prac = {'cross-any': [[3.21, 1795000000]]}; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3')
            def ready(): pg.wait_for_function("() => (()=>{const e=[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent); return e && !e.querySelector('.loading') && e.textContent.trim().length>5})()", timeout=60000)
            scr = lambda: pg.evaluate("[...document.querySelectorAll('#tScr')].find(x=>x.offsetParent).textContent.trim()")
            def solve(secs):
                ready(); s0 = scr(); pg.keyboard.down('Space'); time.sleep(0.7); pg.keyboard.up('Space'); time.sleep(secs); pg.keyboard.down('Space'); pg.keyboard.up('Space'); time.sleep(1); return s0
            visible(pg, 'a[href="#timer"]').click(); time.sleep(1); visible(pg, '[data-tp="cross"]').click(); time.sleep(1)
            check(pg.locator('#pracCat:visible').count() == 1, 'the catalog shows in Cross')
            s1 = solve(1.0)
            rec = json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['prac']['cross-any']
            check(len(rec) == 2 and rec[0][:2] == [3.21, 1795000000] and rec[1][2] == s1 and len(rec[1]) == 6, f'new drill solves save the scramble and best cross, old ones stay: {rec}')
            rows = pg.evaluate("[...document.querySelectorAll('#pcList [data-pci]')].filter(x => x.offsetParent).length")
            check(rows == 2, f'both solves are listed ({rows})')
            visible(pg, '#pcList [data-pci]').click(); time.sleep(0.3)
            visible(pg, '[data-pcagain]').click(); time.sleep(0.5)
            check(scr() == s1, 'Do it again loads that scramble')
            if not pg.locator('[data-pcview]:visible').count(): visible(pg, '#pcList [data-pci]').click(); time.sleep(0.3)
            visible(pg, '[data-pcview]').click(); time.sleep(1)
            check(pg.evaluate("[...document.querySelectorAll('#sheet')].some(x => !x.hidden)"), 'Watch it in 3D opens the viewer')
            pg.keyboard.press('Escape'); time.sleep(0.4)
            n = pg.locator('#pcList [data-pci]:visible').count(); pg.locator('#pcList [data-pci]:visible').nth(n - 1).click(); time.sleep(0.3)
            check('before Cube Lab saved scrambles' in pg.evaluate("[...document.querySelectorAll('.pcdet')].find(x => x.offsetParent).innerText"), 'old solves explain there is nothing to replay')
            visible(pg, '[data-pcdel]').click(); time.sleep(0.5)
            check(len(json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['prac']['cross-any']) == 1, 'delete removes the solve')
            pg.locator('.toast button:visible, #toast button:visible').first.click(); time.sleep(0.5)
            check(len(json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['prac']['cross-any']) == 2, 'undo brings it back')
            visible(pg, '#pcAll > summary').click(); time.sleep(0.4)
            check(pg.evaluate("[...document.querySelectorAll('#pcTable tbody tr')].filter(x => x.offsetParent).length") >= 1, 'the Every drill table lists drills')
            open_puzzle(pg, '2'); visible(pg, 'a[href="#timer"]').click(); time.sleep(1); visible(pg, '[data-tp="first"]').click(); time.sleep(1)
            s2 = solve(1.0); visible(pg, '#pcList [data-pci]').click(); time.sleep(0.3); visible(pg, '[data-pcagain]').click(); time.sleep(0.4)
            check(scr() == s2, '2x2 First side: Do it again loads that scramble')
            visible(pg, '[data-tp="algs"]').click(); time.sleep(0.5)
            check(pg.locator('#pracCat:visible').count() == 0, 'the catalog hides in Algs')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_more():
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, 'm')
            check(pg.locator('#appM:visible').count() == 1, 'More opens from the puzzle switch')
            visible(pg, '#mPrevWrap > summary').click(); time.sleep(0.3)
            for ev in ['333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                pick(pg, ev); time.sleep(0.4)
                pg.wait_for_function("() => document.querySelector('#appM #mScr').textContent.trim() && !document.querySelector('#appM #mScr .loading')", timeout=10000)
                visible(pg, '#mPrevView [data-pv="net"]').click(); time.sleep(0.2)
                check(pg.locator('#appM #mPrev svg.mnet').count() == 1, f'{ev}: the net is drawn')
                visible(pg, '#mPrevView [data-pv="3d"]').click(); time.sleep(0.2)
                # the 3D model loads three.js from the site itself
                pg.wait_for_function("() => !!document.querySelector('#appM #mPrev canvas.m3d')", timeout=15000)
            # the scrambles are the right length and every one can be applied
            lens = pg.evaluate("""() => { const E = MoreEngine, n = s => s.trim().split(/\\s+/).length;
              return [n(E.cube(4).scramble()), n(E.cube(7).scramble()), n(E.megaminx().scramble()), E.sq1Scramble().split('/').length - 1, n(E.clockScramble()), n(E.fto().scramble())]; }""")
            check(lens == [40, 100, 77, 13, 15, lens[5]] and lens[5] == 30, f'scramble lengths {lens}')
            # time a 5x5 solve with the keyboard, then give it a +2
            pick(pg, '555'); time.sleep(0.6)
            pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.6); pg.keyboard.press('a'); time.sleep(0.6)
            so = lambda: json.loads(pg.evaluate("localStorage.getItem('cube-lab-more-v1')"))['events']['555']['sessions'][0]['solves']
            check(len(so()) == 1 and so()[0][0] > 300 and so()[0][3], f'the solve is saved with its scramble: {so()}')
            visible(pg, '#mLast [data-mpen="1"]').click(); time.sleep(0.3)
            check(so()[0][1] == 1, 'penalty is saved')
            # the gear opens More's own Settings; settings are shared with the 2x2 and 3x3
            visible(pg, '#mGear').click(); time.sleep(0.5)
            check(pg.locator('#v-mprefs:visible').count() == 1 and pg.locator('#v-more:visible').count() == 0, 'the gear opens Settings in More')
            visible(pg, '#v-mprefs h2').click(); pg.keyboard.press('Space'); time.sleep(0.3)
            check(pg.locator('#appM .timer.running').count() == 0, 'space does nothing on Settings')
            visible(pg, '#mTheme [data-th="dark"]').click(); visible(pg, '#mInsp').check(); time.sleep(0.3)
            check(pg.evaluate("document.documentElement.dataset.theme") == 'dark', 'theme applies from More')
            open_puzzle(pg, '3'); pg.goto(site.url + '#prefs'); time.sleep(0.6)
            check(pg.locator('#app3 #sInsp').is_checked(), 'inspection is shared with the 3x3')
            pg.locator('#app3 #sInsp').uncheck(); time.sleep(0.2); open_puzzle(pg, 'm')
            check(not pg.locator('#appM #mInsp').is_checked(), 'and back from the 3x3')
            visible(pg, '#mSetDone').click(); time.sleep(0.4)
            check(pg.locator('#v-more:visible').count() == 1, 'Done goes back to the timer')
            # More is in the backup and the csTimer file, and reopens after a reload
            code = pg.evaluate('CubeLab.backupCode()')
            check('555' in pg.evaluate('CubeLab.cstFile()'), 'csTimer file has the 5x5 session')
            pg.reload(); time.sleep(1.5)
            check(pg.locator('#appM:visible').count() == 1, 'More is still open after a reload')
            c2 = r.context(); p2 = r.page(c2, site.url)
            p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.5)
            got = json.loads(p2.evaluate("localStorage.getItem('cube-lab-more-v1')"))['events']['555']['sessions'][0]['solves']
            check(got == so(), 'backup brings back the More solves')
            check(not ctx.errors and not c2.errors, f'page errors: {ctx.errors + c2.errors}'); ctx.close(); c2.close()

        def t_sweep():
            # December sweep: a full session carries on (nothing deleted), csTimer imports skip solves already here,
            # More imports csTimer sessions, consistency stats, a held timer drops when the window loses focus, 320px header fits
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, '3')
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')), now = Math.round(Date.now()/1000), so = [];
              for (let i=0;i<1500;i++) so.push([20000+i, 0, now-100000+i*10, 'R U']); d.sessions = [{id:'s1', name:'Session 1', solves:so}]; d.cur = 's1';
              d.prefs.goals = {s1:18000}; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#solve'); time.sleep(3)
            set_entry(pg, site.url, 'type')
            visible(pg, '[id^="sTypeIn"]').fill('2345'); visible(pg, '#sTypeGo').click(); time.sleep(0.6)
            d = json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))
            check([(s['name'], len(s['solves'])) for s in d['sessions']] == [('Session 1', 1500), ('Session 1 (2)', 1)], f"full session carries on: {[(s['name'], len(s['solves'])) for s in d['sessions']]}")
            check(d['sessions'][0]['solves'][0][0] == 20000 and d['prefs']['goals'].get(d['cur']) == 18000, 'the oldest solve is kept and the target carries over')
            # consistency: shows once there are 5 solves, with a histogram
            for t in ['2210', '2290', '2400', '2150']:
                visible(pg, '[id^="sTypeIn"]').fill(t); visible(pg, '#sTypeGo').click(); time.sleep(0.25)
            pg.goto(site.url + '#stats'); time.sleep(0.6)
            try: pg.wait_for_function("() => document.querySelectorAll('#app3 #sConsBody svg rect').length >= 2 && document.querySelector('#app3 #sConsSum').innerText.includes('σ')", timeout=10000)
            except Exception: pass   # the check below says what's missing
            check(pg.locator('#app3 #sConsBody svg rect').count() >= 2 and 'σ' in pg.locator('#app3 #sConsSum').inner_text(), 'consistency histogram and spread show')
            set_entry(pg, site.url, 'timer')   # how times are recorded is shared, so More times with the clock again
            # csTimer: a 3x3 session and a 4x4 one; importing twice adds nothing the second time
            cst = json.dumps({'session1': [[[0, 25120], 'R U F', '', 1700000000], [[2000, 30110], 'R U F', '', 1700000100]],
                              'session2': [[[0, 61000], 'Rw U', '', 1700000300], [[-1, 62000], 'Rw U', '', 1700000400]],
                              'properties': {'sessionData': json.dumps({'1': {'name': 'main', 'opt': {}}, '2': {'name': 'big', 'opt': {'scrType': '444wca'}}})}})
            def imp(root):
                pg.evaluate("([root, t]) => { const a = document.getElementById(root); a.querySelector('#ctBox').open = true; a.querySelector('#ctPaste').value = t; a.querySelector('#ctPasteGo').click(); }", [root, cst]); time.sleep(0.3)
                pg.evaluate("root => { const b = document.getElementById(root).querySelector('#ctImport'); if (b) b.click(); }", root); time.sleep(0.3)
                return pg.evaluate("root => document.getElementById(root).querySelector('#ctMsg').textContent", root)
            pg.goto(site.url + '#prefs'); time.sleep(0.6)
            got = imp('app3'); check(got == 'Imported 4 solves into 2 new sessions (3x3, 4x4).', f'one import brings in both puzzles: {got}')
            m = json.loads(pg.evaluate("localStorage.getItem('cube-lab-more-v1')"))
            check([s['name'] for s in m['events']['444']['sessions']][-1] == 'csTimer big' and m['events']['444']['sessions'][-1]['solves'][1][1] == 2, 'the 4x4 session and its DNF came in')
            time.sleep(0.4)
            check(json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['sessions'][-1]['name'] == 'csTimer main', f"the 3x3 session went to the 3x3: {[(s['name'], len(s['solves'])) for s in json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['sessions']]}")
            open_puzzle(pg, 'm'); pg.goto(site.url + '#prefs'); time.sleep(0.6)
            for root in ('app2', 'app3', 'appM'):
                check(imp(root) == 'Pick a puzzle for at least one session.' and pg.locator(f'#{root} #ctPick').text_content().count('already imported') == 2, f'{root}: a second import finds nothing new')
            # which puzzle each session is for: its scramble type, its name, or a file saved here
            g = pg.evaluate("""() => { const f = (l) => CsTimer.parse(JSON.stringify({...Object.fromEntries(l.map((x, i) => ['session' + (i+1), [[[0, 9000], 'R', '', 1700000000 + i]]])), properties:{sessionData:JSON.stringify(Object.fromEntries(l.map(([name, scrType], i) => [i+1, {name, rank:i+1, opt:scrType ? {scrType} : {}}])))}})).map(x => x.ev);
              return [f([['a','222so'],['1',''],['OH','333'],['2x2',''],['x','333o'],['x','clkwca'],['x','r234w'],['x','sfl'],['3x3 blind','']]), f(CubeLab.events().filter(e => e.id !== 'rmine').map(e => [e.name + ' Session 1', e.cst])).join() === CubeLab.events().filter(e => e.id !== 'rmine').map(e => e.id).join()]; }""")
            check(g == [['2', '3', '333oh', '2', '3', 'clock', 'r24', '', '333bf'], True], f'sessions go to their puzzles: {g}')
            # holding the timer, then leaving the window, drops the hold
            pg.goto(site.url + '#more'); time.sleep(1)
            pg.keyboard.down('Space'); time.sleep(0.5)
            check(pg.locator('#appM .timer.ready').count() == 1, 'holding readies the timer')
            pg.evaluate("() => window.dispatchEvent(new Event('blur'))"); time.sleep(0.2)
            check(pg.locator('#appM .timer.ready').count() == 0, 'leaving the window drops the hold')
            pg.keyboard.up('Space'); time.sleep(0.3)
            check(pg.locator('#appM .timer.running').count() == 0, 'letting go afterwards does not start a solve')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # the header fits on a 320px phone
            c2 = r.context(viewport={'width': 320, 'height': 640}); p2 = r.page(c2, site.url)
            for pz in ['2', '3', 'm']:
                open_puzzle(p2, pz)
                w = p2.evaluate("() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]")
                check(w[0] <= w[1], f'{pz}: no sideways scroll at 320px {w}')
            c2.close()

        def t_consistent():
            """Settings, auto solve, stats and hints read the same on every puzzle."""
            ctx = r.context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = r.page(ctx, site.url); J = pg.evaluate; go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.4)); LIVE = "document.getElementById('app' + (CubeLab.current === 'm' ? 'M' : CubeLab.current))"
            to = lambda ev: (J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev), time.sleep(0.4)); app = lambda ev: '#app' + (ev if ev in '23' else 'M')
            # color neutral is each puzzle's own; the practice card is everyone's
            to('2'); go('#prefs'); J("document.querySelector('#app2 .cnBox').click()"); to('3'); go('#prefs'); check(not pg.locator('#app3 #gCN').is_checked(), 'the 3x3 keeps its own color neutral')
            J("document.querySelector('#app3 #gHideT').click()"); to('2'); go('#prefs'); check(pg.locator('#app2 .cnBox').is_checked() and pg.locator('#app2 #gHideT').is_checked(), 'the 2x2 keeps color neutral and shares Hide the time'); J("document.querySelector('#app2 #gHideT').click(); document.querySelector('#app2 .cnBox').click()")
            card = {}; paste = {'2': "R U2 F' R2 U'", '3': "R U2 F' R2 U' F R' U2 B L2"}
            for ev in ['2', '3', '333oh', '444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', 'fto']:
                to(ev); go('#prefs'); card[ev] = J(f"[...{LIVE}.querySelectorAll('section.view:not([hidden]) .setgroup')][0].innerText.replace(/\\s+/g, ' ')"); check('any key' not in card[ev], f'{ev}: no keyboard hint on touch')
                heads = J(f"[...{LIVE}.querySelectorAll('section.view:not([hidden]) .setgroup')].filter(x => x.offsetParent).map(x => x.querySelector('.glabel').textContent)"); check(heads[0] == 'Practice' and heads[-4:] == ['Appearance', 'Your data', 'Tools', 'About'], f'{ev} cards {heads}')
                i, b, m = ('#pasteIn' + ('3' if ev == '3' else ''), '#pasteGo', '#pasteMsg') if ev in '23' else ('#mPasteIn', '#mPasteGo', '#mPasteMsg'); root = app(ev); J(f"{LIVE}.querySelector('{i}').closest('details').open = true"); time.sleep(0.2)
                box = pg.locator(f'{root} {i}'); eg = paste.get(ev) or box.get_attribute('placeholder'); box.fill('hello'); pg.locator(f'{root} {b}').click(); time.sleep(0.2); check("aren't valid" in pg.locator(f'{root} {m}').inner_text(), f'{ev}: a bad scramble is turned down')
                box.fill(eg); pg.locator(f'{root} {b}').click(); sh = f"[...document.querySelectorAll('{root} .sheet')].find(x => !x.hidden && x.querySelector('.vsteps'))"; pg.wait_for_function(f"() => {{ const s = {sh}; return s && s.querySelectorAll('.vstep').length; }}", timeout=60000); time.sleep(0.5)
                g = J(f"""() => {{ const s = {sh}, q = x => s.querySelector(x), c = [...q('.ctrl').children].filter(x => x.offsetParent).map(x => x.getBoundingClientRect()), top = x => q(x).getBoundingClientRect().top;
                    return {{h:q('h2').textContent, g:q('.gbadge').textContent, scr:q('.vscr code').textContent, now:q('.vnow').innerText, toks:q('.toks').children.length, first:[...s.querySelectorAll('.vstep code')][0].textContent.trim().split(/\\s+/).length, order:top('.vnow') < top('.toks') && top('.toks') < top('.ctrl') && top('.ctrl') < top('.vsteps'),
                      line:Math.max(...c.map(r => r.top)) < Math.min(...c.map(r => r.bottom)), wide:s.scrollWidth > innerWidth}}; }}""")
                check(g['h'] == 'Auto solve' and g['scr'].split() == eg.split() and g['now'].startswith('Step 1 of') and g['toks'] == g['first'] and g['order'] and g['line'] and not g['wide'], f'{ev} auto solve looks different: {g}')
                pg.keyboard.press('Escape'); time.sleep(0.4)
                go('#onelook'); go('#learn'); J(f"[...{LIVE}.querySelectorAll('button')].find(x => x.offsetParent && x.textContent.trim() === 'Guides').click()"); time.sleep(0.3)
                t = J(f"(() => {{ const s = [...{LIVE}.querySelectorAll('.sheet')].find(x => !x.hidden); return [s.querySelector('h2').textContent, s.querySelector('.hguide b, [data-help] b, [data-mhelp] b').textContent]; }})()"); check(t[0].endswith(' guides') and t[1].startswith('A whole solve'), f'{ev} guides {t}'); pg.keyboard.press('Escape'); time.sleep(0.3)
            check(len(set(card.values())) == 1, f'the practice card differs: {card}')
            # the first day: a line in place of an empty chart, then dots in the case table on every puzzle
            J("() => { for (const [k, id] of [['cube-lab-333-v1', 'PLL-T'], ['cube-lab-more-v1', '444-b4ll-1']]) { const d = JSON.parse(localStorage.getItem(k)); d.status = {[id]: 'learned'}; d.lrn = {[id]: [Date.now(), 0]}; const p = id.slice(0, -1); if (k.includes('more')) for (let i = 1; i < 7; i++) d.times['444-b4ll-' + i] = Array(6).fill(1 + i*.6); localStorage.setItem(k, JSON.stringify(d)); } }"); pg.reload(); time.sleep(1.5)
            for ev, id in (('3', '#app3 #sLearn'), ('444', '#lsLearn')): to(ev); go('#stats'); J("s => { document.querySelector(s).open = true; }", id); time.sleep(0.3); check('starts tomorrow' in pg.locator(id).inner_text() and not pg.locator(id + ' .legend').is_visible(), f'{ev}: no empty chart on day one')
            to('444'); go('#timer'); check(pg.locator('#ldTable td .nd').count() >= 5, 'the 4x4 case table has the colored dots'); check(not ctx.errors, str(ctx.errors)); ctx.close()

        def t_same_practice():
            """After a solve or a drill, every puzzle shows the same things the same way, and timing a case never changes its status."""
            ctx = r.context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = r.page(ctx, site.url); J = pg.evaluate; go = lambda h: (J("h => { location.hash = h; }", h), time.sleep(0.5))
            to = lambda ev: (J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev), time.sleep(0.4)); KEY = {'2': 'cll-lab-v1', '3': 'cube-lab-333-v1'}; data = lambda ev: json.loads(J("k => localStorage.getItem(k)", KEY.get(ev, 'cube-lab-more-v1')) or '{}')
            def solve(): pg.keyboard.down('Space'); time.sleep(0.45); pg.keyboard.up('Space'); time.sleep(0.25); pg.keyboard.press('KeyA'); time.sleep(0.5)
            shape = {}
            for ev in ['2', '3', '444', 'minx', 'sq1', 'fto']:
                R, H, S, L, N = ('#tResult', '#tHist', '#tAvg', '#sLast', '#sCount') if ev in '23' else ('#ldResult', '#ldHist', '#ldSum', '#mLast', '#mCount'); root = '#app' + (ev if ev in '23' else 'M') + ' '
                to(ev); go('#timer'); pg.wait_for_function("s => { const e = document.querySelector(s); return e && e.textContent && !e.querySelector('.loading'); }", arg=root + ('#tScr' if ev in '23' else '#ldScr'), timeout=60000)
                solve(); solve(); check(not data(ev).get('status'), f"{ev}: timing a case leaves it New: {data(ev).get('status')}")
                one = J("""([r, h, s]) => { const e = document.querySelector(r), q = x => e.querySelector(x), b = [...e.querySelectorAll('.ractions button')].map(x => x.textContent); return {parts:['.result .dbtn', '.result h3', '.result .status', '.result .rtime .rbig', '.result .alg'].map(x => !!q(x)), avg:/^Case avg \\d+\\.\\d\\d over \\d$/.test(q('.rtime .stats').textContent), b, sum:/^Average \\d+\\.\\d\\d\\W*best \\d+\\.\\d\\d$/.test(document.querySelector(s).textContent), rows:[...document.querySelectorAll(h + ' > div')].map(d => d.querySelector('.num').textContent)}; }""", [root + R, root + H, root + S])
                go('#solve'); pg.wait_for_function("s => { const e = document.querySelector(s); return e && e.textContent && !e.querySelector('.loading'); }", arg=root + ('#sScr' if ev in '23' else '#mScr'), timeout=60000); scr = pg.locator(root + ('#sScr' if ev in '23' else '#mScr')).inner_text().split(); solve()
                last = pg.locator(root + L + ' code').inner_text().split(); check(last == scr, f'{ev}: the last solve shows its scramble: {last} {scr}')
                one['last'] = [b.strip() for b in pg.locator(root + L + ' .lastscr button').all_inner_texts()]; one['count'] = bool(re.match(r'^1 solve\W*mean \d+\.\d\d$', pg.locator(root + N).text_content()))
                row = root + ('#sList [data-sopen]' if ev in '23' else '#mList [data-mopen]'); J("s => document.querySelector(s).click()", row); time.sleep(0.2); one['pen'] = J("s => { const a = document.querySelector(s + ' .sdet .seg').getBoundingClientRect(); return a.width < 200; }", root); one['det'] = [b.strip() for b in pg.locator(root + '.sdet .linkbtn').all_inner_texts()]; shape[ev] = one
                pg.locator(root + L + ' .linkbtn', has_text='Do it again').click(); time.sleep(0.2); check(pg.locator(root + ('#sScr' if ev in '23' else '#mScr')).inner_text().split() == scr, f'{ev}: Do it again puts the scramble back')
            check(all(v == shape['2'] for v in shape.values()) and shape['2']['avg'] and shape['2']['sum'] and shape['2']['count'] and shape['2']['pen'] and shape['2']['last'] == ['Do it again', 'Copy', 'Auto solve'] and shape['2']['b'] == ['OK', '+2', 'DNF', 'Turn in 3D', 'Delete'], f'practice pages differ: {shape}')
            # recent case times stay after a reload on every puzzle
            pg.reload(); time.sleep(1.2)
            for ev, h in (('3', '#app3 #tHist'), ('fto', '#ldHist')): to(ev); go('#timer'); check(pg.locator(h + ' > div').count() == 2, f'{ev}: recent solves are kept')
            check(not ctx.errors, str(ctx.errors)); ctx.close()

        def t_short_phone():
            """The timer is on screen without scrolling on a short phone and a sideways one; every step drill keeps its times and a table; restoring names the puzzles; a whole solve plays from the guide"""
            for w, h in ((375, 667), (390, 664), (390, 760), (844, 390)):
                ctx = r.context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = r.page(ctx, site.url); J = pg.evaluate
                for ev in ('2', '3', '555', '777', 'fto'):
                    J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev)
                    for v in ('timer', 'solve'):
                        J("v => { location.hash = v; }", '#' + v); time.sleep(1); box = "(() => { const t = [...document.querySelectorAll('.timer')].find(x => x.offsetParent).querySelector('.t').getBoundingClientRect(); return [t.top, t.bottom, innerHeight]; })()"
                        t = wait_js(pg, box, lambda t: t[0] >= 0 and t[1] <= t[2]); check(t[0] >= 0 and t[1] <= t[2], f'{w}x{h} {ev} {v}: the time is off screen {t}'); check(J("document.documentElement.scrollWidth <= innerWidth"), f'{w}x{h} {ev} {v} fits')
                check(not ctx.errors, str(ctx.errors)); ctx.close()
            ctx = r.context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = r.page(ctx, site.url); J = pg.evaluate
            J("""() => { const now = Math.round(Date.now()/1000), k = 'cube-lab-more-v1', d = {v:1, ev:'444', events:{}, prefs:{}, act:{}, status:{'fto-fpf-1':'learned'}, times:{}, algt:{'444-b4ll-1':{"R U R' U'":[1, .5]}}, prac:{'444-cen':Array.from({length:30}, (_, i) => [40 - i*.5, now - (30-i)*900, "Rw U"]), '444-edges':[[50, now, "Rw U"]]}}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }"""); pg.reload(); time.sleep(1.2)
            J("CubeLab.go('m', '444')"); J("location.hash = '#timer'"); time.sleep(0.5); pg.locator('#ldKind [data-lk="cen"]').click(); time.sleep(0.4); rows = pg.locator('#ldHist > div'); check(rows.count() == 12, f'12 past times: {rows.count()}'); pg.locator('[data-lhall="1"]').click(); time.sleep(0.2); check(rows.count() == 30, 'all of them'); pg.locator('[data-lhall="0"]').click(); time.sleep(0.2); check(rows.count() == 12, 'and fewer again')
            pg.locator('#ldAll summary').click(); time.sleep(0.3); check(pg.locator('#ldAllTable tbody tr').count() == 2 and '25.50' in pg.locator('#ldAllTable tr.cur').inner_text() and '2 drills' in pg.locator('#ldAllSum').inner_text(), f"every drill: {pg.locator('#ldAllTable').inner_text()}")
            say = J("() => [CubeLab.backupSays({'2':{}, '3':{}, m:CubeLab.dataOf('m')}), CubeLab.backupSays({m:CubeLab.dataOf('m')}), CubeLab.backupSays({'3':{}})]"); check('2x2, 3x3, 4x4 and FTO' in say[0]['ask'] and 'every puzzle' in say[0]['ask'] and '4x4 and FTO' in say[1]['ask'] and '2x2,' not in say[1]['ask'] and 'your 3x3 progress' in say[2]['ask'], f'restore says: {say}')
            for ev in ('3', 'skewb'):
                J("e => e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev); J("location.hash = '#learn'"); time.sleep(0.5); visible(pg, '.gbtn').click(); time.sleep(0.3); visible(pg, '#app3 #hBody [data-help="whole"]' if ev == '3' else '#mhBody [data-mhelp="g-whole"]').click(); time.sleep(0.3); visible(pg, '[data-gwhole]' if ev == '3' else '[data-mwhole]').click()
                pg.wait_for_function("() => [...document.querySelectorAll('.sheet')].some(x => !x.hidden && x.querySelector('.vstep'))", timeout=60000); time.sleep(0.4); pg.keyboard.press('Escape'); time.sleep(0.4)
            check(not ctx.errors, str(ctx.errors)); ctx.close()

        def t_polish_dec():
            # Advanced F2L: the usual way is only there to compare, setups make the position in the picture, keyhole comes first
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            data = json.loads(re.search(r'const AF2L_DATA = (\[.*?\]);\n', open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).group(1)); by = {c['id']: c for c in data}
            pg.evaluate("""([a, b]) => { const k = 'cube-lab-333-v1', d = JSON.parse(localStorage.getItem(k)); d.prefs.af2l = true; d.prefs.multi = true; d.prefs.learnGroup = 'Adv F2L';
                d.custom = {'AF2L-PS1': a}; d.also = {'AF2L-KH1': [b]}; localStorage.setItem(k, JSON.stringify(d)); }""", [by['AF2L-PS1']['alts'][0]['alg'], by['AF2L-KH1']['alts'][0]['alg']])
            pg.reload(); time.sleep(1.5); open_puzzle(pg, '3'); pg.goto(site.url + '#learn'); time.sleep(0.8)
            check('Keyhole 1' in pg.locator('#app3 #nextUp').inner_text(), 'Advanced F2L starts with keyhole')
            for id in ['AF2L-PS1', 'AF2L-KH1', 'AF2L-KH4', 'AF2L-MS1', 'AF2L-EC4', 'AF2L-BS2']:
                pg.goto(site.url + '#case-' + id); time.sleep(0.5); c = by[id]; box = pg.locator('#caseBody')
                check(box.locator('.chead .alg').inner_text().split() == c['alg'].split(), f'{id}: the trick is the alg, even if the usual way was picked before')
                check(box.locator('[data-mine]').count() == 1 and box.locator('[data-also]').count() == 0 and box.locator('[data-ref]').count() == 1, f'{id}: the usual way can only be compared')
                same = pg.evaluate("""([a, want]) => { const C = CubeLab.cube3, s = C.apply(C.solved(), a), g = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51],[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
                    return g.every(l => (l.some(i => s[i] === 'U') && l.some(i => want[i] === 'U')) || l.every(i => s[i] === want[i])); }""", [box.locator('.setup code').inner_text(), c['state']])
                check(same, f'{id}: the setup makes the position in the picture')
            pg.goto(site.url + '#case-AF2L-PS1'); time.sleep(0.5); pg.locator('#cus3').fill(by['AF2L-PS1']['alts'][0]['alg']); visible(pg, '#caseBody [data-act="savealg"]').click(); time.sleep(0.2)
            check("doesn't beat" in pg.locator('#cusMsg').inner_text(), 'typing the usual way is turned down')
            check(not ctx.errors, str(ctx.errors)); ctx.close()
            # while the 3D library loads, a gray cube holds its place; the scramble lines and step pickers fit a phone; no keyboard hints on touch
            ctx = r.context(viewport={'width': 375, 'height': 667}, has_touch=True, is_mobile=True, service_workers='block'); held = []
            ctx.route('**/vendor/three*', lambda rt: held.append(rt)); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#learn'); time.sleep(0.6)
            visible(pg, '#app3 [data-v3]').click(); time.sleep(0.6)
            check(pg.locator('#app3 #vStage .sk3d polygon').count() == 27 and pg.locator('#app3 #vPlay').is_disabled(), 'a gray 3x3 while 3D loads'); h = pg.evaluate("document.querySelector('#app3 #vStage').getBoundingClientRect().height")
            for rt in held: rt.continue_()
            pg.wait_for_function("() => document.querySelector('#app3 #vStage canvas') && !document.querySelector('#app3 #vStage .sk3d')", timeout=20000)
            check(abs(pg.evaluate("document.querySelector('#app3 #vStage').getBoundingClientRect().height") - h) < 1 and pg.locator('#app3 #vPlay').is_enabled(), 'then the real one, in the same place')
            pg.locator('#app3 #vClose').click(); time.sleep(0.4); pg.goto(site.url + '#cards'); time.sleep(0.5); pg.locator('#app3 button:visible', has_text='Pick the case').click(); time.sleep(0.3)
            check('press space' not in pg.locator('#app3 #rdStage').inner_text(), 'no keyboard hint on a touch screen')
            open_puzzle(pg, 'm'); pick(pg, 'minx'); pg.wait_for_function("() => document.querySelectorAll('#mScr .ml').length === 7", timeout=20000)
            check(pg.evaluate("[...document.querySelectorAll('#mScr .ml')].every(l => new Set([...l.querySelectorAll('.mv')].map(m => Math.round(m.getBoundingClientRect().top))).size === 1 && l.getBoundingClientRect().right < innerWidth)"), 'each Megaminx line fits on one line')
            pick(pg, 'sq1'); pg.wait_for_function("() => /^\\(/.test(document.querySelector('#mScr').textContent)", timeout=20000); check(pg.evaluate("[...document.querySelectorAll('#mScr .mv')].slice(1).every(m => m.textContent !== '/')"), 'a slash stays with its turn')
            pick(pg, 'fto'); pg.evaluate("location.hash = '#timer'"); time.sleep(1); check(pg.evaluate("(() => { const k = document.querySelector('#ldKind'); return k.offsetHeight < 100 && [...k.children].every(b => b.getBoundingClientRect().right <= innerWidth); })()"), 'every step choice is on screen, in two lines at most')
            check(not ctx.errors, str(ctx.errors)); ctx.close()

        def t_adv_f2l():
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_af2l.js')], capture_output=True, text=True, check=True).stdout)
            check(out['n'] == 45 and out['coll'] == 40 and out['wv'] == 27 and not out['bad'], f"Advanced F2L, COLL and WV: {out}")
            named = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_autosolve.js')], capture_output=True, text=True, check=True).stdout)
            check(not named, f'solve viewer names the wrong cross color: {named}')
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            check(pg.locator('#app3 [data-g="Adv F2L"]').count() == 0, 'Advanced F2L should be hidden until it is turned on')
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gAF').check(); time.sleep(0.4)
            pg.goto(site.url + '#learn'); time.sleep(0.8); visible(pg, '#learnGroup [data-g="Adv F2L"], #groups [data-g="Adv F2L"]').click(); time.sleep(0.8)
            check(pg.locator('#app3 #learnSets .case').count() == 45, 'all 45 Advanced F2L examples show on Learn')
            time.sleep(0.6); txt = pg.locator('#app3 #learnSets').text_content()
            check('When:' in txt and 'How:' in txt and 'Saves 10 turns' in txt, f'sets explain when and how, cases say what they save: {txt[:400]}')
            # Drill, alg only: the setup from solved plus the trick line always ends with the right slots solved
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.tKind = 'alg'; d.prefs.tG = ['Adv F2L']; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(1.5)
            seen = set()
            for _ in range(25):
                pg.wait_for_function("() => (document.querySelector('#app3 #tHold code')||{}).textContent", timeout=20000)
                setup = pg.evaluate("document.querySelector('#app3 #tScr').textContent.trim()"); alg = pg.evaluate("document.querySelector('#app3 #tHold code').textContent.trim()")
                res = pg.evaluate("""([a, b]) => { const H = 'URFDLB', s = CubeLab.cube3.apply(CubeLab.cube3.apply(CubeLab.cube3.solved(), a), b);
                    const ok = l => l.every(i => s[i] === H[Math.floor(i/9)]), slots = [[12,15,23,26,29],[21,24,27,41,44],[14,17,35,48,51],[33,39,42,50,53]].filter(ok).length;
                    const before = CubeLab.cube3.apply(CubeLab.cube3.solved(), a), bslots = [[12,15,23,26,29],[21,24,27,41,44],[14,17,35,48,51],[33,39,42,50,53]].filter(l => l.every(i => before[i] === H[Math.floor(i/9)])).length;
                    return {cross: ok([16,25,28,30,32,34,43,52,31]), slots, bslots}; }""", [setup, alg])
                check(res['cross'] and res['slots'] >= 3 and res['bslots'] < res['slots'], f'Drill setup {setup!r} then {alg!r} should finish F2L: {res}')
                seen.add(alg); pg.keyboard.press('n'); time.sleep(0.3)
            check(len(seen) >= 10, f'the Drill should move through different examples: {len(seen)}')
            # COLL, Winter Variation and Summer Variation: off until turned on, then every Drill setup plus its alg finishes the case
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gCOLL').check(); visible(pg, '#gWV').check(); visible(pg, '#gSV').check(); time.sleep(0.4)
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            for g, n in [('COLL', 40), ('WV', 27), ('SV', 27)]:
                visible(pg, f'#learnGroup [data-g="{g}"], #groups [data-g="{g}"]').click(); time.sleep(0.8)
                check(pg.locator('#app3 #learnSets .case').count() == n, f'{g} shows all {n} cases on Learn')
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.tKind = 'alg'; d.prefs.tG = ['COLL', 'WV', 'SV']; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(1.5)
            for _ in range(20):
                pg.wait_for_function("() => (document.querySelector('#app3 #tHold code')||{}).textContent", timeout=20000)
                setup = pg.evaluate("document.querySelector('#app3 #tScr').textContent.trim()"); alg = pg.evaluate("document.querySelector('#app3 #tHold code').textContent.trim()")
                done = pg.evaluate("""([a, b]) => { const H = 'URFDLB', s = CubeLab.cube3.apply(CubeLab.cube3.apply(CubeLab.cube3.solved(), a), b), ok = i => s[i] === H[Math.floor(i/9)];
                    return [27,28,29,30,31,32,33,34,35].every(ok) && [1,2,4,5].every(f => [3,4,5,6,7,8].every(k => ok(f*9+k))) && [0,2,6,8].every(i => s[i] === 'U'); }""", [setup, alg])
                check(done, f'COLL/WV/SV drill: {setup!r} then {alg!r} should leave F2L done and every top corner yellow up')
                pg.keyboard.press('n'); time.sleep(0.3)
            # X-cross switch in the Cross drill
            pg.goto(site.url + '#timer'); time.sleep(0.8); visible(pg, '[data-tp="cross"]').click(); time.sleep(0.6); visible(pg, '#crKind [data-ck="x"]').click()
            pg.wait_for_function("() => { const e = document.querySelector('#app3 #tScr'); return e && !e.querySelector('.loading') && e.textContent.trim().length > 5; }", timeout=60000)
            check(not pg.locator('#app3 #crLevel').is_visible(), 'move-count chips hide in X-cross')
            pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.6); pg.keyboard.down('Space'); pg.keyboard.up('Space'); time.sleep(1.2)
            pg.wait_for_function("() => /pair/.test((document.querySelector('#app3 #tResult')||{}).textContent || '')", timeout=10000)
            res = pg.locator('#app3 #tResult').text_content()
            check('X-cross' in res and 'pair' in res, f'X-cross result shows the best X-cross and its pair: {res[:200]}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_2x2_sets():
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_2x2sets.js')], capture_output=True, text=True, check=True).stdout)
            check(out['n'] == {'TCLL+': 43, 'TCLL-': 43, 'LEG-1': 43} and not out['bad'], f'2x2 extra sets: {out}')
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '2')
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            check(pg.locator('#app2 [data-g="TCLL+"]').count() == 0, 'TCLL is hidden until it is turned on')
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gTCLL').check(); visible(pg, '#gLEG').check(); time.sleep(0.4)
            pg.goto(site.url + '#learn'); time.sleep(0.8)
            for g in ['TCLL+', 'TCLL-', 'LEG-1']:
                visible(pg, f'#app2 #groups [data-g="{g}"], #app2 #learnGroup [data-g="{g}"]').click(); time.sleep(0.6)
                check(pg.locator('#app2 #learnSets .case').count() == 43, f'{g} shows 43 cases')
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cll-lab-v1')); d.prefs.tKind = 'alg'; d.prefs.tG = ['TCLL+','TCLL-']; d.prefs.tSel = []; localStorage.setItem('cll-lab-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(1.5)
            names = set()
            for _ in range(8):
                pg.wait_for_function("() => /TCLL/.test((document.querySelector('#app2 #tHold')||{}).textContent || '')", timeout=20000)
                names.add(pg.evaluate("document.querySelector('#app2 #tHold').textContent.split('then')[0]")); pg.keyboard.press('n'); time.sleep(0.3)
            check(len(names) >= 4, f'the Drill moves through TCLL cases: {names}')
            # turning a set off hides it again but keeps progress
            pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gLEG').uncheck(); time.sleep(0.4); pg.goto(site.url + '#learn'); time.sleep(0.6)
            check(pg.locator('#app2 [data-g="LEG-1"]').count() == 0, 'LEG-1 hides again when turned off')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_smartcube():
            # Smart cubes (Beta), against a pretend cube that speaks the real Bluetooth protocols (tests/fakecube.js)
            fake = open(os.path.join(ROOT, 'tests', 'fakecube.js')).read()
            st = lambda pg: pg.evaluate("() => CubeLab.smartCube.state && CubeLab.smartCube.state.join('')")
            AFTER_R = 'UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB'   # the standard facelet order after R
            def connect(pg, host):
                visible(pg, f'#{host} [data-sc="on"]').click()
                pg.wait_for_function(f"() => !!document.querySelector('#app3 #{host} .cbdot.on')", timeout=15000)
            # adverts carry the cube's address on Windows and macOS: the tests pretend to be Windows unless they say otherwise
            fake = "window.__fakeCube = Object.assign({platform:'Windows'}, window.__fakeCube || {});" + fake
            # every protocol: connect, read the solved cube, follow turns, recover dropped messages where the cube repeats them
            ONE = lambda pg, a: pg.evaluate("a => CubeLab.cube3.apply(CubeLab.cube3.solved(), a).join('')", a)
            for kind, name, mac, extra, bat in [('gan2', 'GAN-i3-AB12', 'AB:12:34:56:78:9A', '', '77%'), ('gan3', 'GANicV2_1234', 'AB:12:34:56:78:9A', '', '77%'), ('gan4', 'GAN12uiM_77', 'AB:12:34:56:78:9A', '', '77%'),
                                                 ('gan2', 'AiCube_88', 'AB:12:34:56:78:9A', '', '77%'), ('qiyi', 'QY-QYSC-S-2513', 'CC:A3:00:00:25:13', '', '88%'),
                                                 ('moyu32', 'WCU_MY32_1A2B', 'CF:30:16:00:1A:2B', ', adv:false', '71%'), ('giiker', 'GiC10293', '', '', '66%'), ('giiker', 'GiS20394', '', ', enc:true', '66%')]:
                ctx = r.context()
                ctx.add_init_script(f"window.__fakeCube = {{kind:'{kind}', name:'{name}', mac:'{mac}', adv:true{extra}}};" + fake)
                pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5)
                set_entry(pg, site.url, 'cube')
                connect(pg, 'sCube')
                check(st(pg) == 'U'*9 + 'R'*9 + 'F'*9 + 'D'*9 + 'L'*9 + 'B'*9, f'{name}: the cube starts solved')
                pg.evaluate("() => __fakeCube.turn('R', 100)"); time.sleep(0.4)
                check(st(pg) == AFTER_R, f'{name}: one R turn matches the standard facelets ({st(pg)})')
                pg.evaluate("() => __fakeCube.turn(\"U F' D2 L\", 100)"); time.sleep(0.6)
                check(st(pg) == ONE(pg, "R U F' D2 L"), f'{name}: more turns stay in step')
                check(bat in pg.locator('#app3 #sCube').inner_text(), f'{name}: battery shows')
                if kind in ('qiyi', 'moyu32'):
                    # two lost messages: the next one repeats them, so nothing is missed
                    pg.evaluate("() => { __fakeCube.drop = 2; return __fakeCube.turn(\"B R' U\", 100); }"); time.sleep(0.6)
                    check(st(pg) == ONE(pg, "R U F' D2 L B R' U"), f'{name}: dropped messages are recovered')
                if kind == 'qiyi':
                    acks = pg.evaluate("() => __fakeCube.dev().acks")
                    check(acks and acks[0][0] == 2 and any(a[0] == 3 for a in acks), f'QiYi gets acknowledgements that repeat the opcode and time: {acks[:3]}')
                check(not ctx.errors, f'{name} page errors: {ctx.errors}'); ctx.close()
            # the link drops: the page reconnects on its own and carries on
            ctx = r.context(); ctx.add_init_script(fake); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5)
            set_entry(pg, site.url, 'cube'); connect(pg, 'sCube')
            pg.evaluate("() => __fakeCube.turn('R U', 100)"); time.sleep(0.3)
            pg.evaluate("() => __fakeCube.lose()"); time.sleep(0.2)
            check('Reconnecting' in pg.locator('#app3 #sCube').inner_text(), 'a dropped link says it is reconnecting')
            pg.wait_for_function("() => !!document.querySelector('#app3 #sCube .cbdot.on') && !/Reconnecting/.test(document.querySelector('#app3 #sCube').textContent)", timeout=8000)
            check(pg.evaluate("() => CubeLab.smartCube.connected"), 'and it comes back on its own')
            # cube check: R U R' U' then back passes and offers a report that it works; the wrong turns fail and offer a problem report
            visible(pg, '#sCube [data-sc="solved"]').click(); time.sleep(0.2)
            visible(pg, '#sCube [data-sc="check"]').click(); time.sleep(0.2)
            pg.evaluate("() => __fakeCube.turn(\"R U R' U'\", 100)"); time.sleep(0.5)
            check('step 2 of 2' in pg.locator('#app3 #sCube').inner_text(), 'the check moves on after R U R\' U\'')
            pg.evaluate("() => __fakeCube.turn(\"U R U' R'\", 100)"); time.sleep(2)
            txt = pg.locator('#app3 #sCube').inner_text(); href = pg.locator('#app3 #sCube a[data-sc="gh"]').get_attribute('href')
            check('passed' in txt and href.startswith('https://github.com/BennettGarfinkel/cube-lab/issues/new?title=Smart%20cube%20works'), f'the check passes and links a report: {txt[:200]} {href[:120]}')
            body = pg.evaluate("h => new URL(h).searchParams.get('body')", href)
            check('GANicV2_1234 (GAN, GAN Gen3)' in body and 'Log:' in body and 'AB:12:34:56:xx:xx' in body and '78:9A' not in body, f'the report has the cube, protocol and log, and hides half the address: {body[:300]}')
            visible(pg, '#sCube [data-sc="ckagain"]').click(); time.sleep(0.2)
            pg.evaluate("() => __fakeCube.turn(\"R U R U\", 100)"); time.sleep(0.5)
            check('instead of' in pg.locator('#app3 #sCube').inner_text() and pg.locator('#app3 #sCube a[data-sc="gh"]').get_attribute('href').find('Smart%20cube%20problem') > 0, 'wrong turns fail the check and offer a problem report')
            visible(pg, '#sCube [data-sc="ckoff"]').click(); time.sleep(0.2)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # Chrome on Linux and ChromeOS can't read the address from the cube: the page asks before connecting, then remembers it
            ctx = r.context(); ctx.add_init_script("window.__fakeCube = {platform:'Linux'};" + fake)
            pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5)
            set_entry(pg, site.url, 'cube'); visible(pg, '#sCube [data-sc="on"]').click()
            pg.wait_for_selector('#app3 #sCube .cbmac input', timeout=8000)
            pg.locator('#app3 #sCube .cbmac input').fill('ab:12:34:56:78:9a'); visible(pg, '#sCube [data-sc="mac"]').click()
            pg.wait_for_function("() => !!document.querySelector('#app3 #sCube .cbdot.on')", timeout=8000)
            pg.evaluate("() => __fakeCube.turn('R', 100)")
            try: pg.wait_for_function("() => (JSON.parse(localStorage.getItem('cube-lab-macs')) || {})['GANicV2_1234'] === 'AB:12:34:56:78:9A'", timeout=5000); ok = True
            except Exception: ok = False
            check(ok, f"the typed address works and is remembered: {pg.evaluate('localStorage.getItem(\"cube-lab-macs\")')} {pg.locator('#app3 #sCube').inner_text()[:200]}")
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # a cube Cube Lab can't talk to: the message comes with a report button carrying the log
            ctx = r.context(); ctx.add_init_script("window.__fakeCube = {kind:'gan3', name:'GAN-Mystery9', svc:'0000fff0-0000-1000-8000-00805f9b34fb', mac:'AB:12:34:56:78:9A', adv:true};" + fake)
            pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5)
            set_entry(pg, site.url, 'cube'); visible(pg, '#sCube [data-sc="on"]').click(); time.sleep(1.5)
            txt = pg.locator('#app3 #sCube').inner_text()
            check("isn't one Cube Lab can talk to" in txt and pg.locator('#app3 #sCube a[data-sc="gh"]').count() == 1, f'an unknown cube offers a report: {txt[:300]}')
            ctx.close()
            # a full solve in Cube mode: follow the scramble, the first turn starts the clock, solved stops it, splits and a replay
            SOL = "F2 R U R' R U R' U R U2 R' R U R' U' R' F R2 U' R' U' R U R' F'"   # cross, F2L pair, Sune, T perm
            ctx = r.context(); ctx.add_init_script(fake); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            SOL2 = "F2 R U R' R U R' U' R' F R2 U' R' U' R U R' F'"   # cross, pair, then straight to a T perm: an OLL skip
            inv = "s => s.trim().split(/\\s+/).reverse().map(t => t.endsWith(\"'\") ? t[0] : t.endsWith('2') ? t : t + \"'\").join(' ')"
            scr, scr2 = pg.evaluate(inv, SOL), pg.evaluate(inv, SOL2)
            pg.evaluate("([a, b]) => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')), t = Math.round(Date.now()/1000); d.sessions = [{id:'s1', name:'Session 1', solves:[[31000, 0, t - 90, b], [30000, 0, t - 60, a]]}]; d.cur = 's1'; d.prefs.entry = 'cube'; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }", [scr, scr2])
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#solve'); time.sleep(2)
            connect(pg, 'sCube')
            visible(pg, '#sList [data-sopen="1"]').click(); time.sleep(0.3); visible(pg, '#sList [data-sredo="1"]').click(); time.sleep(0.4)
            pg.evaluate("s => __fakeCube.turn(s.split(' ').slice(0, 3).join(' '), 90)", scr); time.sleep(0.5)
            check(pg.locator('#app3 #sScr .cbscr .done').count() >= 2, 'the scramble checks off turns as they are done')
            pg.evaluate("() => __fakeCube.turn(\"D\", 90)"); time.sleep(0.4)
            check('Undo' in pg.locator('#app3 #sCubeProg').inner_text() and "D'" in pg.locator('#app3 #sCubeProg').inner_text(), f"a wrong turn shows how to undo it: {pg.locator('#app3 #sCubeProg').inner_text()}")
            pg.evaluate("() => __fakeCube.turn(\"D'\", 90)"); time.sleep(0.3)
            pg.evaluate("s => __fakeCube.turn(s.split(' ').slice(3).join(' '), 90)", scr); time.sleep(0.6)
            check(pg.locator('#app3 #sBox.ready').count() == 1, 'scrambled: the timer is ready for the first turn')
            pg.evaluate("s => __fakeCube.turn(s, 150)", SOL); time.sleep(1.2)
            so = json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['sessions'][0]['solves']
            x = so[-1]; nq = sum(2 if t.endswith('2') else 1 for t in SOL.split())
            check(len(so) == 3 and abs(x[0] - (nq - 1) * 150) <= 20, f'solved stops the clock at the right time: {x[:2]} want {(nq-1)*150}')
            check(isinstance(x[4], list) and len(x[4]) == 3 and x[4][0] < x[4][1] < x[4][2] < x[0], f'splits filled in: {x[4:]}')
            check((len(x) < 6 or not x[5]), f'no skips: {x}')
            # (turn k ends at (k-1) x 150 ms: cross after 2 quarter turns, F2L after 5, OLL after 13)
            check(x[4] == [150, 150 * 4, 150 * 12], f'split times {x[4]}')
            visible(pg, '#sList [data-sopen="2"]').click(); time.sleep(0.3)
            visible(pg, '#sList [data-sreplay="2"]').click(); time.sleep(0.6)
            steps = pg.evaluate("[...document.querySelectorAll('#app3 #vSteps .vstep b')].map(b => b.textContent)")
            check(len(steps) == 4 and steps[0].startswith('Cross') and 'TPS' in steps[3], f'replay shows each step with its time and TPS: {steps}')
            pg.keyboard.press('Escape'); time.sleep(0.3)
            # straight from F2L to PLL marks the OLL skip on its own
            visible(pg, '#sList [data-sopen="0"]').click(); time.sleep(0.3); visible(pg, '#sList [data-sredo="0"]').click(); time.sleep(0.4)
            # held another way this time (green on top): the scramble is still followed and still counts
            HOLD = "{U:'F', F:'D', D:'B', B:'U', R:'R', L:'L'}"
            pg.evaluate(f"s => __fakeCube.turnHeld(s.split(' ').slice(0, 6).join(' '), 90, {HOLD})", scr2); time.sleep(0.5)
            check(pg.locator('#app3 #sScr .cbscr .done').count() >= 5, f"a scramble done holding the cube another way is checked off: {pg.locator('#app3 #sScr').inner_text()}")
            pg.evaluate(f"s => __fakeCube.turnHeld(s.split(' ').slice(6).join(' '), 90, {HOLD})", scr2); time.sleep(0.6)
            check(pg.locator('#app3 #sBox.ready').count() == 1, 'and it is ready for the first turn')
            pg.evaluate(f"s => __fakeCube.turnHeld(s, 150, {HOLD})", SOL2); time.sleep(1.2)
            x2 = json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['sessions'][0]['solves'][-1]
            check(len(x2) >= 6 and x2[5] == 4 and x2[4][1] == x2[4][2], f'OLL skip found: {x2[4:]}')
            # the AES-128 inside matches the FIPS-197 test vector, and QiYi's checksum matches CRC-16/MODBUS
            aes = pg.evaluate("""() => { const A = SmartCube._t.AES, hx = a => Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
              const w = A.expand(Uint8Array.from({length:16}, (_, i) => i)), pt = Uint8Array.from({length:16}, (_, i) => i * 17), ct = A.encBlock(w, pt);
              return [hx(ct), hx(A.decBlock(w, ct)) === hx(pt), SmartCube._t.crc16(new TextEncoder().encode('123456789')).toString(16)]; }""")
            check(aes == ['69c4e0d86a7b0430d8cdb78070b4c55a', True, '4b37'], f'AES and CRC: {aes}')
            # the replays survive a backup
            code = pg.evaluate('CubeLab.backupCode()')
            c2 = r.context(); p2 = r.page(c2, site.url)
            p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code)
            p2.wait_for_function("() => !!(JSON.parse(localStorage.getItem('cube-lab-333-v1') || '{}').rp)", timeout=8000)
            rp1, rp2 = json.loads(pg.evaluate("JSON.stringify(Object.keys(CubeLab.smartCube && JSON.parse(localStorage.getItem('cube-lab-333-v1')).rp || {}))")), list(json.loads(p2.evaluate("localStorage.getItem('cube-lab-333-v1')")).get('rp', {}).keys())
            check(len(rp2) == 2 and sorted(rp1) == sorted(rp2), f'backup keeps the replays: {rp1} {rp2}')
            c2.close()
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # Drill, Alg only: the setup on the cube readies the clock, the first turn starts it, done stops it
            ctx = r.context(); ctx.add_init_script("window.__fakeCube = {kind:'qiyi', name:'QY-QYSC-S-2513', mac:'CC:A3:00:00:25:13', adv:false};" + fake)
            pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.evaluate("() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.tKind = 'alg'; d.prefs.tG = ['PLL']; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }")
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(2)
            connect(pg, 'tCube')
            pg.wait_for_function("() => (document.querySelector('#app3 #tHold code')||{}).textContent", timeout=20000)
            setup = pg.evaluate("document.querySelector('#app3 #tScr').textContent.trim()"); alg = pg.evaluate("document.querySelector('#app3 #tHold code').textContent.trim()")
            nset = len(pg.evaluate("s => __fakeCube.held(s)", setup).split())
            pg.evaluate("s => __fakeCube.turnHeld(s, 80)", setup); time.sleep(0.3 + 0.08 * nset)
            check(pg.locator('#app3 #tBox.ready').count() == 1 and pg.locator('#app3 #tBox.running').count() == 0, f'the case on the cube readies the clock without starting it (setup {setup})')
            time.sleep(0.5); nalg = pg.evaluate("s => { const h = __fakeCube.hold, n = __fakeCube.held(s).split(' ').length; __fakeCube.hold = h; return n; }", alg)
            pg.evaluate("s => __fakeCube.turnHeld(s, 110, __fakeCube.hold)", alg); time.sleep(0.5 + 0.11 * nalg)
            res = pg.locator('#app3 #tResult').inner_text()
            check(pg.locator('#app3 #tBox.running').count() == 0 and 'EXECUTION' in res.upper(), f'doing the alg stops it and shows execution ({alg}): {res[:300]!r}')
            got = json.loads(pg.evaluate("localStorage.getItem('cube-lab-333-v1')"))['times']
            nq = len(pg.evaluate("s => __fakeCube.held(s)", alg).split())
            check(any(abs(v - (nq - 1) * 0.11) < 0.03 for t in got.values() for v in t), f'the time runs from the first turn to the last ({(nq-1)*0.11:.2f}s): {got}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # a QiYi cube whose address isn't the usual one: the page asks, and the right address gets it talking
            ctx = r.context(); ctx.add_init_script("window.__fakeCube = {kind:'qiyi', name:'QY-QYSC-S-9999', mac:'CC:A3:00:00:25:13', adv:false};" + fake)
            pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1.5)
            set_entry(pg, site.url, 'cube'); visible(pg, '#sCube [data-sc="on"]').click()
            pg.wait_for_selector('#app3 #sCube .cbmac input', timeout=12000)
            pg.locator('#app3 #sCube .cbmac input').fill('CC:A3:00:00:25:13'); visible(pg, '#sCube [data-sc="mac"]').click()
            pg.wait_for_function("() => !!document.querySelector('#app3 #sCube .cbdot.on')", timeout=8000)
            check(pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-macs'))['QY-QYSC-S-9999']") == 'CC:A3:00:00:25:13', 'the address is remembered for next time')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # no smart cube: Hide takes the panel off the Case timer, it stays off, and Settings brings it back
            ctx = r.context(); ctx.add_init_script("window.__fakeCube = {kind:'qiyi', name:'QY-QYSC-S-2513', mac:'CC:A3:00:00:25:13', adv:false};" + fake)
            pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#timer'); time.sleep(1.5)
            check(pg.locator('#app3 #tCube:visible').count() == 1, 'the smart cube panel shows on the Case timer')
            pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.8)
            check(pg.locator('#app3 #tBox.running').count() == 1 and pg.locator('#app3 #tCube:visible').count() == 0, 'the panel is out of the way while timing')
            pg.keyboard.press('a'); time.sleep(0.4)
            check(pg.locator('#app3 #tCube:visible').count() == 1, 'and back once the timer stops')
            visible(pg, '#tCube [data-sc="hide"]').click(); time.sleep(0.3)
            check(pg.locator('#app3 #tCube:visible').count() == 0, 'Hide takes the smart cube panel away')
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(1)
            check(pg.locator('#app3 #tCube:visible').count() == 0, 'and it stays hidden')
            pg.goto(site.url + '#prefs'); time.sleep(0.6); visible(pg, '#app3 #gSC').check(); time.sleep(0.3); pg.goto(site.url + '#timer'); time.sleep(0.8)
            check(pg.locator('#app3 #tCube:visible').count() == 1, 'Show the smart cube panel brings it back')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # no Bluetooth (Safari on iPhone): no Cube choice, nothing extra on the page
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#solve'); time.sleep(1)
            pg.goto(site.url + '#prefs'); time.sleep(0.6)
            check(pg.locator('#app3 #gEntry [data-en="cube"]').count() == 0 and pg.locator('#app3 #gSCRow:visible').count() == 0, 'no Bluetooth, no Smart cube choice'); pg.goto(site.url + '#solve'); time.sleep(0.6)
            check( pg.locator('#app3 #sCube:visible').count() == 0, 'no Bluetooth, no Cube mode')
            ctx.close()

        def t_case_typed():
            ctx = r.context(); pg = r.page(ctx, site.url)
            open_puzzle(pg, '2'); open_puzzle(pg, '3')
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.tKind = 'alg'; d.prefs.tG = ['PLL']; localStorage.setItem(k, JSON.stringify(d)); }", ST3)
            pg.reload(); time.sleep(1.2)
            check(pg.locator('#app3 .vhead [data-en]').count() == 0, 'no time entry switch on the Solve header')
            for pz, key in (('3', ST3), ('2', ST2)):
                open_puzzle(pg, pz); set_entry(pg, site.url, 'type', '#timer'); time.sleep(1.5)
                check(pg.locator(f'#app{pz} #tBox:visible').count() == 0 and pg.locator(f'#app{pz} #tTypeBox:visible').count() == 1, f'{pz}: Type swaps the timer for a box')
                pg.wait_for_function(f"() => {{ const e = document.querySelector('#app{pz} #tScr'); return e && e.textContent.trim() && !e.querySelector('.loading'); }}", timeout=20000)
                box = visible(pg, '#tTypeBox input')
                box.fill('123'); box.press('Enter'); time.sleep(0.4)
                box.fill('2.5+'); box.press('Enter'); time.sleep(0.4)
                box.fill('DNF 3'); box.press('Enter'); time.sleep(0.4)
                box.fill('abc'); box.press('Enter'); time.sleep(0.4)
                check("isn't a time" in pg.locator(f'#app{pz} #tTypeMsg').inner_text(), f'{pz}: a bad time is refused')
                time.sleep(0.6); d = json.loads(pg.evaluate(f"localStorage.getItem('{key}')"))
                vals = [v for t in d['times'].values() for v in t]
                check(1.23 in vals and 4.5 in vals and 3.0 not in vals, f'{pz}: typed times count, +2 adds 2, DNF stays out: {vals}')
                check(sum(c.get('d', 0) for c in d['cstat'].values()) == 1, f'{pz}: the DNF is counted')
                pg.keyboard.press('Space'); time.sleep(0.4)
                check(pg.locator(f'#app{pz} #tBox.running').count() == 0, f'{pz}: space does not start a hidden timer')
            set_entry(pg, site.url, 'split', '#solve')
            check(pg.locator('#app2 #sEntryChip').inner_text() == 'Splits', 'Solve shows which way times are recorded')
            visible(pg, '#sEntryChip').click(); time.sleep(0.6)
            check(pg.locator('#app2 #gEntry:visible').count() == 1, 'tapping it opens that setting')
            set_entry(pg, site.url, 'timer', '#timer'); time.sleep(0.6)
            check(pg.locator('#app2 #tBox:visible').count() == 1, 'Timer brings the clock back')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_learn_next3():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = Object.assign(d.status||{}, {'PLL-Jb':'learned','PLL-T':'learned'}); localStorage.setItem(k, JSON.stringify(d)); }", ST3)
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#learn'); time.sleep(0.8); visible(pg, '#groups [data-g="PLL"]').click(); time.sleep(1)
            rows = pg.locator('#app3 #nextUp .nxrow'); txt = pg.locator('#app3 #nextUp').inner_text()
            check(rows.count() == 3, f'3 cases to learn next, got {rows.count()}')
            check('F perm' in rows.nth(0).inner_text() and 'Mostly your T perm, common' in rows.nth(0).inner_text(), f'common, and almost all T perm: {txt[:200]}')
            check('Uses your Jb' in rows.nth(1).inner_text() + rows.nth(2).inner_text(), f'then cases built from an alg you know: {txt[:500]}')
            visible(pg, '#groups [data-g="OLL"]').click(); time.sleep(0.8)
            check('1 in 54 solves' in pg.locator('#app3 #nextUp').inner_text(), 'OLL frequencies')
            # with 2-look known, equally common PLLs are ordered by how much they help the algs you have (Gc most)
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {}; for (const x of [21,22,23,24,25,26,27].map(i=>'OLL-'+i).concat(['T','Y','Ua','Ub','H','Z'].map(x=>'PLL-'+x))) d.status[x] = 'learned'; localStorage.setItem(k, JSON.stringify(d)); }", ST3)
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#learn'); time.sleep(0.8); visible(pg, '#groups [data-g="PLL"]').click(); time.sleep(0.8)
            check('F perm' in rows.nth(0).inner_text() and 'Gc perm' in rows.nth(1).inner_text(), f'F perm (almost T perm), then the most helpful PLL: {rows.nth(0).inner_text()[:80]} {rows.nth(1).inner_text()[:80]}')
            # Bowtie is linked to the 2x2's OLL L, whose alg is other moves (the start of Y perm). Learning Bowtie doesn't mean knowing those,
            # unless that 2x2 case has been timed. Both sides are checked, and T (linked to a case with Shoelaces' moves)
            def y_reason(st3, st2, t2):
                pg.goto(site.url + '#prefs'); time.sleep(0.4)
                pg.evaluate("ks => { const L = {}; for (const [k, ids, times] of ks){ const d = JSON.parse(localStorage.getItem(k) || '{}'); d.status = {}; d.times = times; for (const x of ids) d.status[x] = 'learned'; L[k] = JSON.stringify(d); } addEventListener('pagehide', () => { for (const k in L) localStorage.setItem(k, L[k]); }); }", [[ST3, st3, {}], [ST2, st2, t2]])
                pg.reload(); time.sleep(1.5); pg.goto(site.url + '#learn'); time.sleep(0.6); visible(pg, '#groups [data-g="PLL"]').click(); time.sleep(0.8)
                return pg.evaluate("(document.querySelector('#app3 .case[data-id=\"PLL-Y\"] .apin') || {}).textContent || ''"), pg.locator('#app3 #nextUp').inner_text()
            card, nx = y_reason(['OLL-25', 'OLL-33', 'OLL-37'], [], {})
            check(card == 'Has Shoelaces' and 'Uses your Shoelaces, common' in nx, f'a linked 2x2 status is not a known alg: {card!r} {nx[:200]}')
            card, nx = y_reason(['OLL-24', 'OLL-25'], [], {})
            check(card == '' and 'Uses your' not in nx, f'nor for T and L with Shoelaces not learned: {card!r} {nx[:200]}')
            card, nx = y_reason(['OLL-33'], ['ORT-OLL-7'], {'ORT-OLL-7': [1.5, 1.4]})
            check(card == 'Has 2x2 OLL L and Shoelaces' and 'Uses your 2x2 OLL L and Shoelaces' in nx, f'one timed on the 2x2 is, and says 2x2: {card!r} {nx[:200]}')
            pg.goto(site.url + '#case-PLL-Na'); time.sleep(0.8)
            check(pg.locator('#app3 .cfreq').inner_text() == 'Less common, 1 in 72 solves', 'a case page says how often it comes up')
            pg.goto(site.url + '#prefs'); time.sleep(0.6); visible(pg, '#app3 #gZB').check(); visible(pg, '#app3 #gCOLL').check(); time.sleep(0.3)
            for cid, want in (('COLL-Sune-1', '1 in 41 solves'), ('ZB-T-1', '1 in 486 solves')):
                pg.goto(site.url + '#case-' + cid); time.sleep(0.8)
                f = pg.locator('#app3 .cfreq'); check(f.count() and want in f.inner_text(), f'{cid}: {f.inner_text() if f.count() else "no line"}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_workers():
            """the solver tables and scrambles are built off the page: every worker answers, none crash, and nothing falls back to the page"""
            ctx = r.context(); ctx.add_init_script("(() => { const W = Worker; window.__w = []; window.Worker = function(u, o){ const w = new W(u, o), e = {err: null, msgs: 0}; __w.push(e); w.addEventListener('error', x => { e.err = x.message || 'error'; }); w.addEventListener('message', () => { e.msgs++; }); return w; }; })()")
            pg = r.page(ctx, site.url)
            for pz in ('2', '3'):
                open_puzzle(pg, pz); pg.goto(site.url + '#solve'); time.sleep(4); w = pg.evaluate('window.__w')
                check(w and all(x['err'] is None and x['msgs'] for x in w), f'{pz}: workers run: {w}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_review_site():
            """a learned case not practiced in 3 weeks comes back as a quick review, until it's drilled or marked still known"""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '2'); open_puzzle(pg, '3')
            for pz, key, g, a, b in (('3', ST3, 'PLL', 'PLL-Jb', 'PLL-T'), ('2', ST2, 'CLL', 'CLL-Sune-1', 'CLL-Sune-2')):
                open_puzzle(pg, pz); pg.goto(site.url + '#prefs'); time.sleep(0.5)
                pg.evaluate("""([k, a, b]) => { const d = JSON.parse(localStorage.getItem(k)), old = n => Date.now() - n*864e5; d.status = {[a]:'learned', [b]:'learned'}; d.rev = {}; d.stamp = {['status:'+a]: old(40), ['status:'+b]: old(5)};
                    addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }""", [key, a, b])
                pg.reload(); time.sleep(1.2); pg.goto(site.url + '#learn'); time.sleep(0.6); visible(pg, f'#groups [data-g="{g}"]').click(); time.sleep(0.8)
                box = pg.locator(f'#app{pz} #nextUp'); txt = box.inner_text()
                check('Not practiced in 5 weeks' in txt and box.locator('[data-nxknow]').get_attribute('data-nxknow') == a, f'{pz}: the stale case comes back: {txt[:300]}')
                check(box.locator('.nxrow').count() == 3, f'{pz}: the card stays the same size')
                box.locator('[data-nxknow]').click(); time.sleep(0.6)
                check('Not practiced' not in box.inner_text(), f'{pz}: Still know it puts it away')
                pg.reload(); time.sleep(1.2); check('Not practiced' not in box.inner_text(), f'{pz}: and it stays away')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_backup_reminder():
            """Learn says when a backup file is due: 30 days, with practice since; saving one or Not now puts it away"""
            day = "(n => { const d = new Date(Date.now() - n*864e5); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); })"
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); rem = pg.locator('#app3 .bkRem')
            def seed(days, bk):
                pg.goto(site.url + '#prefs'); time.sleep(0.4)
                pg.evaluate("([k, days, bk]) => { const f = " + day + ", d = JSON.parse(localStorage.getItem(k)); d.act = {}; for (const n of days) d.act[f(n)] = 1; if (bk === null) localStorage.removeItem('cube-lab-backup-v1'); else localStorage.setItem('cube-lab-backup-v1', JSON.stringify({at: Date.now() - bk*864e5})); addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", [ST3, days, bk])
                pg.reload(); time.sleep(1); pg.goto(site.url + '#learn'); time.sleep(0.6)
            seed([5, 1], None); check(not rem.is_visible(), 'new: no reminder yet')
            seed([50, 45], 40); check(not rem.is_visible(), 'no practice since the last backup: no reminder')
            seed([50, 1], 36); check(rem.is_visible() and '5 weeks ago' in rem.inner_text(), 'due: says how long ago')
            with pg.expect_download() as dl: rem.locator('.bkNow').click()
            check(dl.value.suggested_filename.startswith('cube-lab-backup-'), 'saves the backup file'); time.sleep(5)
            check(not rem.is_visible(), 'gone once saved'); pg.reload(); time.sleep(1); check(not rem.is_visible(), 'and stays gone')
            seed([50, 1], None); check(rem.is_visible(), 'never backed up'); rem.locator('.bkLater').click(); time.sleep(0.3)
            check(not rem.is_visible(), 'Not now hides it'); pg.reload(); time.sleep(1); check(not rem.is_visible(), 'and it stays hidden')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_blind():
            """3x3 and 4x4 Blind: off by default, own stats, memo split, scrambles, backup, csTimer, and kept when turned off"""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm')
            data = lambda: json.loads(pg.evaluate("localStorage.getItem('cube-lab-more-v1')"))
            tiles = lambda: pg.evaluate('''() => { Welcome.open(); const n = document.querySelectorAll('#welcome [data-wp$="bf"]').length; Welcome.close(); return n; }'''); check(tiles() == 0, 'blind is off by default')
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#mInsp').check(); visible(pg, '#mBld').check(); visible(pg, '#mSetDone').click(); time.sleep(0.8)
            check(pg.locator('#appM [data-pzn]').text_content() == '3x3 Blind' and tiles() == 2, 'turning it on adds both and opens 3x3 Blind')
            # every scramble applies, and the orientations cover all 24 ways to hold the cube
            res = pg.evaluate("""() => [3, 4].map(n => { const m = MoreEngine.cube(n, true), len = n===3 ? 25 : 40, ends = new Set(); let bad = 0;
              for (let i=0;i<400;i++){ const t = m.scramble().split(' '); if (t.length < len || t.length > len+2 || t.some(x => !m.parse(x))) bad++; ends.add(t.slice(len).join(' ')); } MoreEngine.applyTwisty(m, m.scramble()); return [bad, ends.size]; })""")
            check(res == [[0, 24], [0, 24]], f'blind scrambles: {res}')
            visible(pg, '#mPrevWrap > summary').click(); time.sleep(0.4); check(pg.locator('#appM #mPrev svg.mnet').count() == 1, 'the net is drawn')
            check('Memo counts' in pg.locator('#mHint').inner_text(), 'no inspection in blind, even with it on')
            def solve(memo):
                time.sleep(0.4); pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.8)
                if memo:
                    pg.keyboard.press('a'); time.sleep(0.1); check('Memo' in pg.locator('#mHint').inner_text() and pg.locator('#appM .timer.running').count() == 1, 'first tap ends memo, not the solve')
                    pg.keyboard.press('a'); check(pg.locator('#appM .timer.running').count() == 1, 'a double tap counts once'); time.sleep(0.9)
                pg.keyboard.press('a'); time.sleep(0.6)
            solve(True); so = data()['events']['333bf']['sessions'][0]['solves']
            check(len(so) == 1 and 700 < so[0][4] < 1300 and so[0][0] > so[0][4] + 700, f'memo is saved with the solve: {so}')
            check('Memo' in pg.locator('#mLast').inner_text() and 'solving' in pg.locator('#mLast').inner_text(), 'the result shows both halves')
            solve(True); visible(pg, '#mLast [data-mpen="2"]').click(); time.sleep(0.3)
            t = pg.locator('#mBlind').inner_text(); check('1 of 2 (50%)' in t and 'AVERAGE MEMO' in t.upper(), f'blind stats: {t}')
            check('ao12' in pg.locator('#mStats').inner_text().lower() and 'ao50' not in pg.locator('#mStats').inner_text().lower(), 'stats go up to ao12')
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#mMemo').uncheck(); visible(pg, '#mSetDone').click(); solve(False)
            so = data()['events']['333bf']['sessions'][0]['solves']; check(len(so) == 3 and len(so[2]) == 4, f'one tap stops it with the split off: {so}')
            # backup and csTimer keep the memo
            code = pg.evaluate('CubeLab.backupCode()'); cst = json.loads(pg.evaluate('CubeLab.cstFile()'))
            ex = [v for k, v in cst.items() if k.startswith('session') and v and [0, so[0][0], so[0][4]] in [x[0] for x in v]]
            check(len(ex) == 1 and '333ni' in cst['properties']['sessionData'], f'csTimer export: {list(cst)}')
            c2 = r.context(); p2 = r.page(c2, site.url); p2.evaluate('async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))', code); time.sleep(0.5)
            check(json.loads(p2.evaluate("localStorage.getItem('cube-lab-more-v1')"))['events']['333bf']['sessions'][0]['solves'] == so, 'backup keeps memo times'); c2.close()
            c3 = r.context(); p3 = r.page(c3, site.url); open_puzzle(p3, 'm'); p3.goto(site.url + '#prefs'); time.sleep(0.5)
            p3.evaluate("t => { const x = document.querySelector('#appM #ctPaste'); x.closest('details').open = true; document.querySelector('#appM #ctBox').open = true; x.value = t; document.querySelector('#appM #ctPasteGo').click(); }", json.dumps(cst)); time.sleep(0.3)
            visible(p3, '#ctImport').click(); time.sleep(0.4); d3 = json.loads(p3.evaluate("localStorage.getItem('cube-lab-more-v1')"))
            check(d3['prefs'].get('blind') is True and d3['events']['333bf']['sessions'][-1]['solves'] == so, 'csTimer import brings blind back and turns it on'); c3.close()
            # off hides them and keeps the solves
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#mBld').uncheck(); visible(pg, '#mSetDone').click(); time.sleep(0.5)
            check(tiles() == 0 and pg.locator('#appM [data-pzn]').text_content() == '4x4' and pg.locator('#mBlind').is_hidden() and len(data()['events']['333bf']['sessions'][0]['solves']) == 3, 'turning it off hides blind and keeps the solves')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_start_learning():
            """Start learning says so, opens the case, and Back shows a new suggestion coming in; Still know it leaves before it's replaced"""
            ctx = r.context(); pg = r.page(ctx, site.url)
            for pz, key, g in (('3', ST3, 'PLL'), ('2', ST2, 'CLL')):
                open_puzzle(pg, pz); pg.goto(site.url + '#learn'); time.sleep(0.6); visible(pg, f'#groups [data-g="{g}"]').click(); time.sleep(0.6)
                was = pg.evaluate(f"[...document.querySelectorAll('#app{pz} [data-nxstart]')].map(b => b.dataset.nxstart)"); b = pg.locator(f'#app{pz} [data-nxstart]').first; cid = b.get_attribute('data-nxstart'); b.click(); time.sleep(0.15)
                check(pg.locator(f'#app{pz} .nxdone').inner_text() == 'Learning ✓' and pg.locator(f'#app{pz} [data-nxstart="{cid}"]').count() == 1, f'{pz}: the button answers and the row stays put')
                time.sleep(1.1); check(pg.evaluate('location.hash') == '#case-' + cid, f'{pz}: it opens the case')
                check(json.loads(pg.evaluate(f"localStorage.getItem('{key}')"))['status'][cid] == 'learning', f'{pz}: and marks it learning')
                # wrong one? Undo puts it back
                st = lambda: json.loads(pg.evaluate(f"localStorage.getItem('{key}')"))['status']
                check('marked learning' in pg.locator('.toast').inner_text(), f'{pz}: Undo is offered'); pg.locator('.toast button').first.click(); time.sleep(0.4)
                check(cid not in st(), f'{pz}: Undo puts the case back'); visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(0.8)
                check(st()[cid] == 'learning', f'{pz}: learning again')
                visible(pg, '#caseBack').click(); time.sleep(0.9)
                now = pg.evaluate(f"[...document.querySelectorAll('#app{pz} #nextUp .nxrow')].map(r => [r.querySelector('[data-nxstart]').dataset.nxstart, r.classList.contains('nxin')])")
                check(now and cid not in [i for i, _ in now] and all(a == (i not in was) for i, a in now) and any(a for _, a in now), f'{pz}: back on Learn, just the new suggestions come in: {was} {now}')
                # Drill it on the case page opens that case in the Case timer, even if another drill was open last
                pg.goto(site.url + '#timer'); time.sleep(0.5); visible(pg, f'#tPrac [data-tp="{"cross" if pz == "3" else "first"}"]').click(); time.sleep(0.5)
                pg.goto(site.url + '#case-' + cid); time.sleep(0.6); visible(pg, '[data-act="drillit"]').click(); time.sleep(1)
                check(pg.evaluate('location.hash') == '#timer' and pg.locator(f'#app{pz} #tFocusChip').is_visible() and 'Drilling' in pg.locator(f'#app{pz} #tFocusChip').inner_text(), f'{pz}: Drill it')
                # 5 clean solves: accept Learned, and Next goes straight to the next case
                pg.goto(site.url + '#prefs'); time.sleep(0.4)
                pg.evaluate("([k, c]) => { const d = JSON.parse(localStorage.getItem(k)); d.times = {[c]: [2, 2, 2, 2, 2]}; d.cstat = {[c]: {n: 5, d: 0, rn: 5, r: 0}}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", [key, cid])
                pg.reload(); time.sleep(1.2); pg.goto(site.url + '#case-' + cid); time.sleep(0.6); visible(pg, f'.sugg [data-sgo="{cid}"]').click(); time.sleep(0.4)
                go = pg.locator('.toast .tgo'); check(go.is_visible() and go.inner_text().startswith('Next: '), f'{pz}: Next is offered'); pg.screenshot(path=f'/tmp/next{pz}.png'); go.click(); time.sleep(0.6)
                nid = pg.evaluate('location.hash')[6:]
                check(nid and nid != cid and st().get(nid) == 'learning' and st()[cid] == 'learned', f'{pz}: Next opens the next case, learning: {nid}')
                check(pg.locator('.toast .tgo').is_hidden() and pg.locator('.toast button').first.is_visible(), f'{pz}: with its own Undo')
                visible(pg, '#caseBack').click(); time.sleep(0.6); check(pg.locator(f'#app{pz} #v-learn').is_visible(), f'{pz}: Back goes to Learn, not the case before')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_drill_sets():
            """3x3 Drill: sets on the page, equal turns between them, and ZBLL sticks to started cases unless asked"""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#gZB').check(); visible(pg, '#gCOLL').check(); time.sleep(0.4)
            pg.goto(site.url + '#timer'); time.sleep(1); visible(pg, '#tKind [data-tk="alg"]').click(); time.sleep(0.4)
            check(pg.locator('#app3 #tGroups').is_visible() and not pg.locator('#app3 #tSettings').evaluate('e => e.open'), 'the sets show without opening Options')
            check(pg.locator('#app3 #tGroups .chip').count() == 6, 'extra sets are in the row')
            visible(pg, '#tGroups [data-g="ZBLL"]').click(); time.sleep(0.4)
            names = "n => { const o = []; for (let i = 0; i < n; i++){ document.querySelector('#app3 #tNext').click(); o.push(document.querySelector('#app3 #tHold b').textContent); } return o; }"
            for mode in ('weak', 'random', 'deck'):
                pg.evaluate("m => document.querySelector(`#app3 #tMode [data-tm=\"${m}\"]`).click()", mode); got = pg.evaluate(names, 400); pll = sum(x.endswith('perm') for x in got)
                check(140 <= pll <= 260, f'{mode}: PLL and ZBLL take about equal turns: {pll} of 400'); check(all(a != b for a, b in zip(got, got[1:])), f'{mode}: no case twice in a row')
                if mode == 'deck':
                    first = [x for x in got if x.endswith('perm')][:21]; check(len(set(first)) >= 20, f'deck: every PLL before a repeat: {len(set(first))}')
            pg.evaluate("document.querySelector('#app3 #tSettings').open = true"); dd = pg.locator('#app3 #tSets .tdd')
            check(dd.count() == 2 and pg.locator('#app3 #tSets .chip').count() == 0 and [' '.join(x.split()) for x in dd.all_inner_texts()] == ['PLL All', 'ZBLL All'], f'a dropdown for each set, closed: {dd.all_inner_texts()}')
            visible(pg, '[data-tdd="PLL"]').click(); time.sleep(0.2); visible(pg, '#tSub [data-set]').click(); time.sleep(0.2)
            check(' '.join(dd.first.inner_text().split()) == 'PLL 3 of 4' and pg.locator('#app3 #tSub').count() == 1, 'its buttons open, stay open, and the count follows'); visible(pg, '#tSub [data-allsets]').click(); time.sleep(0.2)
            visible(pg, '[data-tdd="ZBLL"]').click(); time.sleep(0.2); check(pg.locator('#app3 #tSub').get_attribute('aria-label') == 'ZBLL sets', 'one open at a time')
            visible(pg, '[data-tdd="ZBLL"]').click(); time.sleep(0.2); check(pg.locator('#app3 #tSub').count() == 0, 'tap again to close')
            # two ZBLLs started: only those come up, until new ones are asked for
            pg.goto(site.url + '#prefs'); time.sleep(0.4)
            pg.evaluate("k => { const d = JSON.parse(localStorage.getItem(k)); d.status = {'ZB-T-1': 'learning', 'ZB-T-2': 'learned'}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", ST3)
            pg.reload(); time.sleep(1.2); pg.goto(site.url + '#timer'); time.sleep(0.8); zb = {x for x in pg.evaluate(names, 200) if not x.endswith('perm')}
            check(len(zb) == 2, f'just the started ZBLLs: {zb}')
            pg.evaluate("document.querySelector('#app3 #tSettings').open = true"); visible(pg, '#tZBAll').check(); time.sleep(0.3)
            zb = {x for x in pg.evaluate(names, 200) if not x.endswith('perm')}; check(len(zb) > 20, f'all of them when asked: {len(zb)}')
            visible(pg, '#tGroups [data-g="ZBLL"]').click(); time.sleep(0.3); check(pg.locator('#app3 #tZBRow').is_hidden() and pg.locator('#app3 #tSets .tdd').count() == 0 and pg.locator('#app3 #tSub .chip').count() == 5, 'one set: just its buttons')
            visible(pg, '#tPrac [data-tp="cross"]').click(); time.sleep(0.4); check(pg.locator('#app3 #tGroups').is_hidden(), 'no set row in the Cross drill')
            # the 2x2 works the same way
            open_puzzle(pg, '2'); pg.goto(site.url + '#timer'); time.sleep(0.8); visible(pg, '#tKind [data-tk="alg"]').click(); time.sleep(0.3)
            check(pg.locator('#app2 #tGroups').is_visible() and not pg.locator('#app2 #tSettings').evaluate('e => e.open'), '2x2: the sets show without opening Options')
            visible(pg, '#tGroups [data-g="Ortega"]').click(); time.sleep(0.3)
            for mode in ('weak', 'random', 'deck'):
                pg.evaluate("m => document.querySelector(`#app2 #tMode [data-tm=\"${m}\"]`).click()", mode); got = pg.evaluate("async n => { const o = []; for (let i = 0; i < n; i++){ document.querySelector('#app2 #tNext').click(); await new Promise(r => setTimeout(r, 2)); o.push(document.querySelector('#app2 #tHold b').textContent); } return o; }", 400); cll = sum('CLL' in x for x in got)
                check(140 <= cll <= 260, f'2x2 {mode}: CLL and Ortega take about equal turns: {cll} of 400 {got[:4]}'); check(all(a != b for a, b in zip(got, got[1:])), f'2x2 {mode}: no case twice in a row')
            visible(pg, '#tPrac [data-tp="first"]').click(); time.sleep(0.3); check(pg.locator('#app2 #tGroups').is_hidden(), '2x2: no set row in First side')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_result_card():
            """Alg only: the result card keeps the alg that was timed when you change the penalty, and the scramble note says what the case is."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '2'); open_puzzle(pg, '3')
            for pz, key, grp in (('3', ST3, 'PLL'), ('2', ST2, 'CLL')):
                pg.evaluate("([k, g]) => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.tKind = 'alg'; d.prefs.tG = [g]; d.prefs.multi = true; localStorage.setItem(k, JSON.stringify(d)); }", [key, grp])
            pg.reload(); time.sleep(1.2)
            for pz, key, grp in (('3', ST3, 'PLL'), ('2', ST2, 'CLL')):
                open_puzzle(pg, pz); pg.goto(site.url + '#timer'); time.sleep(1); A = f'#app{pz} '; moved = 0
                for _ in range(4):
                    want = pg.locator(A + '#tHold code').inner_text(); pg.keyboard.down('Space'); time.sleep(0.45); pg.keyboard.up('Space'); time.sleep(0.3); pg.keyboard.press('KeyA'); time.sleep(0.3)
                    card = lambda: pg.locator(A + '#tResult .result .alg').first.inner_text(); first = card(); moved += pg.locator(A + '#tHold code').inner_text() != want
                    for p_ in ('+2', ''): pg.locator(A + f'#tResult [data-pen="{p_}"]').click(); time.sleep(0.15); check(card() == first, f'{pz}: the card changed to another alg after {p_ or "OK"}: {first} -> {card()}')
                    check(want.endswith(first.replace('(', '').replace(')', '')) or want.replace('(', '').replace(')', '').endswith(first.replace('(', '').replace(')', '')), f'{pz}: the card shows the alg that was timed: {want} / {first}')
                    check(pg.locator(A + '#tResult .mytag').count() == 0, f'{pz}: Also yours only shows for an alg you added')
                check(moved, 'the next case was a different one')
            open_puzzle(pg, '3'); pg.goto(site.url + '#timer'); visible(pg, '#tKind [data-tk="scr"]').click()
            pg.wait_for_function("() => /F2L and OLL end up solved.*order of the top/.test(document.querySelector('#app3 #tHold').textContent)", timeout=20000)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_viewer_keys():
            """More's 3D viewer: tapping a move plays it, and every turn on the pad has a key, typed as fast as you like."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate
            KEYS = {'444-c4-1': [('w', 'r', 0), ('s', 'r', 0), ('s', 'u', 1), ('', 'x', 0)], '777-c7-1': [('w3', 'r', 0), ('s3', 'l', 1), ('s', 'f', 0)], 'minx-meo-1': [('', k, 0) for k in 'iejsowbd'], 'sq1-scs-3': [('', 'u', 0), ('3', 'd', 1), ('', 'd', 1)], 'pyram-l3e-1': [('s', 'r', 0), ('', 'b', 1)], 'fto-fpf-1': [('', 'i', 0), ('', 'e', 1)]}
            # a guide's example whose first step is done already still opens on step 1 and says why. About 1 in 7 star examples start like that
            J("e => CubeLab.go('m', e)", 'minx'); J("h => { location.hash = h; }", '#learn'); time.sleep(0.4); visible(pg, '#appM .gbtn').click(); time.sleep(0.2); visible(pg, '#mhBody [data-mhelp="g-star"]').click(); found = 0
            for _ in range(45):
                pg.wait_for_selector('#mhEx [data-lex]', timeout=60000); pg.locator('#mhEx [data-lex]').first.click(); time.sleep(0.1); t = visible(pg, '#mvNow').inner_text(); check('Step 1 of' in t, f'a star example opens on step 1: {t}'); found = pg.locator('#mvSteps .vstep').first.locator('.stats').inner_text() == 'skip'
                if found:
                    check(pg.locator('#mvToks span').count() > 0, 'with the next moves ready'); visible(pg, '#mvStep').click()   # plays the first step with any moves: step 2, or a later one when that's done already too
                    pg.wait_for_function("() => (() => { const l = [...document.querySelectorAll('#mvSteps .vstep')], i = l.findIndex(e => e.querySelector('.stats').textContent !== 'skip'); return i > 0 && l[i].classList.contains('done'); })()", timeout=20000)
                pg.locator('#mvClose').click(); time.sleep(0.25)
                if found: break
                pg.locator('#mhEx [data-lexnew]').click(); time.sleep(0.05)
            pg.keyboard.press('Escape'); time.sleep(0.3)
            # closing it in the middle of a turn, with a setup waiting for that turn, leaves nothing behind
            J("e => CubeLab.go('m', e)", '444'); J('h => { location.hash = h; }', '#case-444-c4-1'); time.sleep(0.5); visible(pg, '#lkBody .dbtn').click(); pg.wait_for_function("() => document.querySelector('#mvStage canvas')", timeout=20000); time.sleep(0.4)
            J("() => { for (const q of ['#mvFwd', '#mvSetupBtn', '#mvClose', '#mvMine', '#mvReset', '#mvPlay', '#mvStep']) document.querySelector(q).click(); }"); time.sleep(1.2); check(not ctx.errors, f'closing mid-turn: {ctx.errors}')
            for cid, keys in KEYS.items():
                ev = cid.split('-')[0]; J("e => CubeLab.go('m', e)", ev); J('h => { location.hash = h; }', '#case-' + cid); time.sleep(0.5); visible(pg, '#lkBody .dbtn').click(); pg.wait_for_function("() => document.querySelector('#mvStage canvas')", timeout=20000)
                pg.select_option('#mvSpeed', '700') if pg.locator('#mvSpeed option[value="700"]').count() else None
                n = pg.locator('#mvToks span').count(); k = min(2, n - 1); done = lambda: J("() => document.querySelectorAll('#mvToks .done').length"); now = J("k => { document.querySelectorAll('#mvToks span')[k].click(); return document.querySelectorAll('#mvToks .done').length; }", k); check(now == k, f'{ev}: the tapped move has not happened yet, so you see it turn'); pg.wait_for_function('k => document.querySelectorAll("#mvToks .done").length === k', arg=k + 1, timeout=6000)
                pg.select_option('#mvSpeed', '70'); visible(pg, '[data-mvt="turn"]').click(); check(len(pg.locator('#mvKeys').text_content()) > 40, f'{ev}: the keys are listed')
                for held, key, sh in keys:
                    for x in held + ('S' if False else ''): pg.keyboard.down(x)
                    if sh: pg.keyboard.down('Shift')
                    pg.keyboard.press('Key' + key.upper())
                    if sh: pg.keyboard.up('Shift')
                    for x in held: pg.keyboard.up(x)
                pg.wait_for_function("n => document.querySelector('#mvNote').textContent.includes(n + ' move')", arg=str(len(keys)), timeout=12000); pg.keyboard.press('Escape'); time.sleep(0.3)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_set_dropdowns():
            """Sets inside each set: dropdowns in Drill and Cards on every puzzle, kept after a reload; step drills compare with the auto solver."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate; go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.5)); txt = lambda q: [' '.join(x.split()) for x in J("q => [...document.querySelectorAll(q)].map(e => e.textContent)", q)]; data = lambda: J("JSON.parse(localStorage.getItem('cube-lab-more-v1'))")
            J("CubeLab.go('m', 'fto')"); go('#timer'); [pg.locator(f'#ldSets [data-ls="{x}"]').click() for x in ('ftc', 'flb', 'fl2')]; J("document.querySelector('#ldOpts').open = true")
            check(txt('#ldGr .tdd') == ['Last bottom triple All', 'Last two centers All'], f"a dropdown for each set that can be split: {txt('#ldGr .tdd')}")
            pg.locator('#ldGr .tdd').nth(1).click(); names = txt('#ldGr [data-lgr]')[1:]; pg.locator('#ldGr [data-lgr]').nth(1).click(); time.sleep(0.2); check(txt('#ldGr .tdd')[1] == f'Last two centers {len(names)-1} of {len(names)}', 'one turned off')
            check(all(x.startswith('fl2:') for x in data()['prefs']['dGr_fto'].split('|')), 'saved with its set'); pg.reload(); time.sleep(1); go('#timer'); check(txt('#ldGr .tdd')[1] == f'Last two centers {len(names)-1} of {len(names)}', 'kept after a reload')
            go('#cards'); J("document.querySelector('#lcOpts').open = true"); pg.locator('#lcSets [data-ls="*"]').click(); time.sleep(0.2); check(len(txt('#lcGr .tdd')) == 2, 'the same in Cards')
            # a set saved the old way, from when only one could be split
            J("() => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)); d.prefs.dSets_fto = 'fl2'; d.prefs.dGr_fto = [...new Set(MORE_SETS.fl2.map(c => c[1]))][0]; localStorage.setItem(k, JSON.stringify(d)); }"); pg.reload(); time.sleep(1); go('#timer'); check(J("document.querySelectorAll('#ldGr [data-lgr][aria-pressed=true]').length") == 1, 'an older save still works')
            for ev, kind in (('pyram', 'v'), ('sq1', 'shape'), ('minx', 'star'), ('444', 'edges'), ('fto', 'ftri'), ('333oh', 'll')):
                J("e => CubeLab.go('m', e)", ev); go('#timer'); pg.locator(f'#ldKind [data-lk="{kind}"]').click(); pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000)
                pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.2); pg.keyboard.press('KeyA'); time.sleep(0.4); check(pg.locator('#ldResult [data-lsee]').inner_text() == 'Compare with the auto solver', f'{ev}: the button says what it does')
                pg.locator('#ldHist [data-lcmp]').first.click(); pg.wait_for_function("() => !document.querySelector('#mvSheet').hidden", timeout=40000); check(pg.locator('#mvToks span').count() > 0, f'{ev} {kind}: a past time has an answer'); pg.keyboard.press('Escape'); time.sleep(0.3)
                pg.locator('#ldHist [data-lrdel]').first.click(); check(not data()['prac'][f'{ev}-{kind}'], f'{ev}: a step time can be deleted'); pg.locator('.toast button', has_text='Undo').click(); check(len(data()['prac'][f'{ev}-{kind}']) == 1, 'and brought back')
            for pz, first in (('2', 'CLL'), ('3', 'PLL')):
                open_puzzle(pg, pz); go('#cards'); A = f'#app{pz} '; J("q => { document.querySelector(q).closest('details').open = true; }", A + '#cardG'); pg.locator(A + '#cardG [data-cgp="all"]').click(); time.sleep(0.2); check(txt(A + '#cardSets .tdd')[0] == first + ' All', f'{pz}: All has a dropdown for each group')
                pg.locator(A + '#cardSets .tdd').first.click(); pg.locator(A + '#cardSets [data-cset]').first.click(); time.sleep(0.7); want = txt(A + '#cardSets .tdd')[0]; check(' of ' in want, want); pg.locator(A + f'#cardG [data-cgp="{first}"]').click(); time.sleep(0.2); pg.locator(A + '#cardSets [data-cset]').nth(1).click(); time.sleep(0.7); on = txt(A + '#cardSets [data-cset][aria-pressed=true]')
                pg.reload(); time.sleep(1.2); check(txt(A + '#cardSets [data-cset][aria-pressed=true]') == on, f'{pz}: the sets picked in Cards are kept: {on}'); J("q => { document.querySelector(q).closest('details').open = true; }", A + '#cardG'); pg.locator(A + '#cardG [data-cgp="all"]').click(); check(txt(A + '#cardSets .tdd')[0] == want, f'{pz}: and what All leaves out')
            open_puzzle(pg, '2'); go('#timer'); J("document.querySelector('#app2 #tSettings').open = true"); pg.locator('#app2 #tGroups [data-g="Ortega"]').click(); time.sleep(0.3); check(len(txt('#app2 #tSets .tdd')) == 2, '2x2 case timer: CLL and Ortega get their own dropdowns')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_extra_sets():
            """A finished set points to the next one, and offers an extra set once you know what comes before it."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); open_puzzle(pg, '3'); open_puzzle(pg, '2'); J = pg.evaluate; go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.6)); MO = 'cube-lab-more-v1'
            def more(ev, sets, at, prefs={}):
                go('#prefs'); J("""([k, ev, sets, at, prefs]) => { const d = JSON.parse(localStorage.getItem(k)); d.ev = ev; d.status = {}; for (const s of sets) MORE_SETS[s].forEach((c, i) => { d.status[`${ev}-${s}-${i+1}`] = 'learned'; }); for (const p of Object.keys(d.prefs)) if (/^(noX_|x_)/.test(p)) delete d.prefs[p]; Object.assign(d.prefs, prefs); d.prefs['set_' + ev] = at; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }""", [MO, ev, sets, at, prefs])
                pg.reload(); time.sleep(1); J("e => CubeLab.go('m', e)", ev); go('#learn'); return pg.locator('#lpNext').inner_text()
            t = more('skewb', ['sint'], 'sint'); check("You've learned all 10" in t and "Turn on Sarah's Advanced" in t and 'You know Intermediate' in t, f'Skewb: {t}')
            pg.locator('[data-lxno]').click(); time.sleep(0.3); check('Turn on' not in pg.locator('#lpNext').inner_text(), 'No thanks puts it away'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.3)
            pg.locator('[data-lxon="sadv"]').click(); time.sleep(0.5); check(pg.locator('#lpGroups [data-lg="sadv"][aria-pressed="true"]').count() == 1 and "Learn next in Sarah's Advanced".lower() in pg.locator('#lpNext').inner_text().lower(), 'on, and open'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.5); check(pg.locator('#lpGroups [data-lg="sadv"]').count() == 0 and pg.locator('#lpGroups [data-lg="sint"][aria-pressed="true"]').count() == 1, 'Undo turns it off again')
            pg.locator('[data-lxon="sadv"]').click(); time.sleep(0.4); pg.reload(); time.sleep(1.2); check(pg.locator('#lpGroups [data-lg="sadv"]').count() == 1, 'kept after a reload')
            t = more('skewb', ['sint', 'sadv'], 'sadv', {'x_sadv': True}); check('Turn on EG2' in t, f'then EG2: {t}')
            t = more('minx', ['meo'], 'meo'); check('Start Corner twist' in t and 'Turn on' not in t, f'Megaminx, one of two: {t}'); pg.locator('[data-lgo]').click(); time.sleep(0.3); check('corner twist' in pg.locator('#lpNext').inner_text().lower(), 'goes there')
            t = more('minx', ['meo', 'mco'], 'mco'); check('Start Edge order' in t and 'Turn on Full OLL' in t, f'Megaminx, both: {t}')
            t = more('444', ['c4'], 'c4'); check('Start Last edges' in t and 'Turn on' not in t, f'4x4: {t}'); t = more('pyram', ['l3e', 'l4e', 'l3c'], 'l3c'); check("every set you have on" in t, f'Pyraminx: {t}')
            def half(pz, key, gs, at, prefs):
                open_puzzle(pg, pz); go('#prefs'); ids = []
                J("""([k, gs, at, prefs]) => { const d = JSON.parse(localStorage.getItem(k)); d.status = {}; d.prefs = {...prefs}; d.prefs.learnGroup = at; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }""", [key, gs, at, prefs]); pg.reload(); time.sleep(1.2); go('#learn'); A = f'#app{pz} '
                for g in gs:
                    pg.locator(A + f'#groups [data-g="{g}"]').click(); time.sleep(0.4); got = J("a => { const f = [...document.querySelectorAll(a + '#filters button, ' + a + '.chip')].find(b => b.offsetParent && b.textContent.trim() === 'All'); if (f) f.click(); return [...document.querySelectorAll(a + '#learnSets article.case')].map(x => x.dataset.id); }", A); ids += got
                go('#prefs'); time.sleep(0.6); J("""([k, ids]) => { const d = JSON.parse(localStorage.getItem(k)); for (const i of ids) d.status[i] = 'learned'; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }""", [key, ids]); pg.reload(); time.sleep(1.2); go('#learn'); pg.locator(A + f'#groups [data-g="{at}"]').click(); time.sleep(0.5); return pg.locator(A + '#nextUp').inner_text()
            t = half('2', ST2, ['CLL'], 'CLL', {}); check('Start EG-1' in t and 'Turn on' not in t, f'2x2 CLL: {t}'); t = half('2', ST2, ['CLL', 'EG-1'], 'EG-1', {}); check('Start EG-2' in t and 'Turn on LEG-1' in t, f'2x2 EG-1: {t}')
            pg.locator('#app2 [data-xon]').click(); time.sleep(0.8); check(pg.locator('#app2 #groups [data-g="LEG-1"][aria-pressed="true"]').count() == 1, 'LEG-1 is on and open'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.8); check(pg.locator('#app2 #groups [data-g="LEG-1"]').count() == 0, 'Undo')
            t = half('3', ST3, ['PLL', 'OLL'], 'OLL', {}); check('Turn on COLL' in t and 'You know OLL and PLL' in t, f'3x3: {t}'); pg.locator('#app3 [data-xno]').click(); time.sleep(0.4); check('COLL' not in pg.locator('#app3 #nextUp').inner_text(), 'No thanks'); t = half('3', ST3, ['PLL'], 'PLL', {}); check('Turn on' not in t, f'not before OLL: {t}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_undo_deletes():
            """Everything you can delete can be undone, and Undo puts the saved data back exactly."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); open_puzzle(pg, '3'); open_puzzle(pg, '2'); J = pg.evaluate; go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.5))
            solve = lambda: (pg.keyboard.down('Space'), time.sleep(0.45), pg.keyboard.up('Space'), time.sleep(0.4), pg.keyboard.press('KeyA'), time.sleep(0.4)); ready = lambda: pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000)
            says = {}
            def undo(key, parts, btn, what):
                read = lambda: J("""([k, ps]) => { const sort = x => Array.isArray(x) ? x.map(sort) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sort(x[k])])) : x, d = JSON.parse(localStorage.getItem(k)); return ps.map(p => JSON.stringify(sort(d[p] || null))); }""", [key, parts])
                time.sleep(0.6); before = read(); visible(pg, btn).click(); time.sleep(0.7); check(read() != before, f'{what}: deleted'); b = pg.locator('.toast button', has_text='Undo'); check(b.is_visible(), f'{what}: offers Undo'); says[what] = b.evaluate('e => e.closest(".toast").innerText').replace('Undo', '').strip(); b.click(); time.sleep(0.7); after = read(); check(after == before, f'{what}: Undo puts it back: {before} -> {after}')
            MO = 'cube-lab-more-v1'
            for ev, kind in (('444', 'cen'), ('pyram', 'v'), ('sq1', 'shape')):
                J("e => CubeLab.go('m', e)", ev); go('#timer'); pg.locator(f'#ldKind [data-lk="{kind}"]').click(); ready(); solve(); undo(MO, ['prac'], '#ldResult [data-lundo]', f'{ev} step drill result')
            J("CubeLab.go('m', '444')"); go('#timer'); pg.locator('#ldKind [data-lk="algs"]').click(); pg.locator('#ldTk [data-ltk="alg"]').click(); time.sleep(0.3); solve(); undo(MO, ['times', 'cstat', 'algt'], '#ldResult [data-lundo]', 'case time')
            pg.locator('#ldTk [data-ltk="atk"]').click(); time.sleep(0.3); solve(); undo(MO, ['prac'], '[data-latkdel]', 'More attack')
            go('#cards'); pg.locator('[data-lm="timed"]').click(); visible(pg, '[data-larm]').click(); visible(pg, '[data-lshow]').click(); visible(pg, '[data-lgot="1"]').click(); time.sleep(0.3); undo(MO, ['cstat', 'recog'], '[data-lcdel]', 'More timed card'); check('1 right' in pg.locator('#lcStats').inner_text(), 'the count too')
            pg.locator('[data-lm="pick"]').click(); visible(pg, '[data-larm]').click(); J("() => { const n = document.querySelector('#lcStage .cpic').innerHTML; document.querySelector('#lcStage [data-lo]').click(); }"); time.sleep(0.3); undo(MO, ['cstat', 'recog'], '[data-lcdel]', 'More pick')
            J("([k]) => { const d = JSON.parse(localStorage.getItem(k)); d.cstat = {'444-c4-1':{x:2}}; d.ol = {'444':{n:3, c:1, miss:{'444-p4ll-1':2}}}; localStorage.setItem(k, JSON.stringify(d)); }", [MO]); pg.reload(); time.sleep(1.2); undo(MO, ['cstat'], '[data-lmclear]', 'More mixed up list'); go('#onelook'); undo(MO, ['ol'], '[data-lox="clear"]', 'More most missed')
            for pz, key, a, ol in (('2', ST2, 'CLL-Sune-1', '#olMissClear'), ('3', ST3, 'PLL-T', '#o3MissClear')):
                J("([k, a]) => { const d = JSON.parse(localStorage.getItem(k)); d.ol = {n:3, c:1, miss:{[a]:2}, missN:{[a]:3}}; d.rd = {n:2, c:1, miss:{[a]:1}}; d.prefs.o3Mode = 'pll'; d.prefs.tKind = 'atk'; localStorage.setItem(k, JSON.stringify(d)); }", [key, a]); pg.reload(); time.sleep(1.2); open_puzzle(pg, pz); A = f'#app{pz} '
                go('#onelook'); undo(key, ['ol'], A + ol, f'{pz} most missed'); go('#timer'); solve(); undo(key, ['atk'], A + '[data-atkdel]', f'{pz} attack')
                go('#cards'); pg.locator(A + '[data-cm="timed"]').click(); visible(pg, A + '[data-g="arm"]').click(); visible(pg, A + '[data-g="show"]').click(); visible(pg, A + '[data-g="h"]').click(); time.sleep(0.3); undo(key, ['cards', 'recog'], A + '[data-cdel]', f'{pz} timed card'); check('1 right' in pg.locator(A + '#cardStats').inner_text(), 'the count too')
                pg.locator(A + '[data-cm="pick"]').click(); undo(key, ['rd'], A + '#rdMissClear', f'{pz} mixed up list'); visible(pg, A + '[data-rd="arm"]').click(); visible(pg, A + '[data-ans]').click(); time.sleep(0.3); undo(key, ['rd', 'cards', 'recog'], A + '[data-rddel]', f'{pz} pick')
                go(f'#case-{a}'); J("([k, a]) => { const d = JSON.parse(localStorage.getItem(k)); d.custom = {[a]:'R U R'}; localStorage.setItem(k, JSON.stringify(d)); }", [key, a]); pg.reload(); time.sleep(1.2); undo(key, ['custom'], A + '[data-owndel="0"]', f'{pz} own alg')
            # every puzzle says what was deleted, the same way
            for w, s in says.items():
                want = r'Deleted your alg\. Alg 1 is Mine again' if 'own alg' in w else r'Cleared the list' if 'mixed' in w or 'most missed' in w else r'Deleted [\d:]+\.\d\d' if 'step' in w or 'attack' in w else r'Deleted .+?\s(· )?.*\d\.\d\d(s|\+)?'
                check(re.fullmatch(want, s), f'{w} says {s!r}')
            check(J("(() => { const t = drillTable([['Centers', [84.2], true]], x => x); return t.includes('1:24.20'); })()"), 'times over a minute read the same everywhere')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_zbls():
            """ZBLS: off until it's turned on, only with CFOP, grouped by F2L case, and it works in Learn, the case page, 3D, Cards, Drill and Stats, with a guide"""
            out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', 'check_zbls.js')], capture_output=True, text=True, check=True).stdout); check(out['n'] == 302 and out['groups'] == 41 and out['algs'] == 699 and not out['bad'], f'ZBLS algs: {out}')
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate; open_puzzle(pg, '3'); go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.8)); on = lambda: pg.locator('#app3 #learnGroup [data-g="ZBLS"]').count()
            go('#learn'); check(on() == 0, 'hidden until it is turned on'); go('#prefs'); visible(pg, '#gZS').check(); time.sleep(0.4); go('#learn'); check(on() == 1, 'shows on Learn'); visible(pg, '#learnGroup [data-g="ZBLS"], #groups [data-g="ZBLS"]').click(); time.sleep(1)
            check(pg.locator('#app3 #learnSets .case').count() == 302 and pg.locator('#app3 #learnSets .zbsub').count() == 41, '302 cases in 41 groups'); check(pg.locator('#app3 .zbhead h3').first.text_content() == 'F2L 1', 'named after the F2L case')
            nx = pg.locator('#app3 #nextUp').inner_text(); check('3-1' in nx, f'Learn next starts with the joined pairs: {nx!r}')
            card = pg.locator('#app3 article[data-id="ZBLS-3-2"]'); check("R' F R F'" in ' '.join(card.locator('.alg').text_content().split()), f"a case: {card.locator('.alg').text_content()!r}"); go('#case-ZBLS-3-2'); t = pg.locator('#app3 #caseBody').inner_text(); check('Flipped on top: front' in t and 'Edge in the slot has yellow facing right' in t, f'Spot it: {t[:300]!r}')
            pg.locator('#app3 #caseBody [data-v3]').first.click(); time.sleep(0.8); check(pg.locator('#app3 #sheet').is_visible(), '3D'); pg.keyboard.press('Escape'); time.sleep(0.4)
            pg.locator('#app3 #cus3').fill("R' F R F' R R'"); pg.locator('#app3 [data-act="savealg"]').click(); time.sleep(0.4); check('Saved' in pg.locator('#app3 #cusMsg').inner_text(), 'your own alg'); pg.locator('#app3 #cus3').fill("U R U' R'"); pg.locator('#app3 [data-act="savealg"]').click(); time.sleep(0.4); check("doesn't solve" in pg.locator('#app3 #cusMsg').inner_text(), 'the normal insert is turned down: it leaves edges flipped')
            go('#cards'); J("document.querySelector('#app3 #cardG [data-cgp=ZBLS]').click()"); time.sleep(0.6); check(pg.locator('#app3 #v-cards svg.iso').count() >= 1 and 'Two sides' in pg.locator('#app3 #cardSummary').text_content(), 'Cards'); J("document.querySelector('#app3 [data-cm=pick]').click()"); time.sleep(0.4); pg.locator('#app3 #cardStage button, #app3 #rdStage button').locator('visible=true').first.click(); time.sleep(0.6); check(pg.locator('#app3 .pick [data-ans] svg.iso').count() == 6, 'Pick the case shows the pair in every answer')
            J("() => { const k = 'cube-lab-333-v1', d = JSON.parse(localStorage.getItem(k)); d.prefs.tG = ['ZBLS']; d.prefs.tKind = 'scr'; d.status['ZBLS-3-1'] = 'learned'; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }"); time.sleep(0.5); pg.reload(); time.sleep(1.2); go('#timer')
            pg.wait_for_function("() => /every top edge ends up/.test(document.querySelector('#app3 #tHold').textContent)", timeout=40000); pg.keyboard.down('Space'); time.sleep(0.5); pg.keyboard.up('Space'); time.sleep(0.5); pg.keyboard.press('KeyA'); time.sleep(0.6); check('ZBLS' in pg.locator('#app3 #v-timer').inner_text(), 'Drill'); go('#stats'); check('1 cases learned' in pg.locator('#app3 #v-stats').inner_text() or '1 case learned' in pg.locator('#app3 #v-stats').inner_text() or '1 learned' in pg.locator('#app3 #v-stats').inner_text(), 'Stats')
            go('#learn'); check('ZBLS' not in pg.locator('#app3 #startCard').text_content(), 'not on the card for beginners'); visible(pg, '#app3 [data-help="guides"]').click(); time.sleep(0.4); pg.locator('#app3 #hBody [data-help="zbls"]').click(); time.sleep(0.4); time.sleep(0.4); check(J("[...document.querySelectorAll('#app3 #hBody svg')].every(x => getComputedStyle(x).filter === 'none') && !document.querySelector('#app3 #helpSheet').getAnimations({subtree:true}).length"), 'nothing on guide pictures or their panel that can leave them blank on an iPhone'); check(pg.locator('#app3 #hBody svg.iso').count() == 3 and 'F2L 3' in pg.locator('#app3 #hBody').inner_text(), 'the guide'); pg.locator('#app3 #hBody [data-gex="0"]').click(); time.sleep(0.8); check(pg.locator('#app3 #sheet').is_visible(), 'its example'); pg.keyboard.press('Escape'); time.sleep(0.5); pg.keyboard.press('Escape'); time.sleep(0.5)
            go('#prefs'); visible(pg, '#app3 [data-gm="zz"]').click(); time.sleep(0.5); check(not pg.locator('#app3 #gZS').is_visible(), 'not offered with ZZ'); go('#learn'); check(on() == 0, 'or shown'); go('#prefs'); visible(pg, '#app3 [data-gm="roux"]').click(); time.sleep(0.5); go('#learn'); check(on() == 0, 'or with Roux'); go('#prefs'); visible(pg, '#app3 [data-gm="cfop"]').click(); time.sleep(0.5); go('#learn'); check(on() == 1, 'back with CFOP')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_own_algs():
            """Algs you type in stay on the case until you delete them, on every puzzle: picking another as Mine keeps them, each has a row with 3D, Mine and Delete, older saves keep theirs, and phone quotes work"""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate
            for ev, cid, key, body, box, save, more, say, own, mine, dele, view, mine1, sheet in (
                ('2', 'CLL-Sune-1', 'cll-lab-v1', '#app2 #caseBody', '#app2 #cus', '#app2 [data-act="savealg"]', '#app2 [data-act="savealso"]', '#app2 #cusMsg', '#app2 [data-ownmine]', '#app2 [data-ownmine="%d"]', '#app2 [data-owndel="%d"]', '#app2 [data-ownalt="%d"]', '#app2 [data-mine="0"]', '#app2 #sheet'),
                ('3', 'PLL-T', 'cube-lab-333-v1', '#app3 #caseBody', '#app3 #cus3', '#app3 [data-act="savealg"]', '#app3 [data-act="savealso"]', '#app3 #cusMsg', '#app3 [data-ownmine]', '#app3 [data-ownmine="%d"]', '#app3 [data-owndel="%d"]', '#app3 [data-ownalt="%d"]', '#app3 [data-mine="0"]', '#app3 #sheet'),
                ('minx', 'minx-meo-1', 'cube-lab-more-v1', '#lkBody', '#lkNew', '[data-lsave]', '[data-lsavealso]', '#lkMsg', '#lkBody .altitem:has([data-lowndel]) [data-lpick]', '#lkBody .altitem:has([data-lowndel]) >> nth=%d >> [data-lpick]', '#lkBody [data-lowndel] >> nth=%d', '#lkBody .altitem:has([data-lowndel]) >> nth=%d >> [data-lwatch]', '#lkBody [data-lpick="0"]', '#mvSheet')):
                J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev); J('h => { location.hash = h; }', '#case-' + cid); time.sleep(0.8)
                main = lambda: ' '.join(pg.locator(body + ' .chero .alg').first.inner_text().split()); n = lambda: pg.locator(own).count(); base = main(); a, b = base + " R R'", base + " F F'"; one = lambda: pg.locator(body + ' .althead .mine').count() == 1
                def put(t, btn=save): pg.locator(box).fill(t); pg.locator(btn).click(); time.sleep(0.3)
                put(a.replace("'", '’')); check('Saved' in pg.locator(say).inner_text() and n() == 1 and main() == a and one() and pg.locator(box).input_value() == '', f'{ev}: saved, with a phone keyboard\'s quotes: {pg.locator(say).inner_text()!r} {main()!r}')
                pg.locator(mine1).click(); time.sleep(0.3); check(n() == 1 and main() == base and one(), f'{ev}: picking Alg 1 keeps it')
                pg.locator(box).fill('R U'); pg.locator(mine % 0).click(); time.sleep(0.3); check(main() == a and one() and pg.locator(box).input_value() == 'R U', f'{ev}: and it can be Mine again, without losing what you were typing')
                pg.locator(box).fill(b); pg.locator(box).press('Enter'); time.sleep(0.3); check(n() == 2 and main() == b and one(), f'{ev}: a second one, with Enter')
                put(base); check("That's Alg 1" in pg.locator(say).inner_text() and n() == 2 and main() == base, f'{ev}: typing a listed one picks it: {pg.locator(say).inner_text()!r}')
                pg.locator(view % 1).click(); time.sleep(0.8); sh = pg.locator(sheet); check(sh.is_visible() and 'Your own 2' in sh.text_content(), f'{ev}: opens in 3D'); sh.locator('.vtabs button', has_text='Algs').click(); time.sleep(0.3); pg.locator('#app2 #vMine, #app3 #vMine, #mvMine').locator('visible=true').click(); time.sleep(0.3); pg.keyboard.press('Escape'); time.sleep(0.5); check(main() == b and one() and n() == 2, f'{ev}: Mine works there too')
                pg.locator(dele % 1).click(); time.sleep(0.3); check(n() == 1 and main() == base and one(), f'{ev}: Delete, and Alg 1 is back'); pg.locator('.toast button', has_text='Undo').locator('visible=true').first.click(); time.sleep(0.3); check(n() == 2 and main() == b, f'{ev}: Undo')
                pg.locator(dele % 0).click(); time.sleep(0.3); check(n() == 1 and main() == b, f'{ev}: deleting one you don\'t use leaves Mine alone'); time.sleep(0.5)
                pg.reload(); time.sleep(1.5); check(n() == 1 and main() == b, f'{ev}: still there after a reload'); check(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{ev}: fits')
                # a save from before own algs were kept in a list
                J("([k, c, a]) => { const d = JSON.parse(localStorage.getItem(k)); d.own = {}; d.custom = {[c]:a}; d.also = {}; if (d.pick) delete d.pick[c]; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", [key, cid, a]); pg.reload(); time.sleep(1.5); check(n() == 1, f'{ev}: an older save keeps its alg'); pg.locator(mine % 0).click(); time.sleep(0.2); pg.locator(mine1).click(); time.sleep(0.2); check(n() == 1, f'{ev}: and still keeps it after picking another')
                # with more than one alg per case on
                time.sleep(0.6); J("([k]) => { const d = JSON.parse(localStorage.getItem(k)); d.prefs.multi = true; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", [key]); pg.reload(); time.sleep(1.5); put(b, more); check('Added' in pg.locator(say).inner_text() and n() == 2 and main() == base, f'{ev}: Add as another: {pg.locator(say).inner_text()!r}')
                put(base, more); check('already Mine' in pg.locator(say).inner_text(), f'{ev}: not the one you use'); on = pg.locator(body + ' .also'); check(on.count() == 1, f'{ev}: marked Also'); on.click(); time.sleep(0.3); check(n() == 2 and on.count() == 0, f'{ev}: turning Also off keeps the alg')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_also_shown():
            """With more than one alg per case on, the ones marked Also show in 3D and on Learn cards, can be set in 3D, and count as known inside other algs"""
            for app, key, cid in (('3', 'cube-lab-333-v1', 'OLL-26'), ('2', 'cll-lab-v1', None), ('fto', 'cube-lab-more-v1', None)):
                ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate; J("a => a.length > 1 ? CubeLab.go('m', a) : CubeLab.go(a)", app); time.sleep(0.6)
                if app == 'fto':
                    J("location.hash = '#learn'"); time.sleep(0.8); ids = J("[...document.querySelectorAll('#appM article.case [data-mst]')].map(b => b.dataset.mst)")
                    for cid in ids:
                        J("h => { location.hash = h; }", '#case-' + cid); time.sleep(0.15)
                        if pg.locator('#lkBody [data-lwatch]').count() > 1: break
                if app == '2': J("location.hash = '#learn'"); time.sleep(0.6); cid = J("document.querySelector('#app2 article.case').dataset.id")
                two = cid
                J("([k, app]) => { const d = JSON.parse(localStorage.getItem(k) || '{\"v\":1}'); d.prefs = {...(d.prefs || {}), multi:true, zbll:true}; d.status = app === '3' ? {'OLL-26':'learned', 'OLL-27':'learned'} : (d.status || {}); addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); if (app === '3') addEventListener('pagehide', () => localStorage.setItem('cll-lab-v1', JSON.stringify({v:1, status:{'ORT-OLL-1':'learned', 'ORT-OLL-2':'learned'}, times:{'ORT-OLL-1':[2], 'ORT-OLL-2':[2]}}))); }", [key, app]); pg.reload(); time.sleep(1.5)
                J("h => { location.hash = h; }", '#case-' + two); time.sleep(0.8); body = '#lkBody' if app == 'fto' else f'#app{app} #caseBody'
                btn = pg.locator(body + ' .altitem button', has_text='3D'); check(btn.count() >= 2, f'{app}: {two} has other algs'); at = 2 if app == '3' else 1; btn.nth(at).click(); time.sleep(0.8)
                tab = pg.locator('.vtabs button', has_text='Algs').locator('visible=true'); tab.click() if tab.count() else None; time.sleep(0.2)
                al = pg.locator('#app2 #vAlso, #app3 #vAlso, #mvAlso').locator('visible=true'); check(al.count() == 1 and al.inner_text() == 'Also', f'{app}: an Also button in 3D'); al.click(); time.sleep(0.3)
                now = pg.locator('.algopts button[aria-pressed="true"] small').locator('visible=true').inner_text(); check('also' in now.lower() and al.inner_text() == '✓ Also', f'{app}: the list says Also: {now!r}')
                pg.locator('.algopts button').locator('visible=true').first.click(); time.sleep(0.2); check(al.count() == 0, f'{app}: no Also on the one that is Mine')
                pg.keyboard.press('Escape'); time.sleep(0.6); check(pg.locator(body + ' .also').count() == 1, f'{app}: the case page shows it too')
                J("location.hash = '#learn'"); time.sleep(0.8)
                if app == '3': J("document.querySelector('#app3 #learnGroup [data-g=\"OLL\"]').click()"); time.sleep(0.8)
                tag = J("id => { const a = [...document.querySelectorAll('article.case')].filter(x => x.offsetParent).find(x => x.dataset.id === id || x.querySelector(`[data-mst=\"${id}\"]`)); return a ? [...a.querySelectorAll('.mytag')].map(x => x.textContent).join('|') : 'no card'; }", two); check(f'Also Alg {at + 1}' in tag, f'{app}: the Learn card says it: {tag!r}')
                # Sune then lefty Sune: both are boxed as known, even when only the linked 2x2 cases were timed
                if app == '3':
                    J("location.hash = '#case-ZB-T-48'"); time.sleep(0.8); txt = pg.locator('#app3 #caseBody').inner_text(); check("L' U' L U' L' U2 L" in txt and 'Sune and Anti-Sune, which you' in txt, f'both Sunes count in ZBLL T 48: {txt[:900]!r}')
                check(not ctx.errors, f'{app}: page errors: {ctx.errors}'); ctx.close()

        def t_same_words():
            """The other puzzles say and do the same things as the 2x2 and 3x3: status messages, typed times, competition rounds, other algs, and deletes that reach every list"""
            ctx = r.context(); pg = r.page(ctx, site.url); J = pg.evaluate; go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.6)); toast = lambda: J("(() => { const t = [...document.querySelectorAll('.toast')].find(x => x.offsetParent || getComputedStyle(x).position === 'fixed' && !x.hidden); return t ? t.innerText : ''; })()"); data = lambda: json.loads(J("localStorage.getItem('cube-lab-more-v1')"))
            J("CubeLab.go('m', '444')"); go('#learn'); visible(pg, '#lpNext [data-lstart]').click(); time.sleep(0.6); check('marked learning' in toast(), f'starting a case says so: {toast()!r}'); check(len(data()['status']) == 1, 'and marks it'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.4); check(not data()['status'], 'Undo takes it back')
            # an alg of your own next to the main one
            J("(() => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)); d.prefs.multi = true; d.cstat = {'444-c4-2':{n:5, d:0, l:'ooooo'}}; d.status = {'444-c4-2':'learning'}; d.times = {'444-c4-2':[2.5, 3.25]}; d.recent = {'444-algs':[{ms:3250, pen:0, id:'444-c4-2'}, {ms:2500, pen:0, id:'444-c4-2'}]}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); })()"); pg.reload(); time.sleep(1.2)
            go('#case-444-c4-1'); alg = pg.locator('#lkBody .altitem code').first.text_content() if pg.locator('#lkBody .altitem code').count() else pg.locator('#lkBody .alg').first.text_content(); pg.fill('#lkNew', alg + " U U'"); pg.locator('[data-lsavealso]').click(); time.sleep(0.5)
            check('Added' in pg.locator('#lkMsg').text_content() and len(data()['also']['444-c4-1']) == 1 and pg.locator('[data-lowndel]').count() == 1 and '444-c4-1' not in data().get('custom', {}), f"added next to the main one: {pg.locator('#lkMsg').text_content()}"); pg.locator('[data-lowndel]').click(); time.sleep(0.3); check(not data().get('also', {}).get('444-c4-1') and 'Deleted your alg' in toast(), 'and removed'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.3); check(len(data()['also']['444-c4-1']) == 1, 'and back')
            # moving a case up says so, and offers the next one
            go('#case-444-c4-2'); pg.locator('#lkBody .sugg [data-lsgo]').click(); time.sleep(0.4); check('marked learned' in toast() and 'Next: ' in toast(), f'moving up: {toast()!r}'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.3); check(data()['status']['444-c4-2'] == 'learning', 'Undo moves it back')
            # a time deleted on the case page leaves Recent solves too
            J("document.querySelectorAll('#lkBody details').forEach(d => { d.open = true; })"); pg.locator('[data-ltd="1"]').click(); time.sleep(0.4); check(len(data()['recent']['444-algs']) == 1, 'gone from Recent solves'); pg.locator('.toast button', has_text='Undo').click(); time.sleep(0.3); check(len(data()['recent']['444-algs']) == 2 and data()['times']['444-c4-2'] == [2.5, 3.25], 'Undo puts both back')
            # a case on Learn has the same parts on every puzzle; the setup and Spot it are on its page
            for ev, root in (('2', '#app2'), ('3', '#app3'), ('444', '#appM'), ('sq1', '#appM')):
                J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev); go('#learn'); got = J("r => { const c = document.querySelector(r + ' article.case'); return [!!c.querySelector('.alg'), !!c.querySelector('.morelink'), !!c.querySelector('.setup'), !!c.querySelector('.spot')]; }", root); check(got == [True, True, False, False], f'{ev}: the parts of a case card {got}')
            # a tap on any part of a card opens it in 3D, but the status button only changes the status
            for ev, root in (('2', '#app2'), ('3', '#app3'), ('444', '#appM')):
                J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev); go('#learn'); card = pg.locator(root + ' article.case').first; card.scroll_into_view_if_needed(); shut = lambda: J("!document.querySelector('.sheet:not([hidden])')")
                was = card.locator('.status').inner_text(); card.locator('.status').click(); time.sleep(0.3); check(shut() and card.locator('.status').inner_text() != was, f'{ev}: the status button only changes the status')
                for part in ('.alg', 'h3'): card.locator(part).first.click(); time.sleep(0.6); check(not shut(), f'{ev}: a tap on {part} opens it in 3D'); check(J("document.querySelectorAll('.sheet:not([hidden])').length") == 1, f'{ev}: once'); pg.keyboard.press('Escape'); time.sleep(0.5); check(shut(), f'{ev}: closes')
                card.locator('.morelink').click(); time.sleep(0.6); check(shut() and '#case-' in pg.url, f'{ev}: Details goes to the case page')
            J("CubeLab.go('2')"); go('#case-CLL-Sune-1'); check(pg.locator('#app2 #caseBody .setup').is_visible() and pg.locator('#app2 #caseBody .spot').is_visible(), '2x2: both are on the case page'); J("CubeLab.go('m', '444')"); time.sleep(0.4)
            # typed drill times: the same help on every puzzle
            J("(() => { const b = [...document.querySelectorAll('[data-men]')].find(x => x.dataset.men === 'type'); b.click(); })()"); go('#timer'); J("CubeLab.go('m', 'pyram')"); time.sleep(0.6); check(pg.locator('#ldTime').text_content() == '0.00', 'a new puzzle starts at 0.00'); pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000)
            pg.fill('#ldTypeIn', 'abc'); pg.locator('#ldTypeGo').click(); check('for a +2' in pg.locator('#ldTypeMsg').text_content(), 'what a time looks like'); pg.fill('#ldTypeIn', '1234'); pg.locator('#ldTypeGo').click(); time.sleep(0.4); check('Digits only' in pg.locator('#ldTypeMsg').text_content() and '12.34' in pg.locator('#ldHist').inner_text(), 'a typed time')
            pg.locator('#ldKind [data-lk]').nth(1).click(); pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000); pg.fill('#ldTypeIn', 'dnf'); pg.locator('#ldTypeGo').click(); check("don't keep DNFs" in pg.locator('#ldTypeMsg').text_content(), 'no DNF in a step drill')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_level_with_3x3():
            """What the 3x3 had and the others didn't: notes, Learn next, reviews, result cards, repeat scrambles, Steps over time, Pick the case, Lookahead."""
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, 'm'); J = pg.evaluate; go = lambda h: (J('h => { location.hash = h; }', h), time.sleep(0.5)); txt = lambda q: J("q => { const e = [...document.querySelectorAll(q)].find(x => x.offsetParent); return e ? e.textContent : ''; }", q)
            solve = lambda s=0.4: (pg.keyboard.down('Space'), time.sleep(0.45), pg.keyboard.up('Space'), time.sleep(s), pg.keyboard.press('KeyA'), time.sleep(0.4)); ready = lambda: pg.wait_for_function("() => { const e = document.querySelector('#ldScr'); return e.textContent.trim() && !e.querySelector('.loading'); }", timeout=40000)
            J("""() => { const now = Math.round(Date.now()/1000), old = Date.now() - 40*864e5, d = {v:1, ev:'444', prefs:{dSets_444:'opar,b4ll', dMode:'random'}, status:{'444-p4ll-1':'learned', '444-p4ll-2':'learning'}, lrn:{'444-p4ll-1':[old]}, notes:{'444-opar-1':'my note'},
                events:{'444':{cur:'s1', sessions:[{id:'s1', name:'Session 1', solves:[[60000,0,now-3*86400,'R U',[20000,45000,60000]],[50000,0,now-86400,'R U',[12000,37000,50000]]]}]}}}; localStorage.setItem('cube-lab-more-v1', JSON.stringify(d)); }"""); pg.reload(); time.sleep(1.2)
            go('#learn'); visible(pg, '[data-lg="p4ll"]').click(); time.sleep(0.3); check(pg.locator('#lpNext [data-lstart]').count() == 2 and 'Not practiced in 5 weeks' in txt('#lpNext'), f"2 to learn and a review: {txt('#lpNext')}"); pg.locator('#lpNext [data-lknow]').click(); time.sleep(0.3)
            check(pg.locator('#lpNext [data-lstart]').count() == 3 and 'Quick review' not in txt('#lpNext'), 'still know it: 3 to learn'); pg.reload(); time.sleep(1); check('Quick review' not in txt('#lpNext'), 'and that is saved')
            go('#stats'); check('Centers down 8.00' in txt('#lsSteps'), f"Steps over time: {txt('#lsSteps')}")
            go('#cards'); check('may be turned' not in txt('#lcStage'), 'last centers are never turned'); J("document.querySelector('#lcOpts').open = true"); check([x.strip() for x in pg.locator('#lcView button').all_text_contents()] == ['Picture', '3D'], 'an angled picture is not called Top')
            pg.locator('#lcSets [data-ls="p4ll"]').click(); time.sleep(0.3); check('The top may be turned' in txt('#lcStage') and pg.locator('#lcView button').first.text_content() == 'Top', 'PLL is')
            go('#timer'); ready(); check('ends up solved' in txt('#ldHold'), f"the note says what is done: {txt('#ldHold')}"); pg.locator('#ldTk [data-ltk="alg"]').click(); par = 0
            for _ in range(60): par += J("() => { const p = document.querySelector('#ldHold b').textContent === 'OLL parity'; document.querySelector('#ldNext').click(); return p; }")
            check(10 <= par <= 31, f'1 parity case and 57 OLLs take equal turns: {par} of 60'); pg.locator('#ldSets [data-ls="b4ll"]').click(); time.sleep(0.3); solve(); check(pg.locator('#ldResult .dbtn svg').count() == 1 and 'TPS' in txt('#ldResult') and 'my note' in txt('#ldResult'), f"result card: {txt('#ldResult')}")
            pg.locator('#ldKind [data-lk="cen"]').click(); ready(); time.sleep(0.2); scr = txt('#ldScr'); solve(); ready(); check(txt('#ldScr') != scr, 'a new scramble'); pg.locator('#ldHist [data-lagain]').first.click(); pg.wait_for_function("s => document.querySelector('#ldScr').textContent === s", arg=scr, timeout=40000)
            for ev, on in (('444', True), ('minx', False)): J("e => CubeLab.go('m', e)", ev); go('#prefs'); check(pg.locator('#mBldBox').is_visible() == on, f'{ev}: the Blindfolded switch {"shows" if on else "is hidden"}')
            go('#case-minx-mf2l-22'); check('white facing front' in txt('.spot'), f"Megaminx F2L has a Spot it line: {txt('.spot')}")
            # 2x2: Pick the case, Lookahead, the status filter, every set on from the start, and the note without color neutral
            open_puzzle(pg, '2'); go('#timer'); A = '#app2 '; pg.wait_for_function("() => /white layer ends up solved/.test(document.querySelector('#app2 #tHold').textContent)", timeout=20000); check(pg.locator(A + '#tSets [data-set]').count() == pg.locator(A + '#tSets [data-set][aria-pressed=true]').count() > 5, 'every CLL set is on')
            go('#learn'); check(pg.locator(A + '#nextUp [data-nxstart]').count() == 3, '3 picks'); go('#cards'); pg.locator(A + '[data-cm="pick"]').click(); pg.locator(A + '[data-rd="arm"]').click(); check(pg.locator(A + '[data-ans]').count() == 6, 'six to choose from'); pg.locator(A + '[data-ans]').first.click(); time.sleep(0.2); check('of 1 right' in txt(A + '#rdStats'), txt(A + '#rdStats')); pg.reload(); time.sleep(1.2); check('of 1 right' in txt(A + '#rdStats'), 'kept after a reload')
            go('#onelook'); J("document.querySelector('#app2 #olSettings').open = true"); [pg.locator(A + f'[data-olst="{x}"]').click() for x in ('new', 'learned', 'mastered')]; check('No cases match' in txt(A + '#olStage'), 'only Learning, and nothing is'); pg.locator(A + '[data-olst="all"]').click()
            pg.locator(A + '[data-om="look"]').click(); pg.locator(A + '[data-lk="go"]').click(); pg.wait_for_function("() => { const b = document.querySelector('#app2 [data-lk=step]'); return b && !b.disabled; }", timeout=20000); [(pg.locator(A + '[data-lk="step"]').click(), time.sleep(0.2)) for _ in range(2)]
            pg.locator(A + '[data-lkg="CLL"]').click(); pg.locator(A + '[data-lks]').first.click(); pg.locator(A + '#olStage .pick button').first.click(); check('Last 1 lookahead solve' in txt(A + '#olStats'), 'logged'); pg.reload(); time.sleep(1.2); check('Last 1 lookahead solve' in txt(A + '#olStats'), 'kept after a reload')
            # tapping a move plays it, and W makes a 3x3 turn wide
            for pz in ('2', '3'):
                open_puzzle(pg, pz); go('#learn'); visible(pg, f'#app{pz} #nextUp [data-v3]').click(); pg.wait_for_function("p => document.querySelector(`#app${p} #stage canvas, #app${p} #sheet canvas`)", arg=pz, timeout=20000); pg.select_option(f'#app{pz} #vSpeed', index=pg.locator(f'#app{pz} #vSpeed option').count() - 1)
                pg.locator(f'#app{pz} #vToks span').nth(2).click(); pg.wait_for_function("p => document.querySelectorAll(`#app${p} #vToks .done`).length === 3", arg=pz, timeout=8000)
                if pz == '3': pg.keyboard.down('w'); pg.keyboard.press('KeyR'); pg.keyboard.up('w'); pg.wait_for_function("() => /made 1 move/.test(document.querySelector('#app3 #vNote').textContent)", timeout=8000)
                pg.keyboard.press('Escape'); time.sleep(0.4)
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_onelook():
            # Mixed picks a tier at random every round; OLL → PLL picks a time; Skip and End show the answer
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3'); pg.goto(site.url + '#onelook'); time.sleep(0.6)
            q = lambda js: pg.evaluate("() => { " + js + " }")
            q("document.querySelector('#o3Diff [data-o3d=mixed]').click()"); time.sleep(0.2)
            secs = []
            for _ in range(10):
                q("const g = document.querySelector('#o3Go'); g && g.click()"); time.sleep(0.3)
                pg.wait_for_function("() => { const a = document.querySelector('#o3Arm'); return a && !a.disabled }", timeout=15000)
                secs.append(q("return document.querySelector('#o3Arm').textContent.match(/(\\d+)s/)[1]"))
                q("document.querySelector('#o3Stage [data-o3x=skip]').click()"); time.sleep(0.2)
                check('Skipped' in q("return document.querySelector('#o3Stage .verdict').textContent"), 'Skip shows the answer')
            check(set(secs) <= {'10', '15', '20'} and len(set(secs)) > 1, f'Mixed picks a time at random every round: {secs}')
            q("document.querySelector('#o3Mode [data-o3m=pll]').click()"); time.sleep(0.2)
            check(q("return document.querySelector('#o3DiffLabel').textContent") == 'Time', 'OLL → PLL picks a time, not a difficulty')
            q("document.querySelector('#o3Go').click()"); time.sleep(0.3)
            pg.wait_for_function("() => { const a = document.querySelector('#o3Arm'); return a && !a.disabled }", timeout=15000)
            q("document.querySelector('#o3Stage [data-o3x=end]').click()"); time.sleep(0.2)
            check('Ended' in q("return document.querySelector('#o3Stage .verdict').textContent") and q("return !!document.querySelector('#o3Stage [data-o3x=home]')"), 'End shows the answer with a Home button')
            q("document.querySelector('#o3Stage [data-o3x=home]').click()"); time.sleep(0.2)
            check(q("return !!document.querySelector('.o3intro')"), 'Home goes back to the start screen')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_hostile_backup():
            # and the same when it's merged in
            for how in ('restoreBackup', 'mergeBackup'):
                # a restored backup is untrusted: bad shapes are repaired and nothing in it can run as code
                ctx = r.context(); pg = r.page(ctx, site.url)
                evil = {'v': 1, 'pm': {'ev': '444', 'prefs': {'theme': {'x': 1}, 'insp': True}, 'act': {'2026-11-01': 'x'}, 'events': {
                    '444': {'cur': 'ok1', 'sessions': [
                        {'id': '"><img src=x onerror="window.__x=1">', 'name': 'bad id', 'solves': [[1000, 0, 0, '']]},
                        {'id': 'ok1', 'name': '<img src=x onerror="window.__x=2">', 'solves': [[1234, 0, 1764000000, 'R U'], ['bad'], [-5, 0, 0, ''], [2000, 7, 'x', {'a': 1}]]}]},
                    'nope': {'sessions': []}}}}
                parts = pg.evaluate("""async ([o, h]) => { const t = JSON.stringify(o); const code = 'CUBELAB1:' + btoa(unescape(encodeURIComponent(t)));
                  const p = await CubeLab.parseBackup(code); CubeLab[h](p); return Object.keys(p); }""", [evil, how])
                check('m' in parts, f'More part should parse: {parts}')
                open_puzzle(pg, 'm'); time.sleep(0.6)
                check(pg.evaluate('window.__x') is None, 'nothing from the backup ran')
                check(pg.locator('#appM img:not(#mShareImg)').count() == 0, 'no markup from the backup reached the page')
                d = json.loads(pg.evaluate("localStorage.getItem('cube-lab-more-v1')"))
                ss = d['events']['444']['sessions']
                check([x['id'] for x in ss] == ['ok1'], f'the session with a bad id is dropped: {[x["id"] for x in ss]}')
                check(ss[0]['solves'] == [[1234, 0, 1764000000, 'R U'], [2000, 0, 0, '']], f'bad solves are dropped or repaired: {ss[0]["solves"]}')
                check('nope' not in d['events'] and 'theme' not in d['prefs'] and d['act'] == {}, f'other fields are checked: {d}')
                # a "__proto__" key in a code is dropped instead of becoming the data's prototype
                ok = pg.evaluate("""async h => { const t = '{"v":1,"p2":{"lrn":{"CLL-Sune-1":null,"x":[{}]},"notes":{"CLL-Sune-1":{}},"cstat":{"constructor":{"n":"x"}},"__proto__":{"polluted":1},"status":{"CLL-Sune-1":"learned"}}}';
                  const p = await CubeLab.parseBackup('CUBELAB1:' + btoa(t)); CubeLab[h](p); await new Promise(r => setTimeout(r, 900));
                  const d = JSON.parse(localStorage.getItem('cll-lab-v1')); return d.status['CLL-Sune-1'] === 'learned' && !('polluted' in d) && ({}).polluted === undefined; }""", how)
                check(ok, 'a __proto__ key in a backup is ignored')
                # junk and truncated codes are refused, not thrown
                for junk in ['CUBELAB3:AAAA', 'CUBELAB2:' + 'A' * 40, 'CUBELAB1:%%%', 'hello']:
                    check(pg.evaluate('async c => (await CubeLab.parseBackup(c)) === null', junk), f'junk code {junk[:12]} should be refused')
                check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_premium():
            ctx = r.context(); pg = r.page(ctx, site.url + '#timer')
            reqs = []; pg.on('request', lambda q: reqs.append(q.url))
            # segmented controls slide and leave nothing behind
            visible(pg, '#app2 #v-timer .seg button:has-text("Attack")').click()
            time.sleep(0.2)   # the slide starts a frame or two after the click
            pg.wait_for_function("() => document.querySelectorAll('.segghost, .segin').length === 0", timeout=3000)
            check(pg.evaluate("document.querySelectorAll('.segghost, .segin').length") == 0, 'the slide cleans up after itself')
            check(visible(pg, '#app2 #v-timer .seg button:has-text("Attack")').get_attribute('aria-pressed') == 'true', 'the tapped choice is selected')
            visible(pg, '#app2 #v-timer .seg button:has-text("Scramble")').click(); time.sleep(0.5)
            # Learn -> Details -> back: the case page never jumps to Learn's spot, and Learn comes back where it was
            pg.goto(site.url + '#learn'); time.sleep(0.8); pg.mouse.wheel(0, 1500); time.sleep(0.6)
            y0 = pg.evaluate('scrollY')
            pg.evaluate("""() => { const a = [...document.querySelectorAll('#app2 #learnSets a.morelink')].find(a => { const r = a.getBoundingClientRect(); return r.top > 100 && r.bottom < innerHeight; }); a.click(); }""")
            pg.wait_for_function("() => !document.querySelector('#app2 #v-case').hidden"); time.sleep(0.8)
            check(pg.evaluate('history.scrollRestoration') == 'manual' and pg.evaluate('scrollY') == 0, 'the case page opens at the top')
            pg.evaluate("window.__ys = []; addEventListener('scroll', () => { if (!document.querySelector('#app2 #v-case').hidden) __ys.push(scrollY); })")
            visible(pg, '#app2 #caseBack').click(); time.sleep(1.2)
            check(pg.evaluate('__ys') == [], f'the case page did not scroll on the way back: {pg.evaluate("__ys")}')
            check(not pg.evaluate("document.querySelector('#app2 #v-learn').hidden") and abs(pg.evaluate('scrollY') - y0) < 2, f'Learn is back at {y0}: {pg.evaluate("scrollY")}')
            pg.goto(site.url + '#timer'); time.sleep(0.6)
            # Solve timer on a keyboard: green right after the 0.3 s hold, and inspection starts as space goes down
            pg.goto(site.url + '#solve'); time.sleep(0.8)
            col = lambda: pg.evaluate("getComputedStyle(document.querySelector('#app2 #v-solve .stage .timer .t')).color")
            pg.keyboard.down('Space'); time.sleep(0.36)
            check(col() == 'rgb(30, 138, 76)', f'the time is fully green once ready: {col()}')
            pg.keyboard.press('Escape'); pg.keyboard.up('Space'); time.sleep(0.3)
            pg.evaluate("(() => { const c = document.querySelector('#app2 #sInsp'); if (!c.checked) c.click(); })()"); time.sleep(0.3)
            pg.keyboard.down('Space'); time.sleep(0.15)
            check(pg.evaluate("document.querySelector('#app2 #v-solve .stage .timer').classList.contains('insp')"), 'inspection starts while space is still down')
            pg.keyboard.up('Space'); time.sleep(0.2)
            check(pg.evaluate("document.querySelector('#app2 #v-solve .stage .timer').classList.contains('insp')"), 'letting go keeps inspecting')
            pg.keyboard.press('Escape'); time.sleep(0.2)
            pg.evaluate("(() => { const c = document.querySelector('#app2 #sInsp'); if (c.checked) c.click(); })()"); time.sleep(0.2)
            # worker code comes from the page itself
            lens = pg.evaluate("['engine2','engine3','solver3','auto2'].map(n => CubeLab.src(n).length)")
            check(all(n > 500 for n in lens), f'worker sources found in the page: {lens}')
            # the 3D library loads from the site, and nothing is fetched from anywhere else
            open_puzzle(pg, 'm'); visible(pg, '#mPrevWrap > summary').click(); time.sleep(0.3)
            visible(pg, '#mPrevView [data-pv="3d"]').click()
            pg.wait_for_function("() => !!document.querySelector('#appM #mPrev canvas.m3d')", timeout=15000)
            other = [u for u in reqs if not u.startswith(site.url) and not u.startswith('blob:') and not u.startswith('data:')]
            check(not other, f'requests to other sites: {other}')
            check(any('/vendor/three-r128.min.js' in u for u in reqs), 'three.js came from the site')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_drill_preview():
            ctx = r.context(); pg = r.page(ctx, site.url)
            def st(pz):
                return pg.evaluate(f"""() => {{ const a = document.querySelector('#app{pz}'), w = a.querySelector('#tPrevWrap'); return {{hidden: w.hidden, open: w.open, svg: !!a.querySelector('#tPrev svg'), canvas: !!a.querySelector('#tPrev canvas')}}; }}""")
            # 2x2: hidden for algs, shown (closed) for First side, opens to a net, 3D works, stays open for the next scramble
            open_puzzle(pg, '2'); pg.goto(site.url + '#timer'); time.sleep(1)
            check(not st('2')['hidden'] and not st('2')['open'], '2x2 algs: the preview is there, closed')
            visible(pg, '#app2 [data-tp="first"]').click(); pg.wait_for_function("() => !document.querySelector('#app2 #tPrevWrap').hidden", timeout=15000)
            check(not st('2')['open'], 'starts closed')
            visible(pg, '#app2 #tPrevWrap summary').click(); time.sleep(.4); check(st('2')['svg'], '2x2 net shows')
            visible(pg, '#app2 #tPrevView [data-pv="3d"]').click(); time.sleep(1.5); check(st('2')['canvas'], '2x2 3D shows')
            old = pg.evaluate("document.querySelector('#app2 #tScr').textContent"); visible(pg, '#app2 #tNext').click()
            pg.wait_for_function(f"() => document.querySelector('#app2 #tScr').textContent !== {old!r} && !!document.querySelector('#app2 #tPrev canvas')", timeout=15000)
            check(st('2')['open'], 'stays open for the next scramble')
            visible(pg, '#app2 #tPrevView [data-pv="net"]').click()
            visible(pg, '#app2 [data-tp="algs"]').click(); time.sleep(.5); check(st('2')['svg'] and st('2')['open'], 'stays open for algs')
            # 3x3: cross and F2L both get the net
            open_puzzle(pg, '3'); pg.goto(site.url + '#timer'); time.sleep(1)
            for tp in ['cross', 'f2l']:
                visible(pg, f'#app3 #tPrac [data-tp="{tp}"]').click(); pg.wait_for_function("() => !document.querySelector('#app3 #tPrevWrap').hidden", timeout=20000)
                if not st('3')['open']: visible(pg, '#app3 #tPrevWrap summary').click(); time.sleep(.3)
                check(st('3')['svg'], f'3x3 {tp}: net shows')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_trig_moves():
            ctx = r.context(); pg = r.page(ctx, site.url)
            # a single main trigger is enough to show parts (OLL 9 starts with Sexy), and Sexy wins a tie with Anti sexy
            check(pg.evaluate("AlgParts.has(\"R U R' U' R' F R2 U R' U' F'\", [], false, null)"), 'OLL 9 should show its Sexy')
            names = pg.evaluate("AlgParts.split(\"R U R' U' R U R'\").map(p => p.name)")
            check(names[0] == 'Sexy', f"R U R' U' R U R' should start with Sexy: {names}")
            # U moves: no spaces, U3, U1, brackets and the curly apostrophe all read the same as normal notation
            check(pg.evaluate("AlgParts.toks(\"RUR’U3 [U1]\").join(' ')") == "R U R' U' U", 'toks reads compact moves, U3, U1, brackets and ’')
            check(pg.evaluate("AlgParts.has(\"RUR'U'R'FR2UR'U'F'\", [], false, null)"), 'compact alg shows parts')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_parts():
            # Y perm splits into OLL 37's second alg and Shoelaces; those breakdowns are hand-checked, so the parts must still be in the data
            s = open(os.path.join(ROOT, 'index.html')).read()
            o37 = re.search(r'\{"id":"OLL-37".*?"state"', s).group(0); o33 = re.search(r'\{"id":"OLL-33".*?"state"', s).group(0)
            check("F R U' R' U' R U R' F'" in o37 and "R U R' U' R' F R F'" in o33, 'Mounted fish Alg 2 and Shoelaces algs are still listed')
            ctx, pg = seeded(r, site); open_puzzle(pg, '3')
            pg.goto(site.url + '#case-PLL-Y'); time.sleep(1)
            visible(pg, '#caseBody [data-act="parts"]').click(); time.sleep(0.4)
            names = pg.evaluate("[...[...document.querySelectorAll('#caseBody')].find(x => x.offsetParent).querySelector('.chero .aparts').querySelectorAll('.ap small')].map(e => e.firstChild.textContent)")
            check(names == ['Mounted fish (Alg 2)', 'Shoelaces'], f'Y perm parts: {names}')
            # an alternate is named wherever it's used, with or without the U turn that lines it up, and on the 2x2 too
            nm = "a => AlgParts.split(a, [], false, null).map(p => p.name || p.t.join(' '))"
            for alg, want in (("F U' R' U2 R U R' U R", ["F U'", 'Sune (Alg 2)']), ("F R' U2 R U R' U R", ['F', 'Sune (Alg 2)']),
                              ("F R' U' R U' R' U2 R", ['F', 'Anti-Sune (Alg 2)']), ("F R U R' U R U2 R'", ['F', 'Sune'])):
                check(pg.evaluate(nm, alg) == want, f'{alg}: {pg.evaluate(nm, alg)}')
            open_puzzle(pg, '2'); pg.goto(site.url + '#case-CLL-Pi-2'); time.sleep(1)
            t2 = pg.evaluate("[...document.querySelectorAll('#app2 #caseBody .altitem .aparts')].map(e => e.textContent.replace(/\\s+/g, ' ')).join(' | ')")
            check('CLL H 1 (Alg 2)' in t2, f'2x2 alternates are named in parts: {t2}')
            open_puzzle(pg, '3')
            pg.goto(site.url + '#case-OLL-29'); time.sleep(1)
            sc = pg.evaluate("[...[...document.querySelectorAll('#caseBody')].find(x => x.offsetParent).querySelectorAll('.altitem .aparts')].map(e => e.textContent.replace(/\\s+/g, ' ').trim())")
            check(any(t.startswith("S'") and 'Shoelaces' in t and t.endswith('U S') for t in sc), f"Spotted chameleon S' (Shoelaces) U S: {sc}")
            # knowing Shoelaces makes the alt built from it the suggested one
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.status = d.status || {}; d.status['OLL-33'] = 'learned'; delete d.status['OLL-29']; delete (d.custom||{})['OLL-29']; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.5)
            sug = pg.evaluate("[...document.querySelectorAll('#app3 #caseBody .apsug')].filter(e => e.offsetParent).map(e => e.closest('.altitem').querySelector('.althead b').textContent + ': ' + e.textContent)")
            check(len(sug) == 1 and 'Shoelaces' in sug[0], f'suggested alt for Spotted chameleon: {sug}')
            # a case's own alg isn't shown as a part of itself: Reverse lightning with R U2 R' U2 R' F R F' as its alg
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.status['OLL-8'] = 'learned'; d.custom = d.custom || {}; d.custom['OLL-8'] = "R U2 R' U2 R' F R F'"; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.goto(site.url + '#case-OLL-8'); pg.reload(); time.sleep(1.5)
            visible(pg, '#cus3').fill("R U2 R' U2 R' F R F'"); visible(pg, '#cus3').dispatch_event('input'); time.sleep(0.2)
            pv = visible(pg, '.apprev').text_content()
            check('Reverse lightning' not in pv and 'Sledge' in pv, f'own alg preview: {pv}')
            # Known algs search finds a case by its nickname
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); Object.assign(d.status, {'OLL-37':'learned','OLL-1':'learned','OLL-2':'learned','OLL-3':'learned','OLL-4':'learned','OLL-5':'learned','OLL-6':'learned','OLL-7':'learned','OLL-9':'learned'}); localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.5); visible(pg, '.apknown summary').click(); time.sleep(0.2)
            visible(pg, 'input.apq').fill('mounted'); time.sleep(0.2)
            hits = pg.evaluate("[...document.querySelectorAll('#app3 .aplist button')].filter(b => b.offsetParent).map(b => b.querySelector('b').textContent)")
            check(hits == ['OLL 37 Mounted fish'], f'search by name: {hits}')
            pg.goto(site.url + '#case-OLL-29'); time.sleep(1)
            # Did you mean: one wrong-way U in the T perm is caught and fixed with Use it
            pg.goto(site.url + '#case-PLL-T'); time.sleep(1)
            visible(pg, '#cus3').fill("R U R' U R' F R2 U' R' U' R U R' F'"); visible(pg, '#app3 [data-act="savealg"]').click(); time.sleep(0.5)
            fx = pg.evaluate("[...document.querySelectorAll('#app3 .fixopt code')].map(e => e.textContent)")
            check(fx and fx[0] == "R U R' U' R' F R2 U' R' U' R U R' F'", f'did you mean: {fx}')
            visible(pg, '#app3 [data-apfix]').click(); time.sleep(0.4)
            check("That's Alg 1" in visible(pg, '#cusMsg').text_content(), 'Use it saves the fix, here a listed alg')
            # Learn cards say which known algs are inside (Y perm has Shoelaces, which is learned)
            pg.goto(site.url + '#learn'); pg.reload(); time.sleep(1.5)
            gl = pg.evaluate("(() => { const c = document.querySelector('#app3 .case[data-id=\"PLL-Y\"] .apin'); return c ? c.textContent : null; })()")
            check(gl and 'Shoelaces' in gl, f'Learn card glance line: {gl}')
            # 2-look Pi is the same case as OLL 22, so knowing it doesn't put "Same as Pi" on OLL 22's card
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.status['2LK-CO-pi'] = 'learned'; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.goto(site.url + '#learn'); pg.reload(); time.sleep(1.2)
            pg.evaluate("document.querySelector('#app3 #learnGroup [data-g=\"OLL\"]').click()"); time.sleep(1)
            o22 = pg.evaluate("(() => { const c = document.querySelector('#app3 .case[data-id=\"OLL-22\"]'); return c ? (c.querySelector('.apin') || {}).textContent || '' : null; })()")
            check(o22 == '', f'OLL 22 card should not say it is the same as 2-look Pi: {o22!r}')
            # Learn search: by nickname, and it hides cards that don't match
            visible(pg, '#app3 #learnQ').fill('mounted'); time.sleep(0.3)
            shown = pg.evaluate("[...document.querySelectorAll('#app3 .case')].filter(a => !a.hidden).map(a => a.dataset.id)")
            check(shown == ['OLL-37'], f'Learn search for mounted: {shown}')
            visible(pg, '#app3 #learnQ').fill('')
            # More than one alg per case: Also on OLL 37's Alg 2 makes Y perm "have" Mounted fish; a mastered case shows no hint
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.multi = true; d.status['OLL-37'] = 'learned'; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.goto(site.url + '#case-OLL-37'); pg.reload(); time.sleep(1.5)
            visible(pg, '#app3 [data-also="1"]').click(); time.sleep(0.4)
            pg.goto(site.url + '#learn'); time.sleep(1)
            pg.evaluate("document.querySelector('#app3 #learnGroup [data-g=\"PLL\"]').click()"); time.sleep(0.8)
            gl = pg.evaluate("(document.querySelector('#app3 .case[data-id=\"PLL-Y\"] .apin') || {}).textContent || ''")
            check('Mounted fish' in gl, f'Also alg counts as known: {gl}')
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.status['PLL-Y'] = 'mastered'; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.5)
            check(pg.evaluate("!document.querySelector('#app3 .case[data-id=\"PLL-Y\"] .apin')"), 'mastered cases show no hint line')
            # Alg only shuffles between Mine and Also algs, each set up from its own angle
            pg.goto(site.url + '#timer'); time.sleep(1); visible(pg, '#app3 [data-tk="alg"]').click(); time.sleep(0.6)
            pg.evaluate("(() => { const t = document.querySelector('#app3 #csTable'); const d = document.createElement('div'); d.dataset.drill = 'OLL-37'; t.appendChild(d); d.click(); d.remove(); })()"); time.sleep(0.6)
            seen = set()
            for _ in range(14):
                seen.add(pg.evaluate("document.querySelector('#app3 #tScr').textContent.trim()")); pg.keyboard.press('n'); time.sleep(0.2)
            check(len(seen) == 2, f'Alg only should shuffle your two OLL 37 algs: {seen}')
            check(seen == {"R U R' U' R' F R F'", "F R U' R' U R U R' F'"}, f'each alg set up from its own angle: {seen}')
            # S moves get a fingertrick
            pg.goto(site.url + '#case-OLL-29'); time.sleep(1)
            visible(pg, '#app3 [data-mine="3"]').click(); time.sleep(0.4)
            ft = pg.evaluate("[...document.querySelectorAll('#app3 .ftk')].filter(e => e.offsetParent && /^S/.test(e.querySelector('b').textContent)).map(e => e.className)")
            check(ft and not any(' q' in c for c in ft), f'S moves have fingertricks: {ft}')
            visible(pg, '#cus3').fill(''); visible(pg, '.apb:has-text("Sexy")').click(); visible(pg, '.apb:has-text("Sledge")').click(); time.sleep(0.2)
            check(visible(pg, '#cus3').input_value() == "R U R' U' R' F R F'", 'trigger buttons insert their moves')
            check('Shoelaces' in visible(pg, '.apprev').text_content(), 'typed alg shows its parts')
            check(pg.evaluate("localStorage.getItem('cube-lab-parts')") == '1', 'parts view is remembered')
            open_puzzle(pg, '2'); pg.goto(site.url + '#learn'); time.sleep(0.8)
            visible(pg, '#app2 .case a.morelink').click(); time.sleep(0.8)
            check(pg.locator('#app2 .apbar .apb:visible').count() == 4, 'the 2x2 case page has the trigger buttons')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_linked():
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '2'); open_puzzle(pg, '3')
            st3 = lambda: pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1')).status || {}")
            st2 = lambda: pg.evaluate("JSON.parse(localStorage.getItem('cll-lab-v1')).status || {}")
            # 3x3 OLL 27 (Sune) -> 2-look Sune and the 2x2's Ortega Sune
            pg.goto(site.url + '#case-OLL-27'); time.sleep(1); visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(1.2)
            a = st3(); b = st2()
            check(a.get('OLL-27') and a.get('2LK-CO-sune') == a['OLL-27'] and b.get('ORT-OLL-1') == a['OLL-27'], f'Sune linked: {a.get("OLL-27")}, {a.get("2LK-CO-sune")}, {b.get("ORT-OLL-1")}')
            # 2-look Ua -> PLL Ua
            pg.goto(site.url + '#case-2LK-EP-ua'); time.sleep(1); visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(1.2)
            a = st3(); check(a.get('2LK-EP-ua') and a.get('PLL-Ua') == a['2LK-EP-ua'], f'Ua linked: {a.get("2LK-EP-ua")}, {a.get("PLL-Ua")}')
            # 2x2 Ortega Anti-Sune -> 3x3 OLL 26 and 2-look Anti-Sune
            open_puzzle(pg, '2'); pg.goto(site.url + '#case-ORT-OLL-2'); time.sleep(1); visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(1.2)
            a = st3(); b = st2()
            check(b.get('ORT-OLL-2') and a.get('OLL-26') == b['ORT-OLL-2'] and a.get('2LK-CO-antisune') == b['ORT-OLL-2'], f'Anti-Sune linked: {b.get("ORT-OLL-2")}, {a.get("OLL-26")}, {a.get("2LK-CO-antisune")}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_first_u():
            """Every alg works from its picture as written: the listed ones, one you type, and ones saved before this was fixed."""
            for f in ('check_start', 'check_blocks'):
                out = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tests', f + '.js')], capture_output=True, text=True, check=True).stdout); check(not out['bad'], f'{f}: {out}')
            ctx = r.context(reduced_motion='reduce'); pg = r.page(ctx, site.url); T = "R U R' U' R' F R2 U' R' U' R U R' F'"
            open_puzzle(pg, '3'); pg.goto(site.url + '#case-PLL-T'); time.sleep(0.6)
            # typed with a U that doesn't fit the picture. It's fixed, and it says so
            visible(pg, '#cus3').fill('U2 ' + T + ' U'); visible(pg, '#app3 [data-act="savealg"]').click(); time.sleep(0.7); m = visible(pg, '#cusMsg').inner_text(); check('first U turn was changed' in m, m)
            check(visible(pg, '#caseBody .chero .alg').inner_text().split() == (T + ' U').split() and visible(pg, '#caseBody [data-owndel]').count() == 1 and visible(pg, '#cus3').input_value() == '', 'the page shows the fixed alg')
            visible(pg, '#cus3').fill(T + ' U2'); visible(pg, '#app3 [data-act="savealg"]').click(); time.sleep(0.7); m = visible(pg, '#cusMsg').inner_text(); check(m == 'Saved. It solves this case.', f'one that fits is left alone: {m}')
            # saved before: the alg, your others and their times all move to the fixed text
            pg.evaluate("t => { const k = 'cube-lab-333-v1', d = JSON.parse(localStorage.getItem(k)); d.prefs.multi = true; d.custom = {'PLL-T': \"U' \" + t + ' U'}; d.also = {'PLL-T': ['U ' + t + ' U2', t + ' U2']}; d.algt = {'PLL-T': {[\"U' \" + t + ' U']: [1.5, 1.6], [t + ' U']: [1.7]}}; window.OLD = JSON.stringify(d); addEventListener('pagehide', () => localStorage.setItem(k, OLD)); }", T)
            pg.reload(); time.sleep(1.5); check(visible(pg, '#caseBody .chero .alg').inner_text().split() == (T + ' U').split(), 'an alg saved before is fixed too')
            visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(0.7); d = pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1'))")
            check(d['custom']['PLL-T'] == T + ' U' and d['also']['PLL-T'] == [T + ' U2'] and sorted(d['algt']['PLL-T'][T + ' U']) == [1.5, 1.6, 1.7] and len(d['algt']['PLL-T']) == 1, f"saved ones: {d['custom']} {d['also']} {d['algt']}")
            # Roux: the page's alg, 3D and setup agree on a case that needs a U2
            pg.evaluate("location.hash = 'case-CMLL-Sune-2'"); time.sleep(0.7); a = visible(pg, '#caseBody .chero .alg').inner_text().split(); check(a[:3] == ['U2', 'R', 'U'], f'CMLL Sune 2 starts with its U2: {a}')
            visible(pg, '#app3 [data-alt="0"]').click(); time.sleep(0.8); check(visible(pg, '#vAlgSel code').inner_text().split() == a, 'the 3D viewer shows the same alg'); pg.keyboard.press('Escape'); time.sleep(0.4)
            open_puzzle(pg, '2'); pg.goto(site.url + '#case-ORT-OLL-1'); time.sleep(0.7); visible(pg, '#cus').fill("U' R U R' U R U2 R'"); visible(pg, '#app2 [data-act="savealg"]').click(); time.sleep(0.7)
            check('Alg 1' in visible(pg, '#cusMsg').inner_text(), '2x2 fixes it too')
            # and the other puzzles
            pick(pg, 'minx'); pg.goto(site.url + '#case-minx-mco-2'); time.sleep(0.7); a = pg.locator('#lkBody .altitem').nth(1).locator('code').first.inner_text().split(); check(a[0][0] == 'U', f'a Megaminx alternate has its U: {a}')
            visible(pg, '#lkNew').fill(' '.join(a[1:]) + ' U'); visible(pg, '[data-lsave]').click(); time.sleep(0.5); check(visible(pg, '#lkBody .chero .alg').inner_text().split() == (' '.join(a) + ' U').split() and 'first U turn' in visible(pg, '#lkMsg').text_content(), f"Megaminx: {visible(pg, '#lkMsg').text_content()}")
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_backup_new():
            # everything added for alg parts survives a backup code: Also algs, the multi-alg and parts switches, linked statuses, custom algs
            ctx = r.context(); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.goto(site.url + '#case-OLL-37'); time.sleep(1)
            pg.evaluate("""() => { const d = JSON.parse(localStorage.getItem('cube-lab-333-v1')); d.prefs.multi = true; localStorage.setItem('cube-lab-333-v1', JSON.stringify(d)); }""")
            pg.reload(); time.sleep(1.5)
            visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(0.3)
            visible(pg, '#app3 [data-also="1"]').click(); time.sleep(0.3)
            visible(pg, '#caseBody [data-act="parts"]').click(); time.sleep(0.3)
            pg.goto(site.url + '#case-OLL-27'); time.sleep(1); visible(pg, '#caseBody [data-act="status"]').click(); time.sleep(0.3)
            visible(pg, '#cus3').fill("U R U R' U R U2 R' U"); visible(pg, '#app3 [data-act="savealg"]').click(); time.sleep(1.2)
            code = pg.evaluate("CubeLab.backupCode()"); ctx.close()
            ctx2 = r.context(); pg2 = r.page(ctx2, site.url); open_puzzle(pg2, '3'); time.sleep(0.5)
            pg2.evaluate("async c => CubeLab.restoreBackup(await CubeLab.parseBackup(c))", code); time.sleep(1.5)
            pg2.reload(); time.sleep(1.5)
            d3 = pg2.evaluate("JSON.parse(localStorage.getItem('cube-lab-333-v1'))"); d2 = pg2.evaluate("JSON.parse(localStorage.getItem('cll-lab-v1'))")
            check(d3['prefs'].get('multi') is True, 'multi-alg switch restored')
            check(d3.get('also', {}).get('OLL-37') == ["F R U' R' U' R U R' F'"], f"Also alg restored: {d3.get('also')}")
            check(d3['prefs'].get('parts') is True and pg2.evaluate("localStorage.getItem('cube-lab-parts')") == '1', 'Show parts switch restored')
            check(d3['custom'].get('OLL-27') == "R U R' U R U2 R' U" and d3['own'].get('OLL-27') == ["R U R' U R U2 R' U"], f"custom alg restored: {d3['custom'].get('OLL-27')}")
            s27 = d3['status'].get('OLL-27')
            check(s27 and d3['status'].get('2LK-CO-sune') == s27 and d2['status'].get('ORT-OLL-1') == s27, f"linked statuses restored: {s27}, {d3['status'].get('2LK-CO-sune')}, {d2['status'].get('ORT-OLL-1')}")
            check(not ctx2.errors, f'page errors: {ctx2.errors}'); ctx2.close()

        def t_review():
            def ids(pg, app, q):
                visible(pg, f'{app} #learnQ').fill(q); time.sleep(0.3)
                return pg.evaluate("a => [...document.querySelectorAll(a + ' .case')].filter(e => e.offsetParent).map(e => e.dataset.id)", app)
            ctx = r.context(viewport={'width': 1280, 'height': 609}); pg = r.page(ctx, site.url)
            # Cards start from CLL until a case in another group is started
            check(pg.evaluate("document.querySelector('#app2 #cardSummary').textContent").startswith('CLL'), '2x2 cards start from CLL')
            check(ids(pg, '#app2', 'sune 1') == ['CLL-Sune-1', 'EG1-Sune-1', 'EG2-Sune-1'], '2x2 search: sune 1')
            open_puzzle(pg, '3')
            for q, want in [('t perm', ['PLL-T']), ('tperm', ['PLL-T']), ('J perm', ['PLL-Ja', 'PLL-Jb']), ('oll 27', ['OLL-27']), ('OLL27', ['OLL-27']), ('f2l 1', ['F2L-1']), ('zzz', [])]:
                got = ids(pg, '#app3', q); check(got == want, f'search {q}: {got}')
            check('PLL-T' in ids(pg, '#app3', "R U R' U' R' F"), 'search by moves')
            # moves are found in every alg, not only the one on the card, and the card says which
            hit = lambda app, i: pg.evaluate("([a, i]) => { const e = [...document.querySelectorAll(a + ' .case')].find(x => x.offsetParent && x.dataset.id === i), h = e && e.querySelector('.qhit'); return h ? h.textContent : e ? '' : null; }", [app, i])
            check('OLL-26' in ids(pg, '#app3', "L' U' L U' L' U2 L"), 'a move search finds other algs'); check(hit('#app3', 'OLL-26') == "Alg 3: U L' U' L U' L' U2 L", f"and says which: {hit('#app3', 'OLL-26')}")
            check('OLL-26' in ids(pg, '#app3', "R U2 R' U' R U' R'") and hit('#app3', 'OLL-26') == '', 'nothing extra when it is the one on the card')
            ids(pg, '#app3', ''); check(pg.evaluate("document.querySelectorAll('.qhit').length") == 0, 'and the note goes when the search does')
            pg.evaluate("CubeLab.go('2')"); time.sleep(0.6); q2 = pg.evaluate("(() => { location.hash = '#case-CLL-Sune-1'; return 1; })()") and time.sleep(0.6) or pg.locator('#app2 #caseBody [data-alt="1"]').locator('xpath=ancestor::div[contains(@class,"altitem")]').locator('.alg, code').first.inner_text(); pg.evaluate("location.hash = '#learn'"); time.sleep(0.6)
            check('CLL-Sune-1' in ids(pg, '#app2', q2) and hit('#app2', 'CLL-Sune-1').startswith('Alg 2'), f"2x2 finds other algs: {q2!r} {hit('#app2', 'CLL-Sune-1')!r}"); ids(pg, '#app2', '')
            pg.evaluate("CubeLab.go('m', 'fto')"); time.sleep(0.8); pg.evaluate("location.hash = '#learn'"); time.sleep(0.5); found = None
            for cid in pg.evaluate("[...document.querySelectorAll('#appM article.case [data-mst]')].map(b => b.dataset.mst)"):
                pg.evaluate("h => { location.hash = h; }", '#case-' + cid); time.sleep(0.12)
                if pg.locator('#lkBody [data-lwatch]').count() > 1: found = cid, pg.locator('#lkBody .altitem').nth(1).locator('.alg, code').first.inner_text(); break
            pg.evaluate("location.hash = '#learn'"); time.sleep(0.5); pg.fill('#lpQ', found[1]); time.sleep(0.4); nt = pg.evaluate("i => { const b = document.querySelector(`#lpSets [data-mst=\"${i}\"]`), h = b && b.closest('.case').querySelector('.qhit'); return h ? h.textContent : null; }", found[0]); check(nt and nt.startswith('Alg 2'), f'FTO finds other algs: {found} {nt!r}'); pg.fill('#lpQ', ''); pg.evaluate("CubeLab.go('m', '444')"); time.sleep(0.5)
            pg.evaluate("CubeLab.go('3')"); time.sleep(0.6); pg.evaluate("location.hash = '#learn'"); time.sleep(0.5)
            # a new tab opens at its top
            pg.evaluate('scrollTo(0, 1500)'); time.sleep(0.3); pg.locator('#app3 nav.tabs a[href="#timer"]').click(); time.sleep(0.8)
            check(pg.evaluate('scrollY') == 0, 'Drill opens at the top')
            # the flashcard's buttons are in view on a short laptop window
            pg.goto(site.url + '#cards'); time.sleep(0.8); visible(pg, '#app3 [data-g="show"]').click(); time.sleep(1.2)
            check(pg.evaluate("document.querySelector('#app3 [data-g=\"h\"]').getBoundingClientRect().bottom <= innerHeight && scrollY === 0"), 'Got it is in view')
            # Settings stays open through every puzzle, and Done closes it everywhere
            view = "() => [...document.querySelectorAll('section.view')].find(e => e.offsetParent).id"
            visible(pg, '#app3 #gearBtn').click(); time.sleep(0.4); open_puzzle(pg, 'm'); check(pg.evaluate(view) == 'v-mprefs', 'Settings to More')
            open_puzzle(pg, '2'); check(pg.evaluate(view) == 'v-prefs', 'More settings to 2x2'); open_puzzle(pg, 'm'); visible(pg, '#mSetDone').click(); time.sleep(0.3); open_puzzle(pg, '3')
            check(pg.evaluate(view) == 'v-cards' or pg.evaluate(view) == 'v-learn', f'Done in More closes Settings: {pg.evaluate(view)}')
            # typed times in More
            open_puzzle(pg, 'm'); pg.goto(site.url + '#prefs'); time.sleep(0.6); visible(pg, '[data-men="type"]').click(); visible(pg, '#mSetDone').click(); time.sleep(0.6); box = visible(pg, '#mTypeIn')
            for t in ['4512', 'abc', '10523+', 'DNF']: box.fill(t); box.press('Enter'); time.sleep(0.3)
            got = pg.evaluate("JSON.parse(localStorage.getItem('cube-lab-more-v1')).events['444'].sessions[0].solves.map(x => x.slice(0, 2))")
            check(got == [[45120, 0], [65230, 1], [0, 2]], f'typed times in More: {got}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()
            # Attack on a phone: the list scrolls and touching it doesn't stop the clock; touching the clock does
            ctx = r.context(viewport={'width': 390, 'height': 760}, has_touch=True, is_mobile=True); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.goto(site.url + '#timer'); time.sleep(0.8); visible(pg, '#app3 [data-tk="atk"]').click(); time.sleep(0.5)
            pg.keyboard.down('Space'); time.sleep(0.6); pg.keyboard.up('Space'); time.sleep(0.6)
            cdp = ctx.new_cdp_session(pg) if hasattr(ctx, 'new_cdp_session') else pg.context.new_cdp_session(pg)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 200, 'y': 400}]})
            for y in range(380, 100, -20): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 200, 'y': y}]}); time.sleep(0.02)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(0.4)
            check(pg.evaluate("document.querySelector('#app3 #tBox').classList.contains('running') && document.querySelector('#app3 .atklist').scrollTop > 50"), 'Attack list scrolls while the clock runs')
            pg.touchscreen.tap(195, 700); time.sleep(0.5)
            check(pg.evaluate("!document.body.classList.contains('atkrun') && !document.querySelector('#app3 #tResult').hidden"), 'tapping the clock stops Attack')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_reset():
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url); J = pg.evaluate; KEYS = {'2': 'cll-lab-v1', '3': 'cube-lab-333-v1', 'm': 'cube-lab-more-v1'}
            # pagehide makes the page save right away. stamp and the like are bookkeeping that changes with every save
            get = lambda: J("() => { window.dispatchEvent(new Event('pagehide')); }") or {p: json.loads(J("k => localStorage.getItem(k)", k)) for p, k in KEYS.items()}
            bare = lambda d: {k: v for k, v in d.items() if k not in ('stamp', 'updatedAt', 'prefs')}; solves = lambda d: sum(len(x['solves']) for x in d.get('sessions') or []); more = lambda d, e: sum(len(x['solves']) for x in (d['events'].get(e) or {'sessions': []})['sessions'])
            now = int(time.time()) - 500
            FILL = """now => { const ss = (n, id = 's1') => [{id, name:'Mine', solves:Array.from({length:n}, (_, i) => [5000 + i, 0, now + i, "R U R'"])}];
              const two = {'2': {status:{'CLL-Sune-1':'learned', 'ORT-OLL-1':'learned'}, notes:{'CLL-Sune-1':'hi'}, sessions:ss(3), cur:'s1', prefs:{theme:'dark', insp:true, tcll:true, cn:true}}};
              CubeLab.restoreBackup({'3': {status:{'PLL-T':'mastered', 'PLL-H':'learning'}, times:{'PLL-T':[1.5, 1.6]}, cstat:{'PLL-T':{n:2, d:0, l:'oo'}}, prac:{f2l:[[9.1, now]]}, cards:{'PLL-T':{h:3, m:1}}, recog:{'PLL-T':[1.1]}, ol:{n:4, c:2}, notes:{'PLL-T':'mine'}, act:{'2026-12-01':3}, sessions:ss(4), cur:'s1', prefs:{theme:'dark', insp:true, zbll:true, cn:true, method:'roux', goals:{s1:9000}}},
                'm': {ev:'555', events:{'444':{sessions:ss(6), cur:'s1'}, '555':{sessions:ss(5), cur:'s1'}, r24:{sessions:ss(2), cur:'s1'}}, status:{'444-b4ll-1':'learned', '555-c5-1':'learned'}, times:{'444-b4ll-1':[2, 3], '555-c5-1':[4]}, cstat:{'444-b4ll-1':{g:2, m:1, cl:'hhm', n:2, d:0, l:'oo'}}, notes:{'444-b4ll-1':'four'},
                  prefs:{theme:'dark', insp:true, x_opa4:true, cView_444:'x', cSets_555:'c5', blind:false, goals:{'444:s1':50000, '555:s1':90000}}}}); CubeLab.restoreBackup(two); }"""
            J(FILL, now); time.sleep(0.8); before = get(); root = lambda: '#app' + J("CubeLab.current === 'm' ? 'M' : CubeLab.current"); q = lambda s: pg.locator(f'{root()} .rsBox {s}'); what = lambda: q('.rsWhat').inner_text()
            def openbox(ev):
                J("e => e === '2' || e === '3' ? CubeLab.go(e) : CubeLab.go('m', e)", ev); J("location.hash = 'prefs'"); time.sleep(0.5); J(f"document.querySelector('{root()} .rsBox').open = false"); time.sleep(0.15); J(f"document.querySelector('{root()} .rsBox').open = true"); time.sleep(0.3)
            cats = lambda *on: [q(f'[data-rc="{k}"]').click() for k in ('solves', 'learned', 'drills', 'cards', 'algs', 'settings') if q(f'[data-rc="{k}"]').is_enabled() and q(f'[data-rc="{k}"]').is_checked() != (k in on)]
            def puz(*on): [q(f'[data-rs="{b}"]').click() for b in q('.rsPick [data-rs]').evaluate_all("(l, on) => l.filter(x => x.dataset.rs !== '*' && (x.getAttribute('aria-pressed') === 'true') !== on.includes(x.dataset.rs)).map(x => x.dataset.rs)", list(on))]
            def erase(): q('.rsGo').click(); q('.rsGo').click(); pg.wait_for_function("r => /^(Erased|Couldn|There)/.test(document.querySelector(r + ' .rsMsg').textContent)", arg=root() + ' .rsBox', timeout=8000); time.sleep(0.5); return get()
            check(before['3']['status'].get('OLL-27') == 'learned' and before['2']['status'].get('ORT-OLL-1') == 'learned', 'linked cases start learned in both')
            # it opens on the puzzle you're on, with settings off, and one tap erases nothing
            openbox('3'); check(q('[aria-pressed="true"]').all_inner_texts() == ['3x3'] and not q('[data-rc="settings"]').is_checked() and q('[data-rc="solves"]').is_checked(), 'opens on the 3x3')
            check('4 solves' in what() and '3 drill times' in what() and '4 flashcard answers' in what() and '1 note' in what() and 'settings' not in what(), f'says what goes: {what()}')
            q('.rsGo').click(); time.sleep(0.2); check(bare(get()['3']) == bare(before['3']) and 'again' in q('.rsGo').inner_text(), 'one tap erases nothing'); q('[data-rs="444"]').click(); check('again' not in q('.rsGo').inner_text() and '10 solves' in what(), 'another pick starts over'); q('[data-rs="444"]').click()
            # each choice takes only its own things, and putting it back gives the same save again
            FIELD = {'solves': ['sessions', 'cur'], 'learned': ['status', 'lrn', 'rev'], 'drills': ['times', 'cstat', 'prac'], 'cards': ['cards', 'recog', 'ol', 'rd'], 'algs': ['notes']}
            for c, fs in FIELD.items():
                cats(c); a = erase(); same = [k for k in bare(before['3']) if k not in fs and a['3'].get(k) != before['3'][k]]; check(not same, f'erasing {c} changed {same}'); gone = a['3'].get(fs[0]) or {}; check(solves(a['3']) == 0 if c == 'solves' else not gone, f'{c} is gone: {gone}')
                check(('goals' not in a['3']['prefs']) == (c == 'solves') and a['3']['prefs']['zbll'] and all(bare(a[p]) == bare(before[p]) for p in '2m'), f'{c}: settings and other puzzles stay'); q('[data-rb]').first.click(); time.sleep(0.6); b = get()
                diff = [k for k in bare(before['3']) if b['3'].get(k) != before['3'][k]]; check(not diff and b['3']['prefs'].get('goals') == {'s1': 9000} and q('[data-rb]').count() == 0, f'{c} put back: {[(k, before["3"][k], b["3"].get(k)) for k in diff]}')
            # everything on the 3x3 but settings. The linked 2x2 case doesn't bring a status back after a reload, and the copy lasts through it
            cats('solves', 'learned', 'drills', 'cards', 'algs'); a = erase(); check(not a['3']['status'] and not a['3']['act'] and a['3']['prefs']['method'] == 'roux' and a['2']['status'] == before['2']['status'], 'the 3x3 is empty, settings and the 2x2 stay')
            pg.reload(); time.sleep(1.3); a = get(); check(not a['3']['status'] and a['2']['status'].get('ORT-OLL-1') == 'learned', 'still empty after a reload')
            # new things since then stay when it's put back
            J("now => { const k = 'cube-lab-333-v1', d = JSON.parse(localStorage.getItem(k)); d.status = {'PLL-T':'learning', 'PLL-Z':'learned'}; d.times = {'PLL-T':[9]}; d.notes = {'PLL-T':'new note'}; d.sessions = [{id:'s9', name:'Session 1', solves:[[7000, 0, now + 90, 'R']]}]; d.cur = 's9'; localStorage.setItem(k, JSON.stringify(d)); }", now); pg.reload(); time.sleep(1.3); openbox('3')
            check('3x3' in q('.rsItem').inner_text() and '7 days left' in q('.rsItem').inner_text(), 'listed under Recently erased'); q('[data-rb]').first.click(); time.sleep(0.7); a = get()['3']
            check(a['status']['PLL-T'] == 'mastered' and a['status'].get('PLL-Z') == 'learned' and a['times']['PLL-T'] == [1.5, 1.6, 9] and 'mine' in a['notes']['PLL-T'] and 'new note' in a['notes']['PLL-T'] and solves(a) == 5 and a['cur'] == 's9' and a['cards'] == before['3']['cards'], f'old and new are both there: {a["status"]} {a["times"]} {a["notes"]} {solves(a)}')
            # one of the other puzzles: the 5x5 and relays keep theirs. Flashcard and drill counts of a case come apart
            J(FILL, now); time.sleep(0.7); before = get(); openbox('444'); check(q('[aria-pressed="true"]').all_inner_texts() == ['4x4'] and '6 solves' in what() and '3 flashcard answers' in what(), f'the 4x4 counts its own: {what()}')
            cats('cards'); a = erase()['m']; check(a['cstat']['444-b4ll-1'] == {'n': 2, 'd': 0, 'l': 'oo'} and a['times'] == before['m']['times'], f"only flashcards: {a['cstat']}"); q('[data-rb]').first.click(); time.sleep(0.6); check(get()['m']['cstat'] == before['m']['cstat'], 'flashcards are back')
            cats('solves', 'learned', 'drills', 'cards', 'algs'); a = erase()['m']; check(more(a, '444') == 0 and more(a, '555') == 5 and more(a, 'r24') == 2 and a['status'] == {'555-c5-1': 'learned'} and a['times'] == {'555-c5-1': [4]} and not a.get('cstat') and not a.get('notes') and a['prefs']['goals'] == {'555:s1': 90000}, f"only the 4x4: {a['status']} {a['times']}")
            pg.locator('.toast button').first.click(); time.sleep(0.7); a = get()['m']; diff = [(k, before['m'].get(k), a.get(k)) for k in bare({**a, **before['m']}) if k != 'ev' and a.get(k) != before['m'].get(k)]; check(not diff and a['prefs']['goals'] == before['m']['prefs']['goals'], f'Undo puts the 4x4 back: {diff}')
            openbox('r24'); check(q('[aria-pressed="true"]').all_inner_texts() == ['Relays'] and not q('[data-rc="learned"]').is_enabled() and not q('[data-rc="settings"]').is_enabled(), 'relays only have solves'); a = erase()['m']; check(more(a, 'r24') == 0 and more(a, '444') == 6, 'only relays'); q('[data-rb]').first.click(); time.sleep(0.6)
            # settings: just that puzzle's own; the shared ones only with every puzzle picked
            openbox('3'); puz('3', '444'); cats('settings'); a = erase(); p3, pm = a['3']['prefs'], a['m']['prefs']; check('zbll' not in p3 and 'method' not in p3 and 'cn' not in p3 and p3['theme'] == 'dark' and p3['insp'] and p3['goals'] and pm.get('x_opa4') is False and 'cView_444' not in pm and pm.get('cSets_555') == 'c5' and pm['theme'] == 'dark' and a['2']['prefs']['cn'], f'own settings only: {p3} {pm}')
            check(all(bare(a[p]) == bare(before[p]) for p in '23') and a['m']['status'] == before['m']['status'], 'no progress went with them'); q('[data-rb]').first.click(); time.sleep(0.7); a = get(); check(a['3']['prefs'].get('method') == 'roux' and a['3']['prefs']['zbll'] and a['m']['prefs']['x_opa4'] is True and a['m']['prefs']['cView_444'] == 'x', 'settings are back')
            openbox('2'); q('[data-rs="*"]').click(); cats('solves', 'learned', 'drills', 'cards', 'algs', 'settings'); check('every puzzle' in what() and '20 solves' in what(), what()); pg.screenshot(path='/tmp/reset.png', full_page=True); a = erase()
            check(not any(a[p]['status'] for p in '23m') and solves(a['2']) + solves(a['3']) + sum(more(a['m'], e) for e in a['m']['events']) == 0 and not any('theme' in a[p]['prefs'] or 'insp' in a[p]['prefs'] for p in '23m') and J("document.documentElement.dataset.theme") is None, 'everything is empty and the theme is back to System')
            check(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'fits a phone'); q('[data-rb]').first.click(); time.sleep(0.9); a = get()
            check(a['2']['notes'] == {'CLL-Sune-1': 'hi'} and solves(a['3']) == 4 and more(a['m'], '555') == 5 and all(a[p]['prefs'].get('theme') == 'dark' and a[p]['prefs'].get('insp') for p in '23m') and J("document.documentElement.dataset.theme") == 'dark', 'everything is back, settings too')
            # two taps delete a copy for good; old ones go by themselves; no room for a copy means nothing is erased until you say so
            openbox('2'); erase(); q('[data-rf]').first.click(); check(q('[data-rf]').count() == 1, 'one tap keeps it'); q('[data-rf]').first.click(); check(q('[data-rf]').count() == 0, 'two delete it')
            J(FILL, now); time.sleep(0.6); openbox('2'); erase(); J("() => { const k = 'cube-lab-erased-v1', l = JSON.parse(localStorage.getItem(k)); l[0].at -= 8*864e5; localStorage.setItem(k, JSON.stringify(l)); }"); pg.reload(); time.sleep(1.2); check(J("localStorage.getItem('cube-lab-erased-v1')") is None, 'gone after 7 days')
            J(FILL, now); time.sleep(0.6); openbox('2'); J("() => { const f = Storage.prototype.setItem; window.unblock = () => { Storage.prototype.setItem = f; }; Storage.prototype.setItem = function(k, v){ if (k === 'cube-lab-erased-v1') throw new Error('full'); return f.call(this, k, v); }; }"); a = erase(); check(solves(a['2']) == 3 and 'without a copy' in q('.rsGo').inner_text(), 'nothing is erased without room for a copy'); q('.rsGo').click(); time.sleep(0.8); check(solves(get()['2']) == 0, 'until you say so')
            J("unblock()"); pg.locator('.toast button').first.click(); time.sleep(0.7); check(solves(get()['2']) == 3, 'and Undo still works'); check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_two_tabs():
            K3, KM = 'cube-lab-333-v1', 'cube-lab-more-v1'
            ctx = r.context(); a = r.page(ctx, site.url); open_puzzle(a, '3'); b = r.page(ctx, site.url)
            get = lambda k=K3: a.evaluate('k => JSON.parse(localStorage.getItem(k))', k)
            learn = lambda pg: pg.evaluate("() => { const b = [...document.querySelectorAll('[data-nxstart]')].find(e => e.offsetParent); b.click(); return b.dataset.nxstart; }")
            # the case that used to lose progress: start a case in each tab
            one = learn(a); time.sleep(0.8); two = learn(b); time.sleep(0.6)
            check(one != two, 'the second tab saw the first one start its case and moved on to the next')
            check(get()['status'] == {one: 'learning', two: 'learning'}, f"both tabs' cases are kept: {get()['status']}")
            # at the same moment, before either has saved
            a.goto(site.url + '#solve'); b.goto(site.url + '#solve'); set_entry(a, site.url, 'type'); b.reload(); time.sleep(1.2)
            typ = lambda pg, v: (visible(pg, '#sTypeIn3').fill(v), visible(pg, '#sTypeGo').click())
            typ(a, '1111'); typ(b, '2222'); time.sleep(0.8); typ(a, '3333'); time.sleep(0.8)
            times = lambda: sorted(x[0] for z in get()['sessions'] for x in z['solves'])
            check(times() == [11110, 22220, 33330], f'solves from both tabs, none twice: {get()["sessions"]}')
            check(len(get()['sessions']) == 1, f"one session, not an extra empty one: {[z['name'] for z in get()['sessions']]}")
            # reset in one tab: the other must not bring the old progress back
            a.goto(site.url + '#prefs'); time.sleep(0.5); a.locator('#app3 .rsBox > summary').click(); time.sleep(0.2)
            go = a.locator('#app3 .rsGo'); go.click(); go.click(); time.sleep(0.7)
            check(not get()['status'] and times() == [], 'reset clears it')
            typ(b, '4444'); time.sleep(0.8); check(not get()['status'] and times() == [44440], f"only the new solve after a reset: {get()['status']} {times()}")
            # Undo brings the old ones back and keeps the solve made since
            a.locator('.toast button').first.click(); time.sleep(0.8)
            check(times() == [11110, 22220, 33330, 44440] and len(get()['status']) == 2, f"undo after another tab's solve: {times()} {get()['status']}")
            check(not ctx.errors, f'page errors: {ctx.errors}')
            # the merge itself, two tabs that both have unsaved changes: M(base, tab 1, tab 2) saves 1 then 2, then loads 1 again
            M = lambda base, one, two: a.evaluate("""([base, one, two]) => { const K = 'cube-lab-test', S = JSON.stringify; localStorage.setItem(K, S(base));
              const tab = d => { const D = JSON.parse(S(base)), t = makeTabSync({K, D, busy: () => false, refresh(){}}); t.start(S(base)); for (const k of Object.keys(D)) delete D[k]; Object.assign(D, JSON.parse(S(d))); return {D, t}; };
              const x = tab(one), y = tab(two); x.t.write(); y.t.write(); x.t.take(); const same = S(x.D) === localStorage.getItem(K) || S(Object.entries(x.D).sort()) === S(Object.entries(JSON.parse(localStorage.getItem(K))).sort());
              // saving again with nothing new changes nothing
              const was = localStorage.getItem(K); x.t.write(); y.t.write(); const calm = localStorage.getItem(K) === was; localStorage.removeItem(K); return [JSON.parse(was), same, calm]; }""", [base, one, two])
            def merged(what, base, one, two, want):
                got, same, calm = M(base, one, two)
                check(got == want, f'{what}: {got}'); check(same and calm, f'{what}: both tabs should end up the same and settle ({same}, {calm})')
            sv = lambda i: [1000 + i, 0, 100 + i, f'R{i}']; se = lambda *n, **k: {'id': 's1', 'name': 'A', 'solves': [sv(i) for i in n], **k}
            merged('a custom alg deleted in one tab stays deleted', {'custom': {'x': 'R U', 'y': 'F'}, 'notes': {}}, {'custom': {'y': 'F'}, 'notes': {}}, {'custom': {'x': 'R U', 'y': 'F'}, 'notes': {'x': 'hi'}}, {'custom': {'y': 'F'}, 'notes': {'x': 'hi'}})
            merged('the same, deleted in the tab that saves last', {'custom': {'x': 'R U'}, 'notes': {}}, {'custom': {'x': 'R U'}, 'notes': {'x': 'hi'}}, {'custom': {}, 'notes': {}}, {'custom': {}, 'notes': {'x': 'hi'}})
            merged('one tab deletes a solve, the other adds one', {'sessions': [se(1, 2)]}, {'sessions': [se(2)]}, {'sessions': [se(1, 2, 3)]}, {'sessions': [se(2, 3)]})
            merged('a penalty and a new solve', {'sessions': [se(1)]}, {'sessions': [{**se(1), 'solves': [[1001, 2, 101, 'R1']]}]}, {'sessions': [se(1, 2)]}, {'sessions': [{**se(1), 'solves': [[1001, 2, 101, 'R1'], sv(2)]}]})
            merged('new solves go in date order', {'sessions': [se(1)]}, {'sessions': [se(1, 3)]}, {'sessions': [se(1, 2)]}, {'sessions': [se(1, 2, 3)]})
            merged('a session deleted in one tab stays deleted', {'sessions': [se(1), {**se(5), 'id': 's2'}]}, {'sessions': [se(1)]}, {'sessions': [se(1, 2), {**se(5), 'id': 's2'}]}, {'sessions': [se(1, 2)]})
            merged('the same file imported in both tabs counts once', {'sessions': [se(1)]}, {'sessions': [se(1, 2, 3)]}, {'sessions': [se(1, 2, 3)]}, {'sessions': [se(1, 2, 3)]})
            merged('times and counts for one case add up', {'times': {'x': [1, 2]}, 'cstat': {'x': {'n': 2, 'd': 0}}}, {'times': {'x': [1, 2, 3]}, 'cstat': {'x': {'n': 3, 'd': 0}}}, {'times': {'x': [1, 2, 4]}, 'cstat': {'x': {'n': 4, 'd': 1}}}, {'times': {'x': [1, 2, 3, 4]}, 'cstat': {'x': {'n': 5, 'd': 1}}})
            merged('a reset in one tab, one new time in the other', {'times': {'x': [1, 2]}, 'cstat': {'x': {'n': 2}}, 'status': {'x': 'learned'}}, {'times': {}, 'cstat': {}, 'status': {}}, {'times': {'x': [1, 2, 3]}, 'cstat': {'x': {'n': 3}}, 'status': {'x': 'learned'}}, {'times': {'x': [3]}, 'cstat': {'x': {'n': 1}}, 'status': {}})
            # More, through the page
            a.goto(site.url + '#solve'); open_puzzle(a, 'm'); open_puzzle(b, 'm'); mt = lambda pg, v: (visible(pg, '#appM .typebox input').fill(v), visible(pg, '#appM .typebox .btn').click())
            mt(a, '5555'); mt(b, '6666'); time.sleep(0.6); mt(a, '7777'); time.sleep(0.5)
            got = sorted(x[0] for e in get(KM)['events'].values() for z in e['sessions'] for x in z['solves']); check(got == [55550, 66660, 77770], f'More keeps both: {got}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        READ = """() => { const pz = CubeLab.current, A = document.getElementById(pz === 'm' ? 'appM' : 'app' + pz), q = s => A.querySelector(s), t = e => e && !e.hidden ? e.textContent.replace(/\\s+/g, ' ').trim() : null, all = s => [...A.querySelectorAll(s)];
          const v = all((pz === 'm' ? '#mStats' : '#sStats') + ' > .v').map(t), o = {rows: [], ok: !/NaN|undefined|Infinity|null|60\\.00(?!\\d)/.test(A.querySelector(pz === 'm' ? '#v-more' : '#v-solve').innerText)}; while (v.length) o.rows.push(v.splice(0, 3));
          const three = b => b ? [...b.querySelectorAll('.splits.three b')].map(t) : [];
          if (pz === 'm') return Object.assign(o, {cons: three(q('#mConsBody')), blind: t(q('#mBlind'))});
          return Object.assign(o, {split: q('#sSplitPanel').hidden ? [] : all('#sSplitBars .splits > span').map(e => [t(e.querySelector('b')), t(e.querySelector('small')), e.querySelector('.sbest') ? t(e.querySelector('.sbest')) : '']), line: t(q('.stepline')) || ''}); }"""
        STATS = """() => { const A = document.getElementById('app' + CubeLab.current), q = s => A.querySelector(s), t = e => e && !e.hidden ? e.textContent.replace(/\\s+/g, ' ').trim() : null, all = s => [...A.querySelectorAll(s)];
          return {ok: !/NaN|undefined|Infinity/.test(q('#v-stats').innerHTML), none: t(q('#stNone')), shown: !q('#sTrend').hidden, days: all('#sTrendChart title').map(t), pbs: all('#sPbList > div').map(d => [...d.children].map(t).join('|')),
            cons: q('#sCons').hidden ? null : all('#sConsBody .splits.three b').map(t), consT: t(q('#sConsBody .rec')), brk: q('#sBreak').hidden ? null : t(q('#sBreakSum')), learn: q('#sLearn').hidden ? null : t(q('#sLearnSum')), drill: q('#sDrill').hidden ? null : t(q('#sDrillNote')),
            clip: all('#v-stats svg text').filter(e => e.getBoundingClientRect().left < e.closest('svg').getBoundingClientRect().left - .5).length, wide: document.documentElement.scrollWidth > innerWidth}; }"""

        def t_stats():
            """Every number on Solve, Stats and More against a separate calculation (tests/stats_check.py)."""
            ctx = r.context(timezone_id='America/Chicago', locale='en-US', reduced_motion='reduce'); pg = r.page(ctx, site.url); rnd = random.Random(int(os.environ.get('SEED', '7'))); now = int(time.time()) - 60; done = 0
            ses = lambda *lists, comp=(): [dict(id=f's{i}', name=f'Session {i + 1}', solves=l, **({'comp': True} if i in comp else {})) for i, l in enumerate(lists)]
            def go(h): pg.evaluate('h => { location.hash = h; }', h); time.sleep(0.12)
            def one(pz, sessions, cur, what, filt=None, meth='cfop'):
                nonlocal done; prefs = {'method': meth, **({'sFilt': filt} if filt else {})}
                go('#solve'); pg.evaluate('([pz, d]) => CubeLab.restoreBackup({[pz]: d})', [pz, {'status': {}, 'sessions': sessions, 'cur': cur, 'prefs': prefs}]); time.sleep(0.08)
                used = pz == '3' and (meth == 'roux' or any(SC.method(x) == 'roux' for z in sessions for x in z['solves'])); f = filt if used and filt in ('cfop', 'roux') else None
                keep = (lambda x: SC.method(x) == f) if f else (lambda x: True); m = None if pz == '2' else f or meth
                got = pg.evaluate(READ); any_ = any(z['solves'] for z in sessions)
                check(got['ok'], f'{what}: a broken number on Solve')
                if any_: check(got['rows'] == SC.grid(sessions, cur, keep=keep), f"{what}: averages\n page {got['rows']}\n want {SC.grid(sessions, cur, keep=keep)}")
                sp = SC.splits(sessions, cur, SC.STEPS[m or '2'], m)
                check((got['split'], got['line']) == (sp or ([], '')), f"{what}: splits\n page {got['split']} {got['line']}\n want {sp}")
                go('#stats'); got = pg.evaluate(STATS); has, days, pbs = SC.trend(sessions, cur, keep); here = [x for x in next(z for z in sessions if z['id'] == cur)['solves'] if keep(x)]; cs = SC.spread(here)
                check(got['ok'] and not got['clip'] and not got['wide'], f"{what}: Stats page: clean {got['ok']}, labels cut off {got['clip']}, too wide {got['wide']}")
                check(got['shown'] == has and bool(got['none']) != has, f"{what}: empty message {got['none']}")
                if has: check((got['days'], got['pbs']) == (days, pbs), f"{what}: by day\n page {got['days']} {got['pbs']}\n want {days} {pbs}")
                for k in (5, 12):
                    if not has: break
                    pb = pg.evaluate("k => { const A = document.getElementById('app' + CubeLab.current); A.querySelector(`#sPbK [data-pbk=\"${k}\"]`).click(); return [...A.querySelectorAll('#sPbList > div')].map(d => [...d.children].map(e => e.textContent.replace(/\\s+/g, ' ').trim()).join('|')); }", k); check(pb == SC.pb_runs(sessions, cur, k, keep), f"{what}: ao{k} bests\n page {pb}\n want {SC.pb_runs(sessions, cur, k, keep)}")
                kind = bool(next(z for z in sessions if z['id'] == cur).get('comp')); some = any(keep(x) for z in sessions if bool(z.get('comp')) == kind for x in z['solves'])
                check(got['cons'] == (None if not some else cs[0] if cs else []), f"{what}: consistency page {got['cons']} want {cs}")
                if cs: check(f'last {cs[1]} ' in got['consT'] and (f'leaving out {cs[2]} DNF' in got['consT']) == (cs[2] > 0), f"{what}: {got['consT']}")
                done += 1
            X = lambda ms, p=0, ago=0, *rest: [ms, p, now - ago, "R U", *rest]
            for pz in ['2', '3']:
                open_puzzle(pg, pz)
                edge = {'nothing yet': [], 'one solve': [X(9870)], 'one DNF': [X(9870, 2)], 'a DNF with no time': [X(0, 2)], 'all DNFs': [X(9000 + i, 2, 50 - i) for i in range(12)], '4 solves': [X(8000 + i * 10, 0, 9 - i) for i in range(4)],
                        '5 the same': [X(10000, 0, 9 - i) for i in range(5)], '5 with a DNF': [X(8000 + i * 70, 2 if i == 2 else 0, 9 - i) for i in range(5)], 'two DNFs in 5': [X(8000 + i * 70, 2 if i in (1, 4) else 0, 9 - i) for i in range(5)],
                        'rounds up to a minute': [X(59990 + 10 * (i % 2), 0, 9 - i) for i in range(5)], 'rounds up to two minutes': [X(v, 0, 9 - i) for i, v in enumerate([119990, 120000, 119990, 120000, 120000])], 'around a minute': [X(55000 + i * 1370, 1 if i % 5 == 0 else 0, (20 - i) * 86400) for i in range(20)],
                        'over ten minutes': [X(600000 + i * 7770, 0, (9 - i) * 86400) for i in range(9)], 'very fast': [X(490 + i * 30, 0, (9 - i) * 86400) for i in range(9)], 'odd milliseconds': [X(12345 + i * 7, 0, 9 - i) for i in range(12)], 'no dates': [[9000 + i * 10, 0, 0, ''] for i in range(6)],
                        'days either side of midnight': [X(9000 + i * 100, 0, 3600 * 7 * (14 - i)) for i in range(14)]}
                for name, l in edge.items(): one(pz, ses(l), 's0', f'{pz}x{pz}, {name}')
                for name, l in edge.items(): one(pz, ses(l, SC.make(rnd, 7, pz, now), comp=(0,)), 's0', f'{pz}x{pz} competition, {name}')
                one(pz, ses([], SC.make(rnd, 30, pz, now)), 's0', f'{pz}x{pz}, empty session beside a full one')
                for n in [11, 12, 13, 49, 50, 51, 52, 99, 100, 101, 103, 240]: one(pz, ses(SC.make(rnd, n, pz, now, dnf=0 if n % 2 else .08)), 's0', f'{pz}x{pz}, {n} solves')
                for i in range(int(os.environ.get('ROUNDS', '12'))):
                    s_ = ses(*[SC.make(rnd, rnd.choice([0, 3, 14, 60, 130]), pz, now, dnf=rnd.choice([0, .05, .4]), hi=rnd.choice([15000, 90000]), days=rnd.choice([1, 9, 45])) for _ in range(3)], comp=rnd.sample(range(3), rnd.randrange(3)))
                    one(pz, s_, f's{rnd.randrange(3)}', f'{pz}x{pz}, random {i}')
            # Roux, CFOP and both in one session, with every filter
            for i, (mix, meth) in enumerate([(1., 'roux'), (.5, 'roux'), (.5, 'cfop'), (0., 'roux'), (.1, 'cfop')]):
                for filt in ['all', 'cfop', 'roux']:
                    for n in (4, 70): one('3', ses(SC.make(rnd, n, '3', now, roux=mix), SC.make(rnd, 20, '3', now, roux=mix)), 's0', f'3x3 {meth}, {mix:.0%} Roux, showing {filt}, {n} solves', filt, meth)
            # every skip there is, in each method
            for meth, masks in [('cfop', [4, 8, 12]), ('roux', [4])]:
                for k in masks: one('3', ses([X(20000 + j * 130, 0, 20 - j, [2000 + j * 40, 11000, 15000 + j * 9], k, *(['r'] if meth == 'roux' else [])) for j in range(8)]), 's0', f'3x3 {meth}, skip {k} on every solve', None, meth)
            check(not ctx.errors, f'page errors: {ctx.errors}')
            # More: every event, blind included
            open_puzzle(pg, 'm'); go('#stats'); evs = ['444', '555', '666', '777', 'pyram', 'skewb', 'minx', 'sq1', '333oh', 'fto', '333bf', '444bf']
            for ev in evs:
                for i, n in enumerate([0, 1, 4, 5, 12, 55, 130]):
                    lo, hi = ((30000, 400000) if ev in ('444', '555', '666', '777', 'minx', '333bf', '444bf') else (2000, 20000)); bl = ev.endswith('bf'); s_ = ses(SC.make(rnd, n, 'm', now, lo, hi, dnf=.5 if bl else .08), SC.make(rnd, 9, 'm', now, lo, hi), comp=(0,) if i % 2 else ())
                    if bl: s_ = [{**z, 'solves': [x + [x[0] // 30 * 10] if j % 3 else x for j, x in enumerate(z['solves'])]} for z in s_]
                    pg.evaluate("d => CubeLab.restoreBackup({m: d})", {'ev': ev, 'events': {ev: {'sessions': s_, 'cur': 's0'}}, 'prefs': {'blind': True}}); pg.evaluate("() => { document.querySelector('#appM #mCons').open = true; }"); time.sleep(0.08)
                    got = pg.evaluate(READ); want = SC.grid(s_, 's0', bl); cs = SC.spread(s_[0]['solves'] or s_[1]['solves']);   # an empty session shows the next one with solves
                    check(got['ok'] and got['rows'] == want, f"More {ev}, {n} solves\n page {got['rows']}\n want {want}"); check(got['cons'] == (cs[0] if cs else []), f"More {ev}, {n} solves: consistency {got['cons']}, want {cs}")
                    has, days, pbs = SC.trend(s_, 's0'); some = any(x[1] != 2 for z in s_ if bool(z.get('comp')) == bool(i % 2) for x in z['solves'])
                    pr = pg.evaluate("() => { const A = document.querySelector('#appM'), t = e => e.textContent.replace(/\\s+/g, ' ').trim(), o = {hidden: A.querySelector('#lsTrend').hidden, days: [...A.querySelectorAll('#lsChart title')].map(t)}; for (const k of ['5', '12', 's']){ A.querySelector(`#mPbK [data-pbk=\"${k}\"]`)?.click(); o[k] = [...A.querySelectorAll('#mPbList > div')].map(d => [...d.children].map(t).join('|')); } return o; }")
                    check(pr['hidden'] == (not some), f'More {ev}, {n} solves: Progress hidden {pr["hidden"]}')
                    if some: check((pr['days'], pr['s'], pr['5'], pr['12']) == (days, pbs, SC.pb_runs(s_, 's0', 5), SC.pb_runs(s_, 's0', 12)), f"More {ev}, {n} solves: progress\n page {pr}\n want {days} {pbs}")
                    if bl and n:
                        ok = [x for x in s_[0]['solves'] if x[1] != 2]; sp = [x for x in ok if len(x) > 4]; mean = lambda l: SC.fmt(sum(l) / len(l)) if l else SC.DASH
                        w = f"Success rate{len(ok)} of {n} ({int(100 * len(ok) / n + .5)}%)Average success{mean([SC.val(x) for x in ok])}" + (f"Average memo{mean([x[4] for x in sp])}Average solving{mean([x[0] - x[4] for x in sp])}" if sp else ''); check(got['blind'] == w, f"More {ev}: {got['blind']} want {w}")
                    done += 1
            check(not ctx.errors, f'page errors: {ctx.errors}'); print(f'      {done} sets of solves checked'); ctx.close()

        def t_stats_use():
            """Using it: tab, folding, live updates, sessions, filter, drills, algs learned, DNFs without a time."""
            ctx = r.context(timezone_id='America/Chicago', locale='en-US'); pg = r.page(ctx, site.url); now = int(time.time()) - 60; get = lambda k='cube-lab-333-v1': json.loads(pg.evaluate('k => localStorage.getItem(k)', k))
            open_puzzle(pg, '3'); visible(pg, 'nav.tabs a[href="#stats"]').click(); time.sleep(0.6)
            check('No practice solves yet' in visible(pg, '#stNone').inner_text() and pg.locator('#app3 #v-stats details:visible').count() == 0, 'a new user sees one line, not empty charts')
            # OLL 27 and its 2-look twin are one case; the 2x2 has its own list
            day = 86400000; ms = int(time.time() * 1000)
            pg.evaluate('d => CubeLab.restoreBackup(d)', {'3': {'status': {'OLL-27': 'learned', 'PLL-T': 'mastered', 'PLL-Y': 'learning', 'F2L-1': 'learned'}, 'lrn': {'PLL-T': [ms - 9 * day, ms - 2 * day], 'F2L-1': [ms - 4 * day, 0]}, 'sessions': [{'id': 'a', 'name': 'Main', 'solves': [[20000 + i * 100, 0, now - (6 - i) * 86400, 'R U'] for i in range(6)]}, {'id': 'b', 'name': 'Comp 1', 'comp': True, 'solves': [[15000, 0, now, 'R U']]}], 'cur': 'a',
              'prac': {'cross-any': [[4, now - 2 * 86400], [2, now - 2 * 86400], [2.5, now]], 'f2l': [[8, now]]}, 'prefs': {}}}); time.sleep(0.8)
            tx = lambda s: pg.locator(f'#app3 {s}').inner_text()
            twins = [k for k in get()['status'] if get()['status'][k] in ('learned', 'mastered')]; check(len(twins) == 5, f'OLL 27 brings its CFOP and Roux 2-look twins: {twins}')
            check(tx('#sLearnSum') == '3 learned, 1 mastered', f"twins count once: {tx('#sLearnSum')}")
            check('went from 3.00 to 2.50' in tx('#sDrillNote'), tx('#sDrillNote')); pg.locator('#app3 #sDrillPick button', has_text='F2L').click(); time.sleep(0.2); check('F2L: 1 solve so far' in tx('#sDrillNote'), tx('#sDrillNote'))
            # sessions: picking the competition one switches what the page counts, and Solve follows
            check(pg.locator('#app3 #stSess').is_hidden(), 'one session of a kind needs no picker'); pg.locator('#app3 #stType [data-sttype="c"]').click(); time.sleep(0.3); check('competition session' in tx('#sTrendNote') and 'in Main' not in tx('#sConsBody'), tx('#sTrendNote'))
            pg.goto(site.url + '#solve'); time.sleep(0.6); check(pg.locator('#app3 #sSess').input_value() == 'b', 'Solve shows the picked session'); pg.locator('#app3 #sSess').select_option('a')
            # a new solve shows up when you come back, with no reload
            set_entry(pg, site.url, 'type'); visible(pg, '#sTypeIn3').fill('1234'); visible(pg, '#sTypeGo').click(); time.sleep(0.5)
            visible(pg, '.morestats').click(); time.sleep(0.6); check('12.34' in tx('#sPbList') and 'Your last 7 solves in Main' in tx('#sConsBody'), 'the new solve is counted')
            # slowest cases: over your usual for the set, ranked by that times how often the case comes up; tapping one drills it
            check(pg.locator('#app3 #sSlow').is_hidden(), 'no slowest cases without drill times')
            T = lambda v, n=3: [v] * n
            pg.evaluate('d => CubeLab.restoreBackup(d)', {'3': {**get(), 'times': {'PLL-T': T(2), 'PLL-H': T(3), 'PLL-Ua': T(1), 'PLL-Ub': T(1), 'PLL-Y': T(1), 'PLL-Z': T(1), 'PLL-Ga': T(9, 2), 'OLL-1': T(9), 'OLL-2': T(1)}}}); time.sleep(0.6)
            rows = pg.evaluate("[...document.querySelectorAll('#app3 .slowrow')].map(e => e.innerText.replace(/\\s+/g, ' ').trim())")
            check(len(rows) == 2 and rows[0].startswith('T perm 1 in 18 solves') and '+1.00' in rows[0] and rows[1].startswith('H perm 1 in 72 solves'), f'slowest cases: {rows}')
            pg.locator('#app3 .slowrow').first.click(); time.sleep(0.8); check(pg.url.endswith('#timer') and 'T perm' in pg.locator('#app3 #v-timer').inner_text(), 'tapping one opens its drill'); pg.goto(site.url + '#stats'); time.sleep(0.6)
            # a folded section stays folded after a reload
            pg.locator('#app3 #sCons > summary').click(); time.sleep(0.6); pg.reload(); time.sleep(1.4); is_open = lambda s: pg.locator(f'#app3 {s}').evaluate('e => e.open'); check(not is_open('#sCons') and is_open('#sLearn'), 'folded sections are remembered'); pg.locator('#app3 #sCons > summary').click(); time.sleep(0.5); check(pg.locator('#app3 #sConsBody svg').count() == 1, 'opens again')
            # a DNF typed without a time can't turn into a 0.00 record
            for app, k in [('#app3', 'cube-lab-333-v1'), ('#appM', 'cube-lab-more-v1')]:
                if app == '#appM': open_puzzle(pg, 'm')
                pg.goto(site.url + '#solve'); time.sleep(0.8); visible(pg, f'{app} .typebox input').fill('dnf'); visible(pg, f'{app} .typebox .btn').click(); time.sleep(0.5)
                pg.locator(f'{app} [data-spen="0"], {app} [data-mpen="0"]').first.click(); time.sleep(0.6); check('without a time' in pg.locator('.toast').first.inner_text(), 'says why')
                check('0.00' not in pg.locator(f'{app} {"#mStats" if app == "#appM" else "#sStats"}').inner_text(), 'no 0.00 best')
            # every width: tabs fit, nothing runs off the side; and both themes draw
            open_puzzle(pg, '3'); pg.goto(site.url + '#stats')
            for w in [320, 360, 375, 390, 768, 1280]:
                pg.set_viewport_size({'width': w, 'height': 844}); time.sleep(0.5); fit = pg.evaluate("() => { const n = document.querySelector('#app3 nav.tabs'), l = n.querySelector('a:last-of-type').getBoundingClientRect(); return [n.scrollWidth <= n.clientWidth, document.documentElement.scrollWidth <= innerWidth, Math.round(n.getBoundingClientRect().right - l.right)]; }")
                # some room to spare, since letters come out a little wider in some browsers
                check(fit[1] and (w < 360 or fit[0] and fit[2] >= 12), f'{w}px wide: tabs fit {fit[0]} with {fit[2]}px to spare, page fits {fit[1]}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_onelook_look():
            """One-look's buttons match the rest of the site on both puzzles, and every step still works."""
            ctx = r.context(); pg = r.page(ctx, site.url)
            for pz, st, go, arm, x in [('2', '#olStage', '#olGo', '#olArm', 'olx'), ('3', '#o3Stage', '#o3Go', '#o3Arm', 'o3x')]:
                open_puzzle(pg, pz); pg.goto(site.url + '#onelook'); time.sleep(0.8); A = f'#app{pz} '
                def plain(w): check(pg.locator(f'{A}{st} .btn.yellow').count() == 0, f'{pz}x{pz} {w}: no yellow buttons')
                check(pg.locator(f'{A}{st} .o3intro .o3pic svg').count() == 1, f'{pz}x{pz}: start screen has its picture'); plain('start')
                pg.keyboard.press('Space'); pg.wait_for_function(f"() => {{ const b = document.querySelector('{A}{arm}'); return b && !b.disabled; }}", timeout=20000); plain('scramble')
                pg.locator(A + arm).click(); time.sleep(0.4); plain('round'); pg.locator(f'{A}{st} [data-{x}="skip"]').click(); time.sleep(0.3); plain('answer')
                check('Skipped' in pg.locator(f'{A}{st} .verdict').inner_text(), 'Skip shows the answer'); pg.locator(f'{A}{st} [data-{x}="home"]').click(); time.sleep(0.3); check(pg.locator(f'{A}{st} .o3intro').count() == 1, 'Home goes back')
                if pz == '2':
                    pg.locator('#app2 #olSettings > summary').click(); time.sleep(0.4)   # it slides open, and a tap can miss while it moves
                    for d, w in [('hard', '20 seconds'), ('mixed', '10 to 20 seconds'), ('full', '15 seconds')]:
                        pg.locator(f'#app2 [data-od="{d}"]').click(); time.sleep(0.3); check(w in pg.locator('#app2 #olStage').inner_text(), f'{d}: {pg.locator("#app2 #olStage").inner_text()}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_details_known():
            """A 3x3 Details page names the algs you know by their 3x3 names first (CMLL L 3 is the same alg as OLL 35, Fish salad)."""
            ctx = r.context(reduced_motion='reduce'); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            def body(three, i='CMLL-L-3'):
                pg.evaluate("s => CubeLab.restoreBackup({'2': {status: {'CLL-L-3': 'learned'}}, '3': {status: s, prefs: {method: 'roux'}}})", three); time.sleep(0.5)
                pg.evaluate("() => { location.hash = 'learn'; }"); time.sleep(0.4); pg.evaluate("i => { location.hash = 'case-' + i; }", i); time.sleep(0.6); return pg.locator('#app3 #caseBody').inner_text()
            t = body({'OLL-35': 'mastered'}); check('Same as Fish salad' in t and t.index('Same as Fish salad') < t.index('Same corners as 2x2 CLL L 3'), f'the OLL you know is named first: {t[:300]}')
            t = body({}); check('Same as 2x2 CLL L 3' in t and 'Same as Fish salad' not in t, f'only the 2x2 one known: {t[:300]}')
            t = body({'OLL-35': 'mastered', 'CMLL-L-3': 'mastered'}); check('Same as' not in t and 'Same corners' not in t, f'mastered cases have no hints: {t[:300]}')
            # what you know doesn't depend on the method, or on which extra sets are on
            K = lambda prefs: pg.evaluate("p => { CubeLab.restoreBackup({'3': {status: {'OLL-35': 'mastered', 'PLL-T': 'learned', 'COLL-L-1': 'learned', 'CMLL-T-1': 'learned'}, prefs: p}}); return new Promise(r => setTimeout(() => r(AlgParts.known('3').map(e => e.id).filter(i => !i.startsWith('CLL')).sort()), 500)); }", prefs)
            ks = [K(p) for p in ({'method': 'roux'}, {'method': 'cfop'}, {'method': 'cfop', 'coll': True})]; check(ks[0] == ks[1] == ks[2] and {'OLL-35', 'PLL-T', 'COLL-L-1', 'CMLL-T-1'} <= set(ks[0]), f'known algs change with settings: {ks}')
            t = body({'OLL-35': 'mastered'}, 'OLL-35'); check('CLL L 3' not in t, f'OLL 35 never calls itself CLL L 3: {t[:300]}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_near():
            """Algs that are almost a whole alg you know (F perm is T perm with a setup), in every set."""
            ctx = r.context(reduced_motion='reduce'); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            def body(i, st, st2=None, prefs=None, own=None):
                pg.evaluate("() => { location.hash = 'learn'; }"); pg.evaluate("([a, b, p, own]) => CubeLab.restoreBackup({'2': {status: b}, '3': {status: a, prefs: p, custom: own}})", [st, st2 or {}, prefs or {}, own or {}]); time.sleep(0.6)
                pg.evaluate("i => { location.hash = 'case-' + i; }", i); time.sleep(0.5); return pg.evaluate("() => { const b = document.querySelector('#app3 #caseBody .chero'), h = b.querySelector('.apin'), n = b.querySelector('.near small'); return h ? h.textContent : n ? 'box: ' + n.textContent : ''; }")
            got = body('PLL-F', {'PLL-T': 'learned'}); check(got == "box: T perm ✓ without its last F'", got)
            # it's boxed right in the alg, with what's left on either side
            boxes = lambda sel: pg.evaluate("s => [...document.querySelectorAll('#app3 #caseBody ' + s)].map(e => [...e.children].map(x => x.classList.contains('near') ? '[' + x.querySelector('code').textContent + ' | ' + x.querySelector('small').textContent + ']' : (x.querySelector('code') || x).textContent).join(' '))", sel)
            tbox = "[R U R' U' R' F R2 U' R' U' R U R' | T perm ✓ without its last F'"
            check(boxes('.chero .aparts') == [f"R' U' F' {tbox}] U R"], f"boxed in the alg: {boxes('.chero .aparts')}"); check(pg.locator('#app3 #caseBody .chero .alg').count() == 0, 'the moves are not written twice')
            pg.evaluate("() => { const b = document.querySelector('#app3 #caseBody [data-act=parts]'); b.click(); }"); time.sleep(0.4); on = boxes('.chero .aparts'); check(len(on) == 1 and tbox in on[0] and 'Sexy' in on[0], f'Show parts adds the triggers inside: {on}')
            check(pg.evaluate("() => [...document.querySelectorAll('#app3 #caseBody .altitem .near')].length") >= 1, 'boxed in the list of algs too'); pg.evaluate("() => document.querySelector('#app3 #caseBody [data-act=parts]').click()"); time.sleep(0.3)
            # in an alternate: that alg is drawn by the hint, since it's further down the page
            got = body('PLL-Ra', {'OLL-8': 'learned'}, None, None, {'OLL-8': "R U2 R' U2 R' F R F'"}); check(got.startswith('Alg 2: has most of Reverse lightning') and ':' not in got[6:], got)
            b = boxes('.chero .aparts'); check(len(b) == 1 and 'Reverse lightning' in b[0] and pg.locator('#app3 #caseBody .chero .alg').count() == 1, f'Alg 2 drawn under the hint: {b}')
            check(pg.evaluate("() => { const y = q => document.querySelector('#app3 #caseBody .chero ' + q).getBoundingClientRect().top; return y('.alg') < y('.apin') && y('.apin') < y('.aparts'); }"), 'an alternate comes after the main alg')
            check(body('PLL-F', {}) == '' and body('PLL-F', {'PLL-T': 'learning'}) == '', 'only algs you have learned'); check(body('PLL-F', {'PLL-T': 'learned', 'PLL-F': 'mastered'}) == '', 'gone once mastered')
            check(body('PLL-F', {'PLL-T': 'learned', 'PLL-Jb': 'learned'}).startswith('box: T perm'), 'the longest match is the one shown')
            check(body('PLL-Na', {'PLL-Jb': 'learned'}) == 'Has Jb perm', 'an alg that is all there still says so')
            # Learn card and Learn next
            pg.evaluate("() => { location.hash = 'learn'; }"); pg.evaluate("() => CubeLab.restoreBackup({'3': {status: {'PLL-T': 'learned'}, prefs: {}}})"); time.sleep(0.6); visible(pg, '#groups [data-g="PLL"]').click(); time.sleep(0.8)
            tx = pg.locator('#app3 .case[data-id="PLL-F"] .apin').text_content(); check(tx == 'Mostly T perm', f'short on the Learn card: {tx}')
            nx = pg.locator('#app3 #nextUp .nxrow').first.inner_text(); check('F perm' in nx and 'Mostly your T perm, common' in nx, f'Learn next puts F perm first: {nx}')
            # everything learned, every set: each match found is real, the longest there is, and never the case itself. Worked out again here
            sets = {f'OLL-{i}': 'learned' for i in range(1, 58)}; sets.update({'PLL-' + x: 'learned' for x in 'Aa Ab E F Ga Gb Gc Gd H Ja Jb Na Nb Ra Rb T Ua Ub V Y Z'.split()})
            sets.update({f'ZB-{k}-{n}': 'learned' for k in ('T', 'U', 'L', 'H', 'Pi', 'S', 'AS') for n in range(1, 73)}); sets.update({f'COLL-{k}-{n}': 'learned' for k in ('Sune', 'Anti-Sune', 'Pi', 'H', 'U', 'T', 'L') for n in range(1, 7)}); sets.update({f'WV-{n}': 'learned' for n in range(1, 28)})
            def count(st):
                pg.evaluate("s => CubeLab.restoreBackup({'2': {status: {}}, '3': {status: s, prefs: {}}})", st); time.sleep(1.2)
                return pg.evaluate("() => AlgParts.known('3').map(e => [e.id, e.name, e.t])")
            K = count(sets); check(len(K) > 550, f'{len(K)} algs')
            near = lambda: {i: x for i, x in pg.evaluate("K => K.map(([i, n, t]) => [i, AlgParts.near(t.join(' '), '3', i)])", K)}
            def want(i, b, known):
                best = 0; sb = ' ' + ' '.join(b) + ' '
                for j, _, a in known:
                    if j == i or ' ' + ' '.join(a) + ' ' in sb: continue
                    for m in (1, 2, 3):
                        n = len(a) - m
                        if n < 6: break
                        for p, edge, end in ((a[:n], a[n], True), (a[m:], a[m - 1], False)):
                            for q in range(len(b) - n + 1):
                                if b[q:q + n] != p: continue
                                nb = (b[q + n] if q + n < len(b) else ' ') if end else (b[q - 1] if q else ' ')
                                if n >= 9 or m == 1 and (n >= 7 or nb[0] == edge[0]): best = max(best, n)
                return best
            def verify(known, what):
                by = {i: t for i, _, t in K}; nm = [(n, t) for _, n, t in known]; res = near(); hits = {}
                for i, b in by.items():
                    x = res[i]; check((x['len'] if x else 0) == want(i, b, known), f"{what} {i}: page {x}, want {want(i, b, known)}")
                    if x:
                        mid = b[len(x['pre']):len(b) - len(x['post'])]; whole = mid + x['cut'] if x['end'] else x['cut'] + mid; check(any(whole == t and (n == x['name'] or f'({n})' in x['name']) for n, t in nm), f'{what} {i}: {x} is not made of that alg'); hits[i.split('-')[0]] = hits.get(i.split('-')[0], 0) + 1
                return hits
            allh = verify(K, 'all known'); base = {i: v for i, v in sets.items() if i.startswith(('OLL', 'PLL'))}; some = verify(count(base), 'OLL and PLL known'); print(f'      near matches with every set known {allh}, with OLL and PLL known {some}')
            check(some.get('ZB', 0) >= 30 and some.get('PLL', 0) >= 2 and some.get('COLL', 0) >= 4, f'finds them in ZBLL, PLL and COLL: {some}')
            got = body('ZB-Pi-49', {'OLL-27': 'learned'}, None, {'zbll': True}); b = boxes('.chero .aparts'); check(got.startswith('box: Sune') and b == ["U' [R U R' U R U2 | Sune ✓ without its last R'] R2 F' r U R U' r' F"], f'a Sune with its last move merged, in ZBLL: {got} {b}')
            ms = pg.evaluate("s => { CubeLab.restoreBackup({'3': {status: s, prefs: {zbll: true, learnGroup: 'ZBLL'}}}); location.hash = 'learn'; const t = performance.now(); const K = AlgParts.known('3'); for (let i = 0; i < 5; i++) for (const e of K) AlgParts.near(e.t.join(' '), '3', e.id); return (performance.now() - t) / 5; }", sets); print(f'      {ms:.0f} ms to check all {len(K)} algs'); check(ms < 400, f'{ms} ms')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_buttons():
            """Every tab's main button is the same one, in both themes and on every puzzle."""
            LOOK = """() => [...document.querySelectorAll('.btn')].filter(e => e.offsetParent && !e.disabled && !/\\b(alt|good|bad|warn|danger|red|green)\\b/.test(e.className)).map(e => { const c = getComputedStyle(e); return [e.textContent.trim().slice(0, 24), c.backgroundColor, c.color, c.borderRadius, c.boxShadow]; })"""
            for th in ('dark', 'light'):
                ctx = r.context(reduced_motion='reduce'); pg = r.page(ctx, site.url); looks = {}
                pg.evaluate("t => CubeLab.restoreBackup({'2': {status: {}, prefs: {theme: t}}, '3': {status: {}, prefs: {theme: t}}, 'm': {events: {}, prefs: {theme: t}}})", th); time.sleep(0.8)
                def look(where):
                    for name, *l in pg.evaluate(LOOK): looks.setdefault(tuple(l[:2]), []).append(f'{where}: {name}')
                for pz in ('2', '3', 'm'):
                    open_puzzle(pg, pz)
                    for h in (('solve', 'prefs') if pz == 'm' else ('learn', 'cards', 'timer', 'solve', 'onelook', 'prefs')):
                        pg.goto(site.url + '#' + h); time.sleep(0.6); pg.evaluate("() => document.querySelectorAll('#app' + (CubeLab.current === 'm' ? 'M' : CubeLab.current) + ' section:not([hidden]) details').forEach(d => { d.open = true; })"); time.sleep(0.2); look(f'{pz} {h}')
                        if h == 'cards':
                            for m in range(1, pg.locator(f'#app{pz} #v-cards [data-cm]').count()):
                                pg.evaluate("([p, m]) => document.querySelectorAll('#app' + p + ' #v-cards [data-cm]')[m].click()", [pz, m]); time.sleep(0.4); look(f'{pz} cards mode {m}'); pg.keyboard.press('Space'); time.sleep(0.3); look(f'{pz} cards mode {m} running')
                check(len(looks) == 1 and sum(map(len, looks.values())) > 20, f'{th}: main buttons come in {len(looks)} looks: ' + ' // '.join(f'{k} {v[:6]}' for k, v in looks.items()))
                check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_hints_setting():
            """Alg hints in Settings turns the hints off and on for both puzzles; Show parts still works."""
            ctx = r.context(reduced_motion='reduce'); pg = r.page(ctx, site.url); open_puzzle(pg, '3')
            pg.evaluate("() => CubeLab.restoreBackup({'2': {status: {'CLL-Sune-1': 'learned'}}, '3': {status: {'PLL-T': 'learned', 'PLL-Jb': 'learned', 'OLL-27': 'learned'}, prefs: {learnGroup: 'PLL'}}})"); time.sleep(0.6)
            def seen(pz):
                open_puzzle(pg, pz); pg.goto(site.url + '#learn'); time.sleep(0.6)
                if pz == '3': visible(pg, '#groups [data-g="PLL"]').click(); time.sleep(0.6)
                return pg.evaluate("p => document.querySelectorAll('#app' + p + ' .case .apin').length", pz)
            def page(i):
                pg.goto(site.url + '#case-' + i); time.sleep(0.6); return pg.evaluate("() => { const b = document.querySelector('#app3 #caseBody'); return [b.querySelectorAll('.apin').length, b.querySelectorAll('.near').length]; }")
            check(seen('3') >= 2 and seen('2') >= 1, 'on to begin with, on both'); open_puzzle(pg, '3'); check(page('PLL-F') == [0, 1] and page('PLL-Na')[0] == 1, f"{page('PLL-F')} {page('PLL-Na')}")
            pg.goto(site.url + '#prefs'); time.sleep(0.4); box = visible(pg, '#gHints'); check(box.is_checked(), 'the setting starts on'); box.click(); time.sleep(0.6)
            check(seen('3') == 0 and seen('2') == 0, 'off on both puzzles'); pg.goto(site.url + '#prefs'); time.sleep(0.4); check(not visible(pg, '#gHints').is_checked(), 'the 2x2 settings show it off too')
            open_puzzle(pg, '3'); check(page('PLL-F') == [0, 0] and page('PLL-Na') == [0, 0], f"no hints on case pages: {page('PLL-F')} {page('PLL-Na')}")
            page('PLL-F'); pg.evaluate("() => document.querySelector('#app3 #caseBody [data-act=parts]').click()"); time.sleep(0.4); check(pg.locator('#app3 #caseBody .chero .near').count() == 1, 'Show parts still boxes it')
            pg.reload(); time.sleep(1.4); check(seen('3') == 0, 'remembered'); pg.goto(site.url + '#prefs'); time.sleep(0.4); visible(pg, '#gHints').click(); time.sleep(0.5); check(seen('3') >= 2, 'back on')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_viewer():
            """The 3D viewer: tabs, Play on screen, and the Details button, on both puzzles and for auto solves."""
            ctx = r.context(viewport={'width': 390, 'height': 844}); pg = r.page(ctx, site.url)
            show = lambda A, c: pg.evaluate("([a, c]) => { location.hash = 'case-' + c; }", [A, c])
            for pz, c in (('3', 'PLL-H'), ('2', 'CLL-Sune-5')):
                A = f'#app{pz} '; open_puzzle(pg, pz); show(A, c); time.sleep(1); pg.locator(A + '#caseBody .chero [data-v3]').first.click(); time.sleep(1.2)
                check(pg.locator(A + '#vPlay').bounding_box()['y'] < 780 and pg.locator(A + '#vTabs').bounding_box()['y'] < 780, f'{pz}x{pz}: Play and the tabs are on screen without scrolling')
                check(pg.locator(A + '#vDetails').is_hidden(), 'no Details button on its own page')
                vis = lambda: pg.evaluate("a => [...document.querySelectorAll(a + '[data-vp]')].filter(e => e.offsetParent).map(e => e.dataset.vp)", A)
                check(vis() == ['algs'], vis()); pg.locator(A + '[data-vt="ft"]').click(); time.sleep(0.3); check(vis() == ['ft'] and len(pg.locator(A + '#vFt').inner_text()) > 20, 'fingertricks')
                pg.locator(A + '[data-vt="turn"]').click(); time.sleep(0.3); check(vis() == ['turn'], vis()); pg.locator(A + '#vPad button').first.click(); time.sleep(0.6); check('of your own' in pg.locator(A + '#vNote').inner_text(), 'turning it by hand works')
                pg.locator(A + '[data-vt="algs"]').click(); pg.locator(A + '#vReset').click(); time.sleep(0.3)
                # closing: closed at once, and gone from view after its animation
                pg.locator(A + '#vClose').click(); check(pg.evaluate("a => document.querySelector(a + '#sheet').hidden", A), 'closed right away'); time.sleep(0.5); check(pg.locator(A + '#sheet').is_hidden(), 'and out of sight')
                # from Learn: Details goes to the case page, and the cube makes the trip
                pg.goto(site.url + '#learn'); time.sleep(0.8); vid = pg.evaluate("a => { const b = [...document.querySelectorAll(a + '#v-learn .case [data-v3]')][0]; b.scrollIntoView({block: 'center'}); b.click(); return b.dataset.v3; }", A); time.sleep(1)
                pg.evaluate("() => { const o = document.startViewTransition; window.vts = 0; if (o) document.startViewTransition = function(f){ window.vts++; return o.call(document, f); }; }")
                pg.locator(A + '#vDetails').click(); time.sleep(0.9)
                check(pg.evaluate("location.hash") == '#case-' + vid and pg.locator(A + '#sheet').is_hidden() and pg.locator(A + '#v-case').is_visible(), f'Details opens the case page: {pg.evaluate("location.hash")}'); check(pg.evaluate("window.vts") > 0, 'with an animation')
                check(pg.evaluate("document.body.style.overflow") == '', 'the page scrolls again')
            # an auto solve has no case, so there's no Details button and nothing but turning it
            open_puzzle(pg, '3'); pg.evaluate("() => { const b = document.querySelector('#app3 #vTabs'); return b.hidden; }")
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_method_words():
            # nothing on 3x3 talks about the other method: help, Settings, and which solver and drill it picks
            cf = r'CFOP|\bOLL\b|\bPLL\b|F2L|\b[Cc]ross\b|ZBLL|COLL|Winter|Summer|Lookahead</b>'; rx = r'Roux|CMLL|\bLSE\b|\bblock\b|\bFB\b|\bSB\b|EOLR'
            ctx, pg = seeded(r, site); open_puzzle(pg, '3')
            pg.goto(site.url + '#timer'); time.sleep(0.6)
            for m, bad in (('roux', cf), ('cfop', rx)):
                pg.goto(site.url + '#prefs'); time.sleep(0.6); visible(pg, f'[data-gm="{m}"]').click(); time.sleep(0.5)
                note = pg.evaluate("[...document.querySelectorAll('#app3 #pasteNote, #app3 #gCNNote')].map(e => e.textContent)")
                check(len(note) == 2 and all(note) and not any(re.search(bad, x) for x in note), f'{m}: Settings should describe the method in use: {note}')
                for k in ('learn', 'cards', 'timer', 'solve', 'stats', 'onelook', 'improve'):
                    pg.evaluate("k => { const q = `#app3 [data-help=\"${k}\"]`; if (!document.querySelector(q)) document.querySelector('#app3 [data-help=\"guides\"]').click(); document.querySelector(q).click(); }", k)
                    h = pg.evaluate("document.querySelector('#app3 #hBody').innerHTML"); check(len(h) > 300 and '[[' not in h and '||' not in h and '<li></li>' not in h and '<ul></ul>' not in h, f'{m} {k}: help should read cleanly')
                    hits = [re.sub('<[^>]+>', '', x)[:90] for x in re.findall(r'<li>.*?</li>|<h3>.*?</h3>', h) if re.search(bad, x)]
                    check(not hits, f'{m} {k}: help talks about the other method: {hits}'); pg.keyboard.press('Escape'); time.sleep(0.3)
                # Stats opens on a drill from this method; the others stay a tap away
                pg.evaluate("""() => CubeLab.restoreBackup({'3': {...JSON.parse(localStorage.getItem('cube-lab-333-v1')), prac: {f2l: [[9, 1790000000, "R U R'", '', 'D', '']], fb: [[8, 1780000000, "R U R'", '', 'D', '']]}}})""")
                pg.goto(site.url + '#stats'); time.sleep(0.9)
                sel = pg.evaluate("(document.querySelector('#app3 #sDrillPick [aria-pressed=true]') || {}).textContent"); check(sel == ('First block' if m == 'roux' else 'F2L'), f'{m}: Stats opened on {sel}')

        def t_motion():
            """Closing, folding and redrawing are animated; Animations off turns all of it off, and nothing gets stuck."""
            ctx, pg = seeded(r, site); open_puzzle(pg, '3')
            RUN = "() => document.getAnimations().filter(a => a.playState === 'running').length"
            pg.goto(site.url + '#solve'); time.sleep(1.2); d = visible(pg, '#sSettings'); s_ = d.locator('> summary'); h0 = d.bounding_box()['height']
            s_.click(); mid = pg.evaluate("() => document.querySelector('#app3 #sSettings').getAnimations().length"); time.sleep(0.6); h1 = d.bounding_box()['height']; check(mid == 1 and h1 > h0 + 40 and d.evaluate('e => e.open'), f'opens with a slide {mid} {h0} {h1}')
            s_.click(); time.sleep(0.6); check(not d.evaluate('e => e.open') and abs(d.bounding_box()['height'] - h0) < 2, 'and slides shut')
            for _ in range(5): s_.click(delay=0)
            time.sleep(0.8); check(d.evaluate('e => e.open') and abs(d.bounding_box()['height'] - h1) < 2 and d.evaluate('e => e.style.overflow') == '', 'five quick taps end up open, at full height')
            s_.focus(); pg.keyboard.press('Enter'); time.sleep(0.6); check(not d.evaluate('e => e.open'), 'works from the keyboard')
            pg.locator('#app3 #v-solve [data-help]').first.click(); time.sleep(0.4); check(pg.locator('#app3 #helpSheet').is_visible(), 'help opens'); pg.keyboard.press('Escape'); check(pg.evaluate("() => { const e = document.querySelector('#app3 #helpSheet'); return e.hidden && e.classList.contains('closing'); }"), 'help closes with an animation'); time.sleep(0.4); check(pg.locator('#app3 #helpSheet').is_hidden(), 'and is gone')
            pg.goto(site.url + '#learn'); time.sleep(0.9); visible(pg, '#groups [data-g="OLL"]').click(); check(pg.evaluate("() => document.querySelector('#app3 #nextUp').getAnimations().length") == 1, 'a new set comes in softly'); time.sleep(0.5)
            pg.goto(site.url + '#prefs'); time.sleep(0.5); visible(pg, '#gAnim').click(); time.sleep(0.4); pg.goto(site.url + '#solve'); time.sleep(0.5); s_.click(); check(pg.evaluate(RUN) == 0 and d.evaluate('e => e.open'), 'Animations off: opens at once'); s_.click(); check(not d.evaluate('e => e.open'), 'and closes at once')
            pg.locator('#app3 #v-solve [data-help]').first.click(); pg.keyboard.press('Escape'); check(pg.locator('#app3 #helpSheet').is_hidden(), 'help closes at once')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_case_pics():
            """On a phone every kind of case page has its picture, ZBLS cases carry their set's name, and Learn's counts stay on one line."""
            ctx = r.context(viewport={'width': 360, 'height': 740}); pg = r.page(ctx, site.url)
            pg.evaluate("() => { const k = 'cube-lab-333-v1', d = JSON.parse(localStorage.getItem(k)) || {}; d.prefs = {...d.prefs, zbll: true, zbls: true, coll: true, wv: true}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }"); pg.reload(); time.sleep(1.5)
            WIDE = "() => { const s = [...document.querySelectorAll('.chero svg')].find(e => e.checkVisibility()); return s ? s.getBoundingClientRect().width : 0; }"
            for pz, ev, ids in (('2', None, ['CLL-Sune-1', 'ORT-OLL-1', 'ORT-OLL-7', 'ORT-PBL-1']), ('3', None, ['PLL-T', 'OLL-1', 'F2L-1', 'ZB-T-13', 'ZBLS-3-2']), ('m', '333oh', ['333oh-ocm-9']), ('m', '444', ['444-c4-1']), ('m', 'pyram', ['pyram-l4e-1']),
                                ('m', 'skewb', ['skewb-sint-1']), ('m', 'minx', ['minx-moll-1']), ('m', 'sq1', ['sq1-scs-1']), ('m', 'fto', ['fto-fpf-1'])):
                pg.evaluate("([p, e]) => e ? CubeLab.go(p, e) : CubeLab.go(p)", [pz, ev]); time.sleep(0.5)
                for i in ids:
                    pg.evaluate("i => { location.hash = '#case-' + i; }", i); w = wait_js(pg, WIDE, lambda v: v >= 100); check(w >= 100, f'{i}: its picture is {w} wide')
                    if i == 'ZBLS-3-2': check(visible(pg, '#caseBody h2').text_content() == 'ZBLS 3-2', 'a ZBLS case says its set')
                pg.evaluate("() => { location.hash = '#learn'; }"); time.sleep(0.5)
                tall = pg.evaluate("() => [...document.querySelectorAll('.gsum > span')].filter(e => e.checkVisibility()).map(e => Math.round(e.getBoundingClientRect().height)).filter(h => h > 26)"); check(not tall, f'{ev or pz}: counts wrap {tall}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        def t_share_all():
            """Share stats on every puzzle: the image is drawn with that puzzle's logo, has the right numbers on it, and saves."""
            ctx = r.context(accept_downloads=True)
            ctx.add_init_script("{ const f = CanvasRenderingContext2D.prototype.fillText, d = CanvasRenderingContext2D.prototype.drawImage; window.drawn = []; window.logos = 0; CanvasRenderingContext2D.prototype.fillText = function(t, ...a){ window.drawn.push(String(t)); return f.call(this, t, ...a); }; CanvasRenderingContext2D.prototype.drawImage = function(...a){ window.logos++; return d.apply(this, a); }; }")
            ctx, pg = seeded(r, site, ctx); evs = {'333oh': 25, '444': 55, '555': 100, '666': 190, '777': 300, 'pyram': 5, 'skewb': 5, 'minx': 70, 'sq1': 18, 'fto': 40, 'clock': 7, '333bf': 150, '444bf': 900, 'rminic': 400}
            solves = lambda sec: [[round(sec * 1000 * (1 + 0.1 * ((i * 7) % 5))), 0, 1790000000 + i * 60, 'R U'] for i in range(6)]
            fmt = lambda ms: (lambda c: f'{c // 6000}:{c % 6000 // 100:02d}.{c % 100:02d}' if c >= 6000 else f'{c // 100}.{c % 100:02d}')(int(ms // 10))
            data = {ev: {'sessions': [{'id': 'a', 'name': 'Mine', 'solves': solves(x)}], 'cur': 'a'} for ev, x in evs.items()}
            open_puzzle(pg, 'm'); pg.evaluate("ev => { const k = 'cube-lab-more-v1', d = JSON.parse(localStorage.getItem(k)) || {}; d.events = ev; d.prefs = {...d.prefs, blind: true, x_seg2: true}; addEventListener('pagehide', () => localStorage.setItem(k, JSON.stringify(d))); }", data); pg.reload(); time.sleep(1.5)
            for ev in ['2', '3', *evs]:
                pg.evaluate("e => /^[23]$/.test(e) ? CubeLab.go(e) : CubeLab.go('m', e)", ev); time.sleep(0.3); pg.evaluate("() => { location.hash = '#solve'; window.drawn = []; window.logos = 0; }"); time.sleep(0.5)
                visible(pg, '#sShare:visible, #mShare').click(); got = wait_js(pg, "() => { const i = [...document.querySelectorAll('#shareImg, #mShareImg')].find(e => e.checkVisibility()); return [i ? i.naturalWidth : 0, window.logos, window.drawn]; }", lambda v: v[0] == 1080 and v[1])
                check(got[0] == 1080 and got[1] == 1, f'{ev}: an image with its logo {got[:2]}')
                if ev in evs:
                    best = fmt(min(x[0] for x in solves(evs[ev]))); check(got[2].count(best) >= 2, f'{ev}: its best single, {best}, for the session and all time {got[2]}')
                    check(('MO3' in got[2]) == ev.endswith('bf') and ('6 successful (100%)' in ' '.join(got[2])) == ev.endswith('bf'), f'{ev}: mean of 3 and successes, on blind only {got[2]}'); check('EG2' not in got[2], "an extra set you haven't started isn't listed")
                with pg.expect_download() as dl: visible(pg, '#shareSave:visible, #mShareSave').click()
                check(re.fullmatch(r'cubelab-\w+-stats-\d{8}\.png', dl.value.suggested_filename), f'{ev}: saves as {dl.value.suggested_filename}')
            check(not ctx.errors, f'page errors: {ctx.errors}'); ctx.close()

        tests = [('share stats on every puzzle', t_share_all), ('case pages have their pictures on a phone', t_case_pics), ('3D viewer: tabs, Play in reach, Details button', t_viewer), ('animations: folding, closing, redraws, and off', t_motion), ('settings and help follow the 3x3 method', t_method_words),
                         ('Alg hints setting', t_hints_setting),
                         ('one button style on every tab, puzzle and theme', t_buttons),
                         ('almost a whole alg you know, in every set', t_near),
                         ('3x3 Details names the algs you know', t_details_known),
                         ('stats: every number against a separate calculation', t_stats), ('stats: folding, live updates, sessions, drills, algs learned', t_stats_use),
                         ('One-look buttons match the site and work', t_onelook_look),
                         ('One-look times: kept, listed, deleted, on every puzzle', t_look_times),
                         ('the clock sits mid-screen on every puzzle', t_mid_clock),
                         ('the arrow on a case page goes to Learn', t_case_back),
                         ('Yau on big cubes', t_yau),
                         ('PLL algs split into groups', t_alg_groups),
                         ('ZBLL cases can be told apart', t_zbll_spot),
                         ('About this case: the moves it names', t_about_cases),
                         ('Looks like: only real lookalikes', t_looks_like),
                         ('groups off: the setting', t_groups_off),
                         ('expected time on case pages', t_expected),
                         ('auto solve timer', t_solve_clock),
                         ('my pace', t_my_pace),
                         ('the pace plan', t_pace_plan),
                         ('Advanced opens on a phone', t_fold_phone),
                         ('Auto solve options', t_solve_options),
                         ('Auto solve layout', t_solve_layout),
                         ('your solve next to Auto solve', t_compare),
                         ('long algs: status suggestions', t_long_algs),
                         ('auto groups: every puzzle and your own algs', t_auto_groups),
                         ('Spot it: no two alike', t_spot_unique),
                         ('Backspace deletes the last time everywhere', t_backspace),
                         ('merge a backup: both ways, repeats, undo, wrong codes', t_merge),
                         ('two tabs at once: progress, solves, deletes, resets and counts merge', t_two_tabs),
                         ('site loads, every tab, both puzzles', t_loads), ('alg data has no doubled turns', t_alg_data), ('extra sets: Advanced F2L, COLL, WV checked; Settings, Learn, Drill setups; X-cross', t_adv_f2l), ('consistent: Settings, auto solve, guides and stats match on every puzzle', t_consistent), ('polish: loading cube, Advanced F2L compare, setups, scramble lines', t_polish_dec), ('2x2 extra sets: TCLL+, TCLL-, LEG-1', t_2x2_sets),
                         ('same everywhere: after a solve or drill, on every puzzle', t_same_practice),
                         ('short and sideways phones, step drill history, restore names, whole solves', t_short_phone),
                         ('backup codes restore exactly (new and old)', t_backup_codes), ('short code round trip', t_short_code),
                         ('backup file round trip', t_backup_file), ('update bar and offline copy', t_updates),
                         ('drill results keep the scramble, N works in every mode', t_drill_scramble), ('long notes clamp on Learn cards', t_notes_clamp),
                         ('progress charts and learned dates', t_progress), ('pull to refresh', t_pull_refresh),
                         ('polish: short solve list, stats card, celebration, Animations off', t_polish),
                         ('skips: chips, suggestions, averages, markers, backup, csTimer', t_skips),
                         ('skips: a double-tapped OLL skip hands its time to PLL', t_skip_fold),
                         ('Hide the time while solving: every puzzle', t_hide_time),
                         ('split taps: quick double taps count, two-hand slaps are one tap', t_split_taps),
                         ('Roux: CMLL algs, method switch, labels, splits, filter, backup, csTimer', t_roux),
                         ('ZZ: ZZ F2L algs, method switch, labels, splits, filter, backup, csTimer', t_zz),
                         ('ZZ extra sets, EOCross and F2L drills, solvers', t_zz_sets),
                         ('Guides: move letters, first steps, examples', t_guides),
                         ('Builds on what you know: contains, almost contains, alternates', t_builds),
                         ('drill catalog: list, replay, 3D, delete and undo, every drill table', t_drill_catalog),
                         ('More: every event scrambles and draws, timer, backup', t_more),
                         ('One-look: Mixed tiers, OLL → PLL time, Skip and End show the answer', t_onelook),
                         ('hostile backups are repaired and cannot run code', t_hostile_backup),
                         ('premium: sliding choices, Details and back, quick timer keys, worker sources, no outside requests', t_premium),
                         ('alg parts: Y perm, Spotted chameleon, trigger buttons, both puzzles', t_parts),
                         ('alg parts: one Sexy is enough, ties, and every way of typing U moves', t_trig_moves),
                         ('practice drills show the scrambled cube like Solve', t_drill_preview),
                         ('linked statuses: OCLL, 2-look and Ortega move together', t_linked),
                         ('algs work from the picture: first U turns, typed and saved algs', t_first_u),
                         ('algs marked Also show in 3D and on cards', t_also_shown),
                         ('backup keeps Also algs, switches, custom algs and linked statuses', t_backup_new),
                         ('sweep: full sessions carry on, csTimer imports skip repeats, More import, consistency, held timer, small phones', t_sweep),
                         ('smart cubes: every protocol, Cube mode solve with splits and replay, Drill timing, address prompt', t_smartcube),
                         ('review: search, Attack scrolling, tabs open at the top, Settings in More, typed times, cards fit', t_review_site),
                         ('reset data: puzzles, choices, two taps, linked cases, put back, settings, no room', t_reset),
                         ('result card keeps the timed alg; scramble notes', t_result_card), ('More viewer: tap a move, a key for every turn', t_viewer_keys), ('set dropdowns everywhere, drills against the auto solver', t_set_dropdowns), ('every puzzle keeps up with the 3x3', t_level_with_3x3), ('every delete can be undone', t_undo_deletes), ('same words and actions on every puzzle', t_same_words), ('your own algs stay until you delete them', t_own_algs), ('ZBLS everywhere', t_zbls), ('extra sets are offered when you are ready', t_extra_sets),
                         ('typed times in the Case timer, both puzzles; entry in Settings', t_case_typed),
                         ('learn next: 3 picks by what you know and how common', t_learn_next3),
                         ('background workers run, no fallback to the page', t_workers),
                         ('quick review: learned cases not practiced in 3 weeks', t_review),
                         ('backup reminder on Learn', t_backup_reminder),
                         ('blindfolded: 3x3 and 4x4, memo split, stats, backup, csTimer', t_blind),
                         ('start learning opens the case, suggestions animate', t_start_learning),
                         ('drill sets: on the page, equal turns, started ZBLLs', t_drill_sets),
                         ('More sets: every alg, auto solves and step drills', t_more_sets), ('More pages: Learn, guides, 3D, Cards, Drill, case pages, backup', t_more_pages),
                         ('relays: Mini Guildford, splits, build your own, saves', t_relays), ('builds on what you know on every other puzzle', t_builds_more), ('Net, 3D and speeds match on every puzzle', t_views_match), ('same: every puzzle has what the 3x3 has on every page', t_same), ('same: the viewer, case pages, One-look and splits work on every puzzle', t_new_more), ('welcome: puzzle picker and opening animation', t_welcome), ('More matches the 2x2 and 3x3: Drill, Cards, Solve, Stats', t_more_parity)]
        for name, fn in pick_shard([t for t in tests if not os.environ.get('ONLY') or os.environ['ONLY'] in t[0]], os.environ.get('SHARD')): r.run(name, fn)
        r.browser.close()
    site.close()
    failed = [n for n, ok, _ in r.results if not ok]
    print(f"\n{len(r.results) - len(failed)} passed, {len(failed)} failed")
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
