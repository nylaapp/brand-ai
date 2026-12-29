"""find_products.py against a fake store on 127.0.0.1 (no network). Run: python -m unittest discover -s tests/find_products"""
import contextlib
import importlib.util
import io
import json
import sys
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

REPO = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("find_products", REPO / "shared" / "scripts" / "find_products.py")
fp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fp)

SAME = "<p>Five stones in a row, set in gold.</p>"


def product(i, handle, title, description, sizes=("6", "7", "8"), lo=499500, hi=499500):
    return {"id": 1000 + i, "handle": handle, "title": title, "description": description, "available": True,
            "price_min": lo, "price_max": hi, "options": [{"name": "Size", "values": list(sizes)}]}


CATALOG = [
    product(1, "arden-five-grey-spinel", "Arden Five Stone Ring - 14k Gold, Grey Spinel", SAME),
    product(2, "arden-five-white-size-7", "Arden Five Stone Ring - 14k Gold & White Diamond", SAME),
    product(3, "arden-five-sapphire", "Arden Five Stone Ring - 14k Gold, Sapphire", "<p>A <b>blue</b> line of light.</p>"),
    product(4, "arden-five-white-emerald-cut", "Arden Five Stone Ring - 14k Gold & White Diamond", SAME,
            sizes=("5", "5.5", "6", "6.5", "7", "7.5", "8"), lo=520000, hi=560000),
    product(5, "arden-three-stone", "Arden Three Stone Ring", "<p>Three stones.</p>"),
    {"id": 2000, "handle": "winter-blend", "title": "Winter Blend", "description": "", "available": False,
     "price_min": 1800, "price_max": 1800, "options": [{"name": "Title", "values": ["Default Title"]}]},
]


class Store(BaseHTTPRequestHandler):
    calls = []
    busy = 0          # answer 429 this many times first
    not_shopify = False
    catalog = CATALOG

    def log_message(self, *a):
        pass

    def send(self, code, body, kind="application/json"):
        data = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        Store.calls.append(u.path)
        if Store.busy:
            Store.busy -= 1
            return self.send(429, "Too many requests", "text/plain")
        if u.path == "/":
            return self.send(200, '<script>Shopify.shop = "acme-test.myshopify.com";</script>', "text/html")
        if u.path == "/search/suggest.json":
            if Store.not_shopify:
                return self.send(200, "<html>not a store</html>", "text/html")
            q = urllib.parse.parse_qs(u.query)
            words = q["q"][0].lower().split()
            hits = [p for p in Store.catalog if any(w in p["title"].lower() for w in words)][: fp.LIMIT]
            return self.send(200, json.dumps({"resources": {"results": {"products": [
                {"title": p["title"], "handle": p["handle"], "url": "/products/%s?_pos=1" % p["handle"]} for p in hits]}}}))
        if u.path.startswith("/products/") and u.path.endswith(".js"):
            h = urllib.parse.unquote(u.path[len("/products/"):-3])
            for p in Store.catalog:
                if p["handle"] == h:
                    return self.send(200, json.dumps(p))
        return self.send(404, "not found", "text/plain")


class FindProducts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Store)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.base = "http://127.0.0.1:%d" % cls.server.server_address[1]

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        Store.calls, Store.busy, Store.not_shopify, Store.catalog = [], 0, False, CATALOG
        self.quiet = mock.patch.object(fp.time, "sleep", lambda s: None)
        self.quiet.start()
        self.addCleanup(self.quiet.stop)

    def run_main(self, *args):
        out = io.StringIO()
        with mock.patch.object(sys, "argv", ["find_products.py", *args]), contextlib.redirect_stdout(out):
            code = fp.main()
        return code, out.getvalue()

    def test_several_matches_ask_which_and_show_what_sets_each_apart(self):
        code, out = self.run_main(self.base, "the Arden Five Stone Ring")
        self.assertEqual(code, 0)
        self.assertIn('FOUND 4 products matching "the Arden Five Stone Ring"', out)
        self.assertNotIn("Three Stone", out)                     # every word of the name has to be in the title
        self.assertIn("SAME TITLE: B and D are all \"Arden Five Stone Ring - 14k Gold & White Diamond\"", out)
        self.assertIn("SAME DESCRIPTION: A, B and D share description 1.", out)
        self.assertIn("price 5,200 to 5,600 | Size 5 to 8 (7)", out)
        self.assertIn('starts: "A blue line of light."', out)    # tags taken out
        self.assertIn("admin https://admin.shopify.com/store/acme-test/products/1004", out)
        self.assertIn("NEXT: ask which one", out)
        self.assertIn("All that share description N", out)
        self.assertIn("Never pick one yourself", out)

    def test_one_match_is_used_and_named(self):
        r = fp.find(self.base, "winter blend")
        self.assertEqual([p["title"] for p in r["products"]], ["Winter Blend"])
        out = fp.report(r)
        self.assertIn("NEXT: use this product", out)
        self.assertIn("Winter Blend | price 18 | sold out | no description", out)   # no "Title Default Title"

    def test_the_link_names_the_product_without_a_search(self):
        code, out = self.run_main(self.base + "/products/arden-five-sapphire")
        self.assertEqual(code, 0)
        self.assertIn("FOUND the product the person linked to", out)
        self.assertNotIn("/search/suggest.json", Store.calls)
        self.assertIn("NEXT: use this product", out)

    def test_ten_results_say_there_may_be_more(self):
        Store.catalog = [product(i, "ring-%d" % i, "Arden Ring %d" % i, "<p>Ring %d.</p>" % i) for i in range(12)]
        r = fp.find(self.base, "Arden Ring")
        self.assertEqual(len(r["products"]), 10)
        self.assertTrue(any("may be more" in n and "/search?q=Arden+Ring&type=product" in n for n in r["notes"]))
        out = fp.report(r)
        self.assertIn("more than four, so not in a question window", out)   # the window holds four options at most
        self.assertIn("type the letter or paste the product's link", out)

    def test_filler_words_are_left_out_of_the_search(self):
        r = fp.find(self.base, "the description of the Arden Five Stone Ring")
        self.assertEqual(len(r["products"]), 4)
        self.assertNotIn("Three Stone", fp.report(r))

    def test_none_found_asks_for_the_link(self):
        code, out = self.run_main(self.base, "Marlow")
        self.assertEqual(code, 1)
        self.assertIn("ask for the product's link", out)

    def test_a_busy_store_is_tried_again(self):
        Store.busy = 2
        r = fp.find(self.base, "Arden Five Stone Ring")
        self.assertEqual(len(r["products"]), 4)

    def test_a_site_that_is_not_a_shopify_store_is_said_plainly(self):
        Store.not_shopify = True
        code, out = self.run_main(self.base, "Arden Five Stone Ring")
        self.assertEqual(code, 2)
        self.assertTrue(out.startswith("NOT READ: the store's search did not answer as a Shopify store does"))

    def test_a_name_of_only_filler_words_is_refused(self):
        code, out = self.run_main(self.base, "the product description")
        self.assertEqual(code, 2)
        self.assertIn("no product name to look for", out)


if __name__ == "__main__":
    unittest.main()
