"""Builds index.html, the page the site serves, from the files in src/.

  python build.py           write index.html
  python build.py --check   only check that index.html matches src/ (exits 1 if it doesn't)

src/index.html is the outline of the page. Each line in it like one of these is replaced by that file, exactly as it is:

  /* @include js/2x2/engine.js */        in a <script> or <style>
  <!-- @include html/2x2.html -->        in the page

Files in js/trainer are written once and included in more than one puzzle's code, because each puzzle runs them on its
own data and page. Every other file is included exactly once.

Nothing else changes: no minifying and no reordering. Everything stays inside the one page on purpose. The
Content-Security-Policy allows its inline scripts by hash, sw.js saves the page as a single file for offline use, and
the background workers cut their code out of it between /*<name*/ and /*name>*/ markers."""
import os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
INCLUDE = re.compile(r'(?:/\* @include (\S+) \*/|<!-- @include (\S+) -->)\n?')


def read(path):
    with open(path, encoding='utf-8', newline='') as f:
        return f.read()


def build():
    used, out = set(), []
    for n, line in enumerate(read(os.path.join(SRC, 'index.html')).splitlines(keepends=True), 1):
        m = INCLUDE.fullmatch(line)
        if not m:
            if '@include' in line:
                raise SystemExit(f'src/index.html line {n}: an @include has to be on a line of its own')
            out.append(line); continue
        name = m.group(1) or m.group(2)
        if name in used and not name.startswith('js/trainer/'):
            raise SystemExit(f'src/index.html line {n}: {name} is included twice')
        if not os.path.isfile(os.path.join(SRC, name)):
            raise SystemExit(f'src/index.html line {n}: src/{name} does not exist')
        text = read(os.path.join(SRC, name)); used.add(name)
        if '\r' in text:
            raise SystemExit(f'src/{name} has Windows line endings')
        if not text.endswith('\n'):
            raise SystemExit(f'src/{name} has to end with a new line')
        out.append(text)
    # a file nobody includes is a file whose code silently isn't on the site
    every = {os.path.relpath(os.path.join(d, f), SRC).replace(os.sep, '/') for d, _, fs in os.walk(SRC) for f in fs
             if f.endswith(('.js', '.css', '.html'))} - {'index.html'}
    if every - used:
        raise SystemExit('not included in src/index.html: ' + ', '.join(sorted(every - used)))
    return ''.join(out)


def main():
    page, path = build(), os.path.join(ROOT, 'index.html')
    if '--check' in sys.argv[1:]:
        if not os.path.isfile(path) or read(path) != page:
            raise SystemExit('index.html does not match src/. Run python build.py and commit the result.')
        print('index.html matches src/'); return
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(page)
    print(f'index.html written ({len(page.encode("utf-8")):,} bytes)')


if __name__ == '__main__':
    main()
