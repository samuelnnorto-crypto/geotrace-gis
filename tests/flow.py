"""Playwright smoke test of the browser workflow. No uploads or external services."""

from pathlib import Path
from tempfile import TemporaryDirectory
import json
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = sys.argv[1] if len(sys.argv) > 1 else (root / "index.html").as_uri()
with sync_playwright() as pw, TemporaryDirectory() as tmp:
    for engine in ("chromium", "firefox", "webkit"):
        browser = getattr(pw, engine).launch()
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.set_default_timeout(25000 if url.startswith("https://") else 6500)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url, timeout=45000)
        assert page.locator(".row").count() == 7
        assert page.inner_text("#issueCount") == "2"
        page.click("#export")
        assert page.is_disabled("#save-dxf") and page.is_enabled("#save-csv")
        page.click("#close")
        page.click("#see")
        assert page.locator(".checkRow").count() == 2
        page.click("#fix")
        assert page.inner_text("#issueCount") == ""
        page.click("#review")
        assert page.locator(".row").count() == 7
        page.click("#undo")
        page.click("#review")
        page.click("#fix")
        page.click("#export")
        for ext in ["csv", "dxf", "geojson"]:
            with page.expect_download() as action:
                page.click("#save-" + ext)
            action.value.save_as(Path(tmp) / ("review." + ext))
        assert (
            len(json.loads((Path(tmp) / "review.geojson").read_text())["features"]) == 7
        )
        assert "LWPOLYLINE" in (Path(tmp) / "review.dxf").read_text()
        assert "20567.99" in (Path(tmp) / "review.csv").read_text(encoding="utf8")
        page.click("#close")
        page.click("#import")
        page.set_input_files("#file", str(Path(tmp) / "review.dxf"))
        page.wait_for_function("document.getElementById('zone').value==='32N'")
        page.check("#units")
        page.click("#open")
        page.wait_for_selector("#panel", state="hidden")
        assert page.locator(".row").count() == 7
        page.click("#import")
        page.set_input_files(
            "#file",
            {
                "name": "invalid.geojson",
                "mimeType": "application/json",
                "buffer": b"{}",
            },
        )
        page.click("#open")
        page.wait_for_selector("#error", state="visible")
        assert page.inner_text("#error")
        page.set_input_files("#file", str(root / "samples/alder-bend.geojson"))
        page.click("#open")
        page.wait_for_selector("#panel", state="hidden")
        assert page.inner_text("#issueCount") == "2"
        page.click("#reset")
        page.click("#grid")
        page.click("#plus")
        page.click("#fit")
        page.click("#labels")
        page.click("[data-layer=PARCELS]")
        assert page.is_hidden("#detail")
        page.click('[data-id="1"]')
        assert page.is_visible("#detail")
        page.click("#lang")
        assert page.inner_text("#project") == "桤木河湾"
        for width in (320, 390, 768, 1024, 1440):
            page.set_viewport_size({"width": width, "height": 830})
            assert page.evaluate(
                "document.documentElement.scrollWidth <= innerWidth"
            ), width
        assert not errors, errors
        print(engine, "workflow passed", flush=True)
        browser.close()
