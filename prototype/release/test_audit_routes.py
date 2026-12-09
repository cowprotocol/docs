import json
import runpy
import unittest
from pathlib import Path

audit = runpy.run_path(str(Path(__file__).with_name("audit-routes.py")))["audit"]


def rule(source, destination):
    return {"source": source, "destination": destination, "statusCode": 301}


class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.pages = {"/old": {"terms"}, "/": set(), "/mevblocker": set()}
        self.public = {"/retired": ["terms"]}
        self.plan = {
            "moves": {"/old": "/build/guide"}, "consolidations": {"/retired": "/old"},
            "replaceExternalDestinations": {}, "overrideLegacySources": {},
        }
        self.rules = [rule("/first", "/retired"), rule("/mevblocker/(.+)", "/mevblocker"),
                      rule("/notice", "/mevblocker/searchers")]

    def run_audit(self):
        return audit(self.pages, self.public, self.plan, self.rules)

    def test_flattens_redirects_and_inherits_the_bookmark(self):
        report = self.run_audit()
        self.assertFalse(report["missingBookmarks"])
        rows = {r["source"]: r for r in report["candidateRedirects"]}
        self.assertEqual(rows["/first"], rule("/first", "/build/guide"))
        self.assertEqual(rows["/notice"], rule("/notice", "/mevblocker"))

    def test_published_bookmark_missing_on_rendered_target(self):
        self.pages["/old"].clear()
        self.assertEqual(self.run_audit()["missingBookmarks"],
                         {"/retired#terms": "/build/guide#terms"})

    def test_a_fixed_destination_must_not_discard_a_public_bookmark(self):
        self.pages["/old"].add("other")
        self.plan["consolidations"]["/retired"] = "/old#other"
        self.assertEqual(self.run_audit()["missingBookmarks"],
                         {"/retired#terms": "/build/guide#other"})

    def test_reserved_solver_slug_and_wildcard_cannot_be_reused(self):
        self.rules.append(rule("/solvers/legacy", "/old"))
        for slug in ("/solvers/legacy", "/mevblocker/guide"):
            with self.subTest(slug=slug), self.assertRaisesRegex(ValueError, "shadowed"):
                self.plan["moves"]["/old"] = slug
                self.run_audit()

    def test_loop_and_missing_destination(self):
        for target, message in (("/retired", "loop"), ("/unknown", "missing built")):
            with self.subTest(target=target), self.assertRaisesRegex(ValueError, message):
                self.plan["consolidations"]["/retired"] = target
                self.run_audit()

    def test_two_pages_cannot_claim_the_same_final_slug(self):
        self.pages["/build/guide"] = set()
        with self.assertRaisesRegex(ValueError, "both claim"):
            self.run_audit()

    def test_slash_variants_must_agree(self):
        self.rules.append(rule("/first/", "/old"))
        self.assertEqual(self.run_audit()["counts"]["equivalentTrailingSlashPairs"], 1)
        self.rules[-1] = rule("/first/", "/")
        with self.assertRaisesRegex(ValueError, "trailing-slash conflict"):
            self.run_audit()


class LegacyTaskTests(unittest.TestCase):
    def test_published_categories_and_rate_limits_have_preview_redirects(self):
        release = Path(__file__).resolve().parent
        published = json.loads((release / "published-bookmarks.json").read_text())
        sources = {source for source in published if source.startswith("/category/")}
        sources.add("/cow-protocol/integrate/rate-limits")
        config = json.loads((release.parent.parent / "vercel.json").read_text())
        rules = {row["source"]: row for row in config["redirects"]}
        for source in sorted(sources):
            with self.subTest(source=source):
                self.assertIn(source, rules)
                self.assertEqual(rules[source]["statusCode"], 301)
                self.assertTrue(rules[source]["destination"].startswith("/"))

    def test_limit_order_aliases_keep_the_reader_chosen_price(self):
        plan = json.loads(Path(__file__).with_name("route-plan.json").read_text())
        root = "/tutorials/submit-limit-orders-via-api"
        destinations = {source: target for source, target in plan["overrideLegacySources"].items()
                        if source.startswith(root)}
        self.assertEqual(destinations[root], "/build/guides/place-orders#build-a-fixed-price-limit")
        for step in ("2.-signing-the-limit-order", "3.-placing-the-limit-order"):
            self.assertEqual(destinations[f"{root}/submitting-the-limit-order/{step}"],
                             "/build/guides/place-orders#sign-and-post-the-limit-order")
        self.assertTrue(all("quickstart" not in target and "/integrate/api" not in target
                            for target in destinations.values()))


if __name__ == "__main__":
    unittest.main()
