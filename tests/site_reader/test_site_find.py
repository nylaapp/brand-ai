"""site_find.py against a fake store on 127.0.0.1. Run: python -m unittest discover -s tests/site_reader"""
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "plugins" / "site-reader" / "skills" / "site-reader" / "scripts" / "site_find.py"
sys.path.insert(0, str(SCRIPT.parent))
import site_find as sf  # noqa: E402

FOOTER = ("<footer class='footer'><p>Visit us at 19 Bleecker Street, New York</p>"
          "<a href='https://maps.google.com/?q=19+Bleecker+St'>Directions</a></footer>")
HEADER = "<div class='announcement-bar'><p>Now open at 70 Lafayette</p></div><header><nav><a href='/'>Home</a></nav></header>"


def page(title, body, extra_head=""):
    return f"<html><head><title>{title}</title>{extra_head}</head><body>{HEADER}<main>{body}</main>{FOOTER}</body></html>"


PAGES = {
    "/sitemap.xml": "<sitemapindex><sitemap><loc>{base}/sitemap_pages_1.xml</loc></sitemap>"
                    "<sitemap><loc>{base}/sitemap_products_1.xml?from=1&amp;to=9</loc></sitemap></sitemapindex>",
    "/sitemap_pages_1.xml": "<urlset><url><loc>{base}/pages/about</loc></url><url><loc>{base}/pages/visit</loc></url>"
                            "<url><loc>https://elsewhere.example/pages/x</loc></url></urlset>",
    "/sitemap_products_1.xml": "<urlset><url><loc>{base}/products/ring</loc></url></urlset>",
    "/": page("Home", "<h1>Rings</h1>"),
    "/pages/contact": page("Contact", "<p>Write to us.</p>",
                           "<script type='application/ld+json'>{\"address\":{\"streetAddress\":\"19 Bleecker St\"}}</script>"),
    "/pages/about": page("About", "<p>Our studio moved from 19, BLEECKER to Lafayette in 2024.</p>"),
    "/pages/visit": page("Visit", "<p>Book a visit.</p>", "<meta name='description' content='Visit our 19 Bleecker store'>"),
    "/products/ring": page("Ring", "<p>Handmade.</p><img src='a.jpg' alt='The 19 Bleecker window'>"),
}


CATALOG = {
    "/products.json": '{"products":[{"handle":"ring","title":"Ring","body_html":"<p>Try it on at <b>19 Bleecker</b>.</p>","tags":["gold"],"variants":[{"title":"6"}]},'
                      '{"handle":"band","title":"Band","body_html":"<p>Plain.</p>","tags":"x","variants":[]}]}',
    "/collections.json": '{"collections":[{"handle":"rings","title":"Rings","body_html":"Shop rings at 19 Bleecker"}]}',
}


