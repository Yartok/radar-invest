import json, sys
from playwright.sync_api import sync_playwright
data = open("/home/claude/tests/appli_test.json", encoding="utf-8").read()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 380, "height": 900})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("file:///home/claude/radar-invest-v3.html")
    # 1) démo
    print("demo:", pg.inner_text("#src")[:40], "|", pg.inner_text("#out")[:60].replace("\n", " "))
    # 2) données compactes chargées via le panneau
    pg.fill("#pt", data); pg.click("#pb")
    print("msg:", pg.inner_text("#ms"), "| cartes:", pg.locator("#liste details").count(), "|", pg.inner_text("#sub")[:20])
    # 3) portefeuille : 2 lignes
    pg.click("#add"); pg.fill("#w1", "40"); pg.fill("#w0", "60")
    pg.select_option("#a1", "AGG")
    print("pf:", pg.inner_text("#so").replace("\n", " ")[:400])
    pg.reload()
    print("après reload: lignes", pg.locator("#pf .ln").count(), pg.input_value("#w1"))
    print("largeur:", pg.evaluate("document.documentElement.scrollWidth"))
    pg.screenshot(path="/home/claude/tests/page.png", full_page=True)
    print("erreurs:", errs); b.close()
