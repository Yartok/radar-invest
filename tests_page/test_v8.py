import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/index.html#portefeuille"); pg.wait_for_timeout(1500)
    for r, d in [("prudent","simple"), ("dynamique","large")]:
        pg.click(f'#gen [data-q=r] [data-v="{r}"]'); pg.click(f'#gen [data-q=d] [data-v="{d}"]'); pg.click("#gbtn"); pg.wait_for_timeout(300)
        print(r, d, "| anneaux:", pg.locator("#gres .an").count())
        for f in pg.locator("#gres .an").all(): print("  ", f.locator("figcaption").inner_text().replace("\n"," "), "->", f.locator("ul").inner_text().replace("\n"," ").replace("\t"," ")[:150])
        print("   attention:", pg.locator("#gres .pa").inner_text().replace("\n"," / ")[:300])
    pg.locator("#gres .dv").scroll_into_view_if_needed(); pg.screenshot(path="/home/claude/tests/d_gen.png")
    # simulateur avec une action seule
    pg.goto("http://localhost:8765/index.html#simulateur"); pg.wait_for_timeout(500)
    pg.select_option("#a1", "NVDA"); pg.fill("#w1", "30"); pg.wait_for_timeout(300)
    print("simu anneaux:", pg.locator("#so .an").count(), "|", pg.locator("#so .pa").inner_text().replace("\n"," / ")[:300])
    # couverture des actions
    miss = pg.evaluate("""()=>{const o=[...document.querySelectorAll('#a0 optgroup')].filter(g=>g.label.startsWith('Actions')).flatMap(g=>[...g.querySelectorAll('option')].map(x=>x.value));return o}""")
    print("actions dans la liste:", len(miss), "erreurs:", errs)
    pg2 = b.new_page(viewport={"width": 390, "height": 844}, color_scheme="dark"); pg2.goto("http://localhost:8765/index.html#simulateur"); pg2.wait_for_timeout(1500)
    pg2.locator("#so .dv").scroll_into_view_if_needed(); pg2.screenshot(path="/home/claude/tests/d_simu_dark.png")
    b.close()
