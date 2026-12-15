from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={"width":360,"height":800});errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    # l'interface épurée replie le secondaire : le test ouvre tout
    pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('details:not([open]):not(.c)').forEach(d=>d.open=true)).observe(document,{subtree:true,childList:true})")
    pg.goto("http://localhost:8765/index.html#accueil");pg.wait_for_timeout(2000)
    print("carte:",pg.inner_text("#carte")[:200].replace("\n"," "))
    pg.click("[data-cv='pays']");pg.click("[data-cp='12']");print("pays 12m:",pg.inner_text("#carte")[:160].replace("\n"," "))
    pg.locator("#carte").screenshot(path="tests/carte.png")
    # aller à
    pg.fill("#go","MC.PA");pg.dispatch_event("#go","change");pg.wait_for_timeout(1500);print("aller à:",pg.evaluate("location.hash"))
    print("fiche:",pg.inner_text("#detail").split("L’entreprise")[1][:700].replace("\n"," | ") if "L’entreprise" in pg.inner_text("#detail") else "absente")
    pg.click("#detail [data-fav]");print("fav détail:",pg.inner_text("#detail [data-fav]"))
    pg.keyboard.press("Escape");pg.locator("body").click(position={"x":5,"y":5});pg.keyboard.press("/");print("focus /:",pg.evaluate("document.activeElement.id"))
    pg.fill("#go","Onglet : Classement");pg.dispatch_event("#go","change");pg.wait_for_timeout(500)
    pg.select_option("#gr","__fav");pg.wait_for_timeout(300);print("favoris:",pg.inner_text("#liste")[:120].replace("\n"," "))
    pg.goto("http://localhost:8765/index.html#mes-portefeuilles");pg.wait_for_timeout(1500)
    pg.fill("#mc1","AAPL");pg.fill("#mq1","3");pg.wait_for_timeout(800)
    t=pg.inner_text("#mpo");i=t.find("Calendrier");print("calendrier:",t[i:i+300].replace("\n"," | "))
    print("dlz visibles:",pg.locator(".dlz:not([hidden])").count())
    pg.goto("http://localhost:8765/index.html#aide");pg.wait_for_timeout(1500);print("etat:",[l for l in pg.inner_text("#etat").split("\n") if "mensuel" in l.lower()])
    print("largeur",pg.evaluate("document.documentElement.scrollWidth"),"erreurs",errs);b.close()
