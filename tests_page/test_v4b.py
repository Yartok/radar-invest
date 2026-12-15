from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 380, "height": 900})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    for t in ["uso","azn-l","nvda","weat"]:
        pg.goto("http://localhost:8765/index.html#actif-"+t); pg.reload(); pg.wait_for_timeout(1800)
        print(t, "|", pg.inner_text("#detail p.sub")[:90])
        for k in ["1 mois","1 an","10 ans"]:
            pg.click(f"[data-pl='{k}']"); pg.wait_for_timeout(100)
            pts = pg.evaluate("(()=>{const p=document.querySelector('#gh polyline');return p?p.getAttribute('points').split(' ').length:0})()")
            print("   ", k, pts, pg.inner_text("#hinfo")[:90])
    pg.screenshot(path="/home/claude/tests/detail.png")
    print("erreurs:", errs); b.close()