class Store(BaseHTTPRequestHandler):
    base = ""
    shop = False   # serves the catalog lists, as a Shopify store does
    refuse = False  # answers every request with 429, as a store that has had enough

    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.refuse:
            self.send_response(429); self.send_header("Content-Length", "0"); self.end_headers(); return
        path, _, query = self.path.partition("?")
        body = PAGES.get(path)
        if self.shop and path in CATALOG:
            body = CATALOG[path] if "page=1" in query else '{"%s":[]}' % path[1:-5]
        if body is None:
            self.send_response(404); self.end_headers(); return
        data = body.replace("{base}", self.base).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/xml" if path.endswith(".xml") else "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class SiteFind(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Store)
        Store.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def run_find(self, *args):
        out = subprocess.run([sys.executable, str(SCRIPT), Store.base, "--gap", "0", *args], capture_output=True, text=True,
                             encoding="utf-8", timeout=120)
        self.assertEqual(out.returncode, 0, out.stderr)
        return json.loads(out.stdout)

    def test_a_footer_on_every_page_is_one_site_wide_finding(self):
        r = self.run_find("19 Bleecker")
        self.assertEqual(r["scanned"], 5)          # home, contact, about, visit, ring; the policies 404 quietly; off-site skipped
        self.assertEqual(r["failed"], [])
        footer = [g for g in r["found"] if g["where"] == "footer"]
        self.assertEqual(len(footer), 1)
        self.assertTrue(footer[0]["site_wide"])
        self.assertEqual(footer[0]["pages"], 5)
        self.assertIn("theme editor", footer[0]["fix_in"])
        self.assertEqual([g["site_wide"] for g in r["found"]][:2], [True, True])   # site-wide first
        self.assertFalse(r["found"][2]["site_wide"])

    def test_each_place_on_a_page_is_named_with_where_to_fix_it(self):
        r = self.run_find("19 Bleecker")
        by = {(g["where"], g["urls"][0].replace(Store.base, "")): g for g in r["found"] if not g["site_wide"]}
        self.assertIn("BLEECKER", by[("page text", "/pages/about")]["words"])       # case and the comma don't matter
        self.assertEqual(by[("page text", "/pages/about")]["fix_in"], "the page (Online Store, Pages)")
        self.assertIn(("structured data", "/pages/contact"), by)
        self.assertIn(("meta description", "/pages/visit"), by)
        self.assertEqual(by[("image alt text", "/products/ring")]["fix_in"], "the product (Products)")
        self.assertTrue(any(g["where"] == "link address" and g["site_wide"] for g in r["found"]))   # the Maps link

    def test_the_new_address_is_not_reported_and_other_sites_are_not_read(self):
        r = self.run_find("19 Bleecker")
        self.assertFalse(any("elsewhere" in u for g in r["found"] for u in g["urls"]))
        self.assertFalse(any("Lafayette" in g["words"] and g["where"] == "announcement bar" for g in r["found"]))
        self.assertTrue(r["not_checked"])

    def test_a_theme_folder_says_which_file_holds_it(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "sections"))
            with open(os.path.join(d, "sections", "footer-group.json"), "w", encoding="utf-8") as f:
                f.write('{\n  "text": "Visit us at 19 Bleecker Street"\n}\n')
            r = self.run_find("19 Bleecker", "--theme", d, "--out", os.path.join(d, "out"))
            self.assertEqual([(t["file"], t["line"]) for t in r["theme"]], [("sections/footer-group.json", 2)])
            md = Path(d, "out", "found.md").read_text(encoding="utf-8")
            self.assertIn("## Every page · footer", md)
            self.assertIn("`sections/footer-group.json` line 2", md)

    def test_a_shopify_catalog_is_read_in_bulk_and_each_product_is_its_own_fix(self):
        Store.shop = True
        try:
            r = self.run_find("19 Bleecker")
        finally:
            Store.shop = False
        self.assertEqual(r["catalog"], {"products": 2, "collections": 1})
        desc = [g for g in r["found"] if g["where"] == "product description"]
        self.assertEqual([g["urls"] for g in desc], [[Store.base + "/products/ring"]])
        self.assertFalse(desc[0]["site_wide"])
        self.assertEqual(desc[0]["fix_in"], "the product (Products)")
        self.assertTrue(any(g["where"] == "collection description" for g in r["found"]))
        self.assertTrue(any(g["where"] == "footer" and g["site_wide"] for g in r["found"]))   # pages still read

    def test_a_store_that_keeps_refusing_stops_the_reading_and_says_so(self):
        Store.refuse = True
        try:
            started = time.time()
            r = self.run_find("19 Bleecker", "--minutes", "2")
        finally:
            Store.refuse = False
        self.assertLess(time.time() - started, 90)
        self.assertTrue(any("kept asking to slow down" in n for n in r["notes"]), r["notes"])
        self.assertEqual(r["found"], [])

    def test_matching_ignores_case_spacing_and_punctuation_but_not_letters(self):
        rx = sf.pattern("19 Bleecker St")
        self.assertTrue(rx.search("at 19,  bleecker st."))
        self.assertTrue(rx.search("19-Bleecker-St"))
        self.assertFalse(rx.search("119 Bleecker St"))
        self.assertFalse(rx.search("19 Bleecker Street"))   # "St" is a whole word: give "Street" as its own spelling
        self.assertIsNone(sf.pattern("  ,, "))


if __name__ == "__main__":
    unittest.main()
