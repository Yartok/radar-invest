from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    # l'interface épurée replie le secondaire : le test ouvre tout
    pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('details:not([open]):not(.c)').forEach(d=>d.open=true)).observe(document,{subtree:true,childList:true})")
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/index.html#mes-portefeuilles"); pg.wait_for_timeout(2500)
    print("sync:", pg.inner_text("#mpsync"))
    pg.fill("#mc1", "MC.PA"); pg.fill("#mq1", "2"); pg.fill("#ma1", "500"); pg.fill("#ma0", "450"); pg.wait_for_timeout(200)
    print("ligne0:", pg.inner_text("#mi0")); print("ligne1:", pg.inner_text("#mi1"))
    pg.click("#mpadd"); pg.fill("#mc2", "AAPL"); pg.fill("#mq2", "3"); pg.wait_for_timeout(200)
    pg.select_option("#mpenv", "pea5"); pg.wait_for_timeout(200)
    pg.fill("#mt0", "70"); pg.fill("#mt1", "20"); pg.fill("#mt2", "10"); pg.fill("#mpm", "300"); pg.wait_for_timeout(1500)
    print("MPO:", pg.inner_text("#mpo")[:1800].replace("\n"," | "))
    print("svg passé:", pg.locator("#g-mp polyline").count())
    pg.reload(); pg.wait_for_timeout(2000); print("après reload env:", pg.input_value("#mpenv"), pg.input_value("#ma0"), pg.input_value("#mt0"))
    pg.screenshot(path="tests/v10_mp.png", full_page=True)
    # glossaire
    pg.locator("#mpe .gt").first.click(); pg.wait_for_timeout(200); print("popup:", pg.is_visible("#gpop"), pg.inner_text("#gpt"))
    pg.screenshot(path="tests/v10_pop.png"); pg.click("#gpx")
    # simulateur
    pg.goto("http://localhost:8765/index.html#simulateur"); pg.wait_for_timeout(2500)
    print("simu passé:", pg.inner_text("#bt-pf")[:500].replace("\n"," | "))
    # détail + comparaison
    pg.goto("http://localhost:8765/index.html#actif-cw8-pa"); pg.wait_for_timeout(2500)
    pg.fill("#cmpi", "PSP5.PA"); pg.wait_for_timeout(500)
    print("hinfo:", pg.inner_text("#hinfo")); print("legende:", pg.inner_text("#cmplg")); print("table:", pg.inner_text("#cmpo")[:600].replace("\n"," | "))
    print("courbes:", pg.locator("#gh polyline").count())
    pg.locator("#gh").scroll_into_view_if_needed(); pg.screenshot(path="tests/v10_cmp.png")
    # aide
    pg.goto("http://localhost:8765/index.html#aide"); pg.wait_for_timeout(2500)
    print("etat:", pg.inner_text("#etat").replace("\n"," | "))
    pg.click("#quiz [data-k='1']"); print("quiz:", pg.inner_text("#quiz").replace("\n"," | ")[:300])
    pg.click("#qzn"); print("q2:", pg.inner_text("#quiz")[:80].replace("\n"," | "))
    print("glossaire:", pg.locator("#glol dt").count())
    pg.screenshot(path="tests/v10_aide.png", full_page=True)
    print("largeur:", pg.evaluate("document.documentElement.scrollWidth"), "erreurs:", errs)
    b.close()
