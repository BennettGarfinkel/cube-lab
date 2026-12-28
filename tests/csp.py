"""Content-Security-Policy for Cube Lab: only the page's own inline scripts (by their SHA-256 hash) and files
from this site can run, so markup that slipped into the page (an onerror="..." in imported data, say) can't.

  python tests/csp.py           print the policy for the current index.html
  python tests/csp.py --write   put it into firebase.json (the deploy does this before every release)

The tests serve the page with the same policy (tests/serve.py builds it from this file)."""
import base64, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def script_hashes(html):
    return ["'sha256-" + base64.b64encode(hashlib.sha256(m.group(1).encode('utf-8')).digest()).decode() + "'"
            for m in re.finditer(r'<script(?: type="app")?>(.*?)</script>', html, re.S)]


def policy(html=None):
    if html is None:
        html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    return ("default-src 'self'; script-src 'self' " + ' '.join(script_hashes(html)) + "; worker-src 'self' blob:; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; "
            "connect-src 'self' https://firestore.googleapis.com; manifest-src 'self'; object-src 'none'; "
            "base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


def write():
    path = os.path.join(ROOT, 'firebase.json'); conf = json.load(open(path))
    for rule in conf['hosting']['headers']:
        for h in rule['headers']:
            if h['key'] == 'Content-Security-Policy':
                h['value'] = policy()
    with open(path, 'w') as f:
        json.dump(conf, f, indent=2); f.write('\n')


if __name__ == '__main__':
    if '--write' in sys.argv:
        write(); print('firebase.json updated')
    else:
        print(policy())
