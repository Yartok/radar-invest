from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    pg=b.new_page(viewport={"width":390,"height":844});pg.on("pageerror",lambda e:err.append(str(e)))
    pg.goto("http://localhost:8765/index.html#classement");pg.wait_for_timeout(3000)
    def vu(t):
        pg.fill("#q",t);pg.wait_for_timeout(150)
        return t in pg.eval_on_selector_all("[data-fs]","l=>l.map(x=>x.dataset.fs)")
    pg.check("#fpea")
    for x in ["MC.PA","SAP.DE","ASML.AS","CW8.PA","SPY","PSP5.PA"]:assert vu(x),x
    for x in ["AAPL","AZN.L","NESN.SW","GLD","AGG","NVO"]:assert not vu(x),x
    pg.uncheck("#fpea")
    for x in ["AAPL","GLD"]:assert vu(x),x
    pg.fill("#q","");pg.check("#fpea");pg.wait_for_timeout(200)
    pg.screenshot(path="/home/claude/shots/pea.png")
    print("ok, erreurs",err);b.close()
