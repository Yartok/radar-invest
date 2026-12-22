# Évolution du classement : badge ▲/▼ sur les cartes et bloc de l'accueil (servir une copie de site/ avec un appli.json ayant la colonne Veille)
import sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8766/index.html"
with sync_playwright() as p:
    b = p.chromium.launch(); err = []
    pg = b.new_page(viewport={"width": 390, "height": 844}); pg.on("pageerror", lambda e: err.append(str(e)))
    pg.goto(URL + "#accueil"); pg.wait_for_timeout(2500)
    t = pg.inner_text("#evo"); print(t.replace("\n", " | ")[:400])
    assert "Apple" in t.split("Plus forts reculs")[0] and "LVMH" in t.split("Plus forts reculs")[1], t  # Apple montait, LVMH baissait dans la veille simulée
    pg.goto(URL + "#classement"); pg.wait_for_timeout(800)
    pg.fill("#q", "AAPL"); pg.wait_for_timeout(200)
    assert "▲" in pg.inner_text("#liste") or "▼" in pg.inner_text("#liste")
    pg.fill("#q", "SPY"); pg.wait_for_timeout(200)
    assert "▲" not in pg.inner_text("#liste") and "▼" not in pg.inner_text("#liste")  # pas de veille : pas de badge
    pg.fill("#q", ""); pg.wait_for_timeout(200)
    pg.screenshot(path="/tmp/evo.png")
    assert not err, err; print("ok"); b.close()
