from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 380, "height": 900})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/index.html#classement"); pg.wait_for_timeout(1500)
    n = lambda: pg.locator("#liste details").count()
    first = lambda: pg.locator("#liste summary").first.inner_text().replace("\n"," ")[:50]
    print("p1:", n(), pg.inner_text("#pgi"), "|", pg.inner_text("#pg").replace("\n"," "), "|", first())
    pg.click('#pg [data-pg="4"]'); print("p5:", n(), pg.inner_text("#pgi"), "|", first())
    pg.click('#pg [aria-label="Page précédente"]'); print("prec:", pg.inner_text("#pgi"))
    pg.select_option("#gr", "Actions Asie-Pacifique"); print("asie:", n(), pg.inner_text("#pgi"), "| pager:", pg.inner_text("#pg").replace("\n"," "))
    pg.select_option("#gr", ""); pg.fill("#q", "toyota")
    pg.locator("#liste summary").first.click()
    for m in ["EUR","USD","orig"]:
        pg.select_option("#mo", m); pg.wait_for_timeout(100)
        t = pg.eval_on_selector("#liste dl","e=>e.textContent"); i = t.find("Dernier cours"); print(m, t[i:i+28])
    pg.select_option("#mo", "EUR"); pg.fill("#q", "")
    pg.goto("http://localhost:8765/index.html#actif-azn-l"); pg.reload(); pg.wait_for_timeout(1800)
    print("détail EUR:", pg.inner_text("#detail p.sub")[:110], "|", pg.inner_text("#hinfo")[:50])
    print("largeur:", pg.evaluate("document.documentElement.scrollWidth"), "erreurs:", errs)
    pg.goto("http://localhost:8765/index.html#classement"); pg.wait_for_timeout(1200); pg.locator("#pg").scroll_into_view_if_needed(); pg.screenshot(path="/home/claude/tests/pager.png")
    b.close()
