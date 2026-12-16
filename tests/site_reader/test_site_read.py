"""site_read.py against a fake site on 127.0.0.1. Run: python -m unittest discover -s tests/site_reader"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "plugins" / "site-reader" / "skills" / "site-reader" / "scripts" / "site_read.py"
spec = importlib.util.spec_from_file_location("site_read", SCRIPT)
sr = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sr)

WORDS = " ".join(["Ceremonial rings made by hand in our New York studio."] * 30)
PAGES = {
    # Curly quotes, an accent and a script no Windows code page holds: the Tiffany page crashed the reader (run 5).
    "/curly": (200, {}, "<html lang=en><head><title>“ENGAGEMENT & WEDDING” · Café 婚礼</title></head><body>"
                        "<h1>“ENGAGEMENT & WEDDING”</h1><p>%s 婚礼 “quoted”</p></body></html>" % WORDS),
    "/denied": (200, {}, "<html><head><title>Access Denied</title></head><body><h1>Access Denied</h1></body></html>"),
    "/forbidden": (403, {}, "<html><head><title>Verifying you are human</title></head><body></body></html>"),
    "/password": (200, {}, "<html><head><title>Opening soon</title></head><body><form action='/password'></form></body></html>"),
    # A "button" class on a container that holds the whole menu: the first-screen line must not become the page.
    "/big-button": (200, {}, "<html><head><title>Rings</title></head><body><main>"
                             "<section style='height:600px'><h1>Rings for every ceremony</h1><a class='button' href='/book'>Book a visit</a>"
                             "<div class='buttons-wrapper'>%s</div></section>"
                             "<section style='height:900px'><h2>Below</h2></section></main></body></html>" % (WORDS * 3)),
}


class Site(BaseHTTPRequestHandler):
    busy = 0

    def log_message(self, *a):
        pass

    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/limited" and Site.busy:
            Site.busy -= 1
            code, headers, body = 429, {"Retry-After": "0"}, "slow down"
        elif path == "/limited":
            code, headers, body = PAGES["/curly"]
        else:
            code, headers, body = PAGES.get(path, (404, {}, "<html><title>Not found</title></html>"))
        data = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        for k, v in headers.items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class SiteRead(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Site)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = "http://127.0.0.1:%d" % cls.server.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def read(self, path, *args, env_extra=None):
        env = {k: v for k, v in os.environ.items() if k not in ("PYTHONIOENCODING", "PYTHONUTF8")}
        env.update(env_extra or {})
        out = subprocess.run([sys.executable, str(SCRIPT), self.base + path, *args], capture_output=True, env=env,
                             timeout=180)
        return out.returncode, out.stdout.decode("utf-8", "replace"), out.stderr.decode("utf-8", "replace")

    def test_words_outside_the_windows_code_page_are_printed_and_saved(self):
        with tempfile.TemporaryDirectory() as d:
            # The console as a Windows one is by default: the reader must still print and save every character.
            code, out, err = self.read("/curly", "--layers", "fetch", "--out", d,
                                       env_extra={"PYTHONIOENCODING": "cp1252", "PYTHONUTF8": "0"})
            self.assertEqual(code, 0, err)
            self.assertNotIn("Traceback", err)
            self.assertIn("“ENGAGEMENT & WEDDING”", out)
            self.assertIn("婚礼", out)
            report = json.loads(Path(d, "report.json").read_text(encoding="utf-8"))
            self.assertIn("婚礼", report["fetch"]["title"])

    def test_a_site_that_limits_fast_readers_is_waited_on(self):
        Site.busy = 1
        code, out, err = self.read("/limited", "--layers", "fetch")
        self.assertEqual(code, 0, err)
        self.assertIn("status 200", out)
        self.assertIn("answered 429 (too many requests); waited", out)
        self.assertNotIn("BLOCKED", out)

    def test_a_bot_check_page_is_not_taken_for_the_page(self):
        code, out, err = self.read("/denied", "--layers", "fetch,layout")
        self.assertIn("BLOCKED: a bot check, not the page (title “Access Denied”)", out)
        self.assertIn("NEXT: read it in the built-in browser", out)
        self.assertNotIn("== DESKTOP", out)                       # nothing rendered and measured from the check

    def test_a_refusal_points_to_the_built_in_browser_not_to_theme_files(self):
        code, out, err = self.read("/forbidden", "--layers", "fetch")
        self.assertIn("BLOCKED: HTTP 403 (“Verifying you are human”)", out)
        self.assertIn("built-in browser", out)
        self.assertNotIn("read the theme files instead", out)

    def test_a_locked_store_still_asks_the_person(self):
        code, out, err = self.read("/password", "--layers", "fetch")
        self.assertIn("password page", out)
        self.assertIn("Ask the person to lift it", out)

    def test_an_unknown_size_is_named(self):
        code, out, err = self.read("/curly", "--layers", "fetch", "--devices", "desktop,watch")
        self.assertIn("Not read, unknown device: watch.", out)

    @unittest.skipUnless(sr.find_chrome(), "no Chrome or Chromium on this machine")
    def test_the_first_screen_line_stays_short(self):
        code, out, err = self.read("/big-button", "--layers", "layout", "--devices", "desktop,mobile", "--wait", "0.5")
        self.assertEqual(code, 0, err)
        firsts = [line for line in out.splitlines() if line.startswith("first screen:")]
        self.assertEqual(len(firsts), 2, out)
        for line in firsts:
            self.assertLess(len(line), 400, line)
            self.assertIn("Book a visit", line)
            self.assertNotIn("Ceremonial rings made by hand", line)   # the container's text is not a button


if __name__ == "__main__":
    unittest.main()
