"""Serves a folder like Firebase Hosting would: with the headers from firebase.json for every path they
match, so the tests run under the same Content-Security-Policy as the live site. The policy's script hashes
are worked out from the served index.html (as the deploy does), so they always match the page under test.
Run: python tests/serve.py PORT FOLDER"""
import fnmatch, functools, json, os, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import csp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RULES = json.load(open(os.path.join(ROOT, 'firebase.json')))['hosting'].get('headers', [])


def matches(glob, path):
    # Firebase globs: ** for any depth, @(a|b) for either name
    if '@(' in glob:
        head, rest = glob.split('@(', 1); opts, tail = rest.split(')', 1)
        return any(matches(head + o + tail, path) for o in opts.split('|'))
    return path == glob or fnmatch.fnmatch(path, glob.replace('**', '*'))


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json',
                      '.woff2': 'font/woff2', '.js': 'text/javascript'}

    def end_headers(self):
        path = self.path.split('?')[0]
        for rule in RULES:
            if matches(rule['source'], path):
                for h in rule['headers']:
                    v = h['value']
                    if h['key'] == 'Content-Security-Policy':
                        v = csp.policy(open(os.path.join(self.directory, 'index.html'), encoding='utf-8').read())
                    self.send_header(h['key'], v)
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    port, folder = int(sys.argv[1]), sys.argv[2]
    ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=folder)).serve_forever()
