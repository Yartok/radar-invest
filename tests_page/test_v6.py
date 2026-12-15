from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 380, "height": 900})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/index.html#classement"); pg.wait_for_timeout(1500)
    # Toutes les cartes ETF ont un bloc .eq ; aucune carte d'action n'en a
    for q in ["XLK", "TLT", "IBIT", "EZA", "SOYB", "NVDA"]:
        pg.fill("#q", q); pg.wait_for_timeout(100)
        pg.locator("#liste summary").first.click()
        eq = pg.locator("#liste details[open] .eq")
        print(q, "->", eq.count() and eq.inner_text().replace("\n", " | ")[:260])
    pg.fill("#q", "")
    # Page détaillée avec frais manquants (TLT) : pas d'erreur, tableau rendu
    pg.goto("http://localhost:8765/index.html#actif-tlt"); pg.reload(); pg.wait_for_timeout(1500)
    t = pg.inner_text("#detail"); i = t.find("ETF équivalents"); print("détail TLT:", t[i:i+120].replace("\n", " "))
    pg.screenshot(path="/home/claude/tests/eq_detail.png", full_page=False)
    # Générateur : 3 lignes "En France" sous chaque ETF
    pg.goto("http://localhost:8765/index.html#portefeuille"); pg.wait_for_timeout(1200)
    pg.click("#gbtn"); pg.wait_for_timeout(400)
    print("générateur:", pg.locator("#gres small", has_text="En France").count(), "lignes En France")
    print("largeur:", pg.evaluate("document.documentElement.scrollWidth"), "erreurs:", errs)
    pg.evaluate("location.hash='classement'"); pg.wait_for_timeout(200)
    pg.fill("#q", "XLK"); pg.locator("#liste summary").first.click(); pg.locator("#liste .eq").scroll_into_view_if_needed()
    pg.screenshot(path="/home/claude/tests/eq_carte.png")
    b.close()
