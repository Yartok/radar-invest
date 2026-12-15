from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    for w,h,cs,n in [(390,844,"light","tel"),(1280,900,"dark","pc")]:
        pg=b.new_page(viewport={"width":w,"height":h},color_scheme=cs);pg.on("pageerror",lambda e:err.append(str(e)))
        pg.goto("http://localhost:8765/index.html#actif-aapl");pg.wait_for_timeout(2500)
        pg.click('details[data-k="pj"] summary');pg.wait_for_timeout(400)
        bb=pg.eval_on_selector("#gp","s=>[s.clientWidth,s.querySelector('polyline')?Math.max(...s.querySelector('polyline').getAttribute('points').split(' ').map(q=>+q.split(',')[0])):0]")
        print(n,"projection largeur svg / x max:",bb)
        pg.locator('details[data-k="pj"]').screenshot(path=f"shots/e-{n}-pj.png")
        pg.goto("http://localhost:8765/index.html#simulateur");pg.wait_for_timeout(2000)
        pg.click('details[data-k="bt-pf"] summary');pg.wait_for_timeout(2500)
        print(n,"passé:",pg.inner_text("#bt-pf")[:90].replace("\n"," "),"| svg",pg.eval_on_selector("#g-pf","s=>s.clientWidth"))
        pg.click('details[data-k="rq-pf"] summary');pg.click('details[data-k="dv-pf"] summary');pg.wait_for_timeout(300)
        pg.fill("#s2","80");pg.wait_for_timeout(500)
        print(n,"ouverts après re-rendu:",pg.eval_on_selector_all("#so details[open]","d=>d.map(x=>x.dataset.k)"))
        pg.goto("http://localhost:8765/index.html#mes-portefeuilles");pg.wait_for_timeout(2000)
        pg.screenshot(path=f"shots/e-{n}-mp.png")
        pg.goto("http://localhost:8765/index.html#accueil");pg.wait_for_timeout(1500)
        pg.screenshot(path=f"shots/e-{n}-acc.png")
        print(n,"débordement:",pg.evaluate("document.documentElement.scrollWidth"))
        pg.close()
    print("erreurs",err);b.close()
