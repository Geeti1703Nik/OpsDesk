"""
Preview the production build locally, with the same headers Netlify will send.

    python build.py
    python serve_dist.py          ->  http://localhost:5174

Reads dist/_headers (Netlify format, simple "/path" and "/dir/*" rules) and
adds those headers to each response, so the Content-Security-Policy and
caching rules can be checked before deploying.
"""
import functools
import http.server
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"
PORT = 5174


def load_rules():
    rules, current = [], None
    for raw in (DIST / "_headers").read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        if not raw[0].isspace():
            current = (raw.strip(), [])
            rules.append(current)
        elif current and ":" in raw:
            name, value = raw.strip().split(":", 1)
            current[1].append((name.strip(), value.strip()))
    return rules


def matches(pattern, path):
    if pattern.endswith("*"):
        return path.startswith(pattern[:-1])
    return path == pattern


class Handler(http.server.SimpleHTTPRequestHandler):
    rules = load_rules()

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        for pattern, headers in self.rules:
            if matches(pattern, path):
                for name, value in headers:
                    self.send_header(name, value)
        super().end_headers()


if __name__ == "__main__":
    if not (DIST / "index.html").exists():
        raise SystemExit("No build found. Run: python build.py")
    handler = functools.partial(Handler, directory=str(DIST))
    print("Serving %s at http://localhost:%d (Ctrl+C to stop)" % (DIST, PORT))
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler).serve_forever()
