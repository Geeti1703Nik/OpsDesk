"""
Build the production version of OpsDesk into ./dist (the folder to deploy).

OpsDesk is plain HTML/CSS/JS, so there is nothing to compile. The build makes
the site a SINGLE self-contained page:

  dist/index.html   the app, with styles.css and every js/*.js file inlined
  dist/_headers     security and caching headers for Netlify

Why one file: a drag-and-drop upload can silently skip sub-folders (this
happens with OneDrive-synced folders on Windows), which leaves a page with no
styles or scripts. With everything inside index.html there are no sub-folders
to lose, and no stale CSS/JS after a redeploy.

The Content-Security-Policy allows exactly the inlined scripts (by SHA-256
hash, not 'unsafe-inline'), Google Fonts and the Gemini API, nothing else.

Usage:  python build.py        (Windows)
        python3 build.py       (macOS / Linux / Netlify)
"""
import base64
import hashlib
import os
import re
import shutil
import stat
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"

CSS_LINK = re.compile(r'[ \t]*<link rel="stylesheet" href="(css/[^"]+)"\s*/?>')
JS_TAG = re.compile(r'([ \t]*)<script src="(js/[^"]+)"></script>')


def read(rel: str) -> str:
    path = ROOT / rel
    if not path.is_file():
        sys.exit("index.html references a missing file: %s" % rel)
    # Browsers turn CRLF into LF when parsing HTML; do the same so the CSP
    # hashes below match what the browser actually sees.
    return path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n")


def guard(code: str, rel: str, closing: str) -> str:
    """Inlined code must not contain its own closing tag."""
    if re.search(closing, code, flags=re.I):
        sys.exit("%s contains %s and can't be inlined safely" % (rel, closing))
    return code


def _clear_readonly_and_retry(func, path, exc):
    """OneDrive marks synced folders read-only, which blocks deleting them."""
    os.chmod(path, stat.S_IWRITE)
    func(path)


def sha256(text: str) -> str:
    return "'sha256-%s'" % base64.b64encode(hashlib.sha256(text.encode("utf-8")).digest()).decode()


def main() -> int:
    html = read("index.html")

    # 1. Inline the stylesheet(s).
    css_refs = CSS_LINK.findall(html)
    html = CSS_LINK.sub(
        lambda m: "  <style>\n%s\n  </style>" % guard(read(m.group(1)), m.group(1), r"</style"), html
    )

    # 2. Inline every script, in the same order.
    js_refs = JS_TAG.findall(html)
    html = JS_TAG.sub(
        lambda m: "%s<script>\n/* %s */\n%s\n</script>"
        % (m.group(1), m.group(2), guard(read(m.group(2)), m.group(2), r"</script")),
        html,
    )

    # Catch a js file that exists but isn't loaded (a forgotten <script> tag).
    loaded = {ref for _, ref in js_refs}
    unused = sorted("js/" + p.name for p in (ROOT / "js").glob("*.js") if "js/" + p.name not in loaded)
    if unused:
        print("Warning: not referenced by index.html: %s" % ", ".join(unused))

    # Nothing should still point at local css/ or js/ files.
    leftover = re.findall(r'(?:src|href)="((?:css|js)/[^"]+)"', html)
    if leftover:
        sys.exit("Still referencing local files: %s" % ", ".join(leftover))

    # 3. Content-Security-Policy: allow each inline script by its exact hash.
    inline_scripts = re.findall(r"<script>(.*?)</script>", html, flags=re.S)
    csp = "; ".join(
        [
            "default-src 'self'",
            "script-src 'self' %s" % " ".join(sha256(s) for s in inline_scripts),
            # Inline <style> and style attributes (animation delays, chart sizes).
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com",
            "img-src 'self' data: blob:",
            # Uploaded PDFs are previewed from blob: URLs in an <iframe>.
            "frame-src 'self' blob:",
            "object-src 'none'",
            # The only outside service the app calls: Google's Gemini API (AI Insights).
            "connect-src 'self' https://generativelanguage.googleapis.com",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]
    )
    headers = """/*
  Content-Security-Policy: {csp}
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Cache-Control: no-cache
""".format(csp=csp)

    # 4. Write a fresh dist/ (only ever delete our own output folder).
    if DIST.exists():
        if DIST.parent != ROOT or DIST.name != "dist":
            sys.exit("Refusing to delete unexpected folder: %s" % DIST)
        shutil.rmtree(DIST, onexc=_clear_readonly_and_retry)
    DIST.mkdir()
    (DIST / "index.html").write_text(html, encoding="utf-8", newline="\n")
    (DIST / "_headers").write_text(headers, encoding="utf-8", newline="\n")

    size = (DIST / "index.html").stat().st_size / 1024
    print("Built dist/index.html (%.0f KB): %d stylesheet(s) and %d scripts inlined" % (size, len(css_refs), len(js_refs)))
    print("Built dist/_headers")
    print("\nDeploy this folder: %s" % DIST)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
