"""Run the generator offline with cached package metadata."""
import io
import json
import os
from pathlib import Path
import runpy
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).with_name("build_catalog.py").resolve()


class CatalogRootTest(unittest.TestCase):
    def generate(self, selector=None, default=None, names=("a.ipk", "b.ipk")):
        repo = "Owner/App"
        overrides = {}
        if selector is not None:
            overrides["asset"] = {repo.lower(): selector}
        if default is not None:
            overrides["root"] = {repo.lower(): default}
        assets = [dict(id=i, name=n, url="https://example.org/" + n) for i, n in enumerate(names)]
        state = {str(i): dict(id=f"app{i}", version="1.0.0", title=n, type="web",
                              sha256="a"*64, size=1, icon=None) for i, n in enumerate(names)}
        with tempfile.TemporaryDirectory() as tmp:
            previous = os.getcwd()
            try:
                os.chdir(tmp)
                Path(".github").mkdir()
                Path(".cache").mkdir()
                Path(".cache/state.json").write_text(json.dumps(state))
                Path(".github/catalog-overrides.json").write_text(json.dumps(overrides))
                Path("report.json").write_text(json.dumps([
                    dict(repo=repo, status="multiple", name="App", ipks=assets)]))
                with patch("urllib.request.urlopen", side_effect=lambda *a, **k: io.BytesIO(b"{}")), \
                        patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": ""}), patch("sys.stdout", io.StringIO()):
                    runpy.run_path(str(SCRIPT))
                result = []
                for p in json.loads(Path("site/apps.json").read_text())["packages"]:
                    desc = Path("site/apps", p["fullDescriptionUrl"].split("/apps/")[1]).read_text()
                    value = p["manifest"].get("rootRequired")
                    if value is None:
                        self.assertNotIn("rootRequired", p["manifest"])
                        self.assertNotIn("<strong>Root:", desc)
                    else:
                        text = {True: "required", False: "not required", "optional": "optional"}[value]
                        self.assertIn(f"<strong>Root:</strong> {text}</p>", desc)
                    result.append((p.get("variant"), value))
                return result
            finally:
                os.chdir(previous)

    def test_per_asset_and_default(self):
        rules = {"^a": {"label": "A", "root": False}, "^b": "B", "^c": {"label": "C", "root": "optional"}}
        self.assertEqual(self.generate(rules, True, ("c.ipk", "b.ipk", "a.ipk", "other.ipk")),
                         [("A", False), ("B", True), ("C", "optional")])
        self.assertEqual(self.generate(rules, True, ("a.ipk",)), [(None, False)])

    def test_legacy_and_unknown(self):
        self.assertEqual(self.generate("^a", False), [(None, False)])
        self.assertEqual(self.generate(["^b", "^a"], "optional"), [("b", "optional"), ("a", "optional")])
        self.assertEqual(self.generate(), [("a", None), ("b", None)])

    def test_cytv_selects_only_setup_packages(self):
        config = json.loads((SCRIPT.parents[1] / "catalog-overrides.json").read_text())
        repo = "Razdva122/clean-your-tv-lg-webos"
        names = ("click.cytv.setup_1.0.7_all.ipk", "click.cytv.home_1.29.3_all.ipk",
                 "click.cytv.installer_1.0.5_all.ipk", "click.cytv.helper_0.11.28_arm.ipk",
                 "io.github.razdva122.cytvinstaller_1.0.1_all.ipk")
        self.assertEqual(self.generate(config["asset"][repo], config["root"].get(repo), names),
                         [("webOS 5+", True), ("webOS 9+", False)])

    def test_invalid_root(self):
        for value in ("false", 1, None):
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.generate({"^a": {"root": value}})


if __name__ == "__main__":
    unittest.main()
