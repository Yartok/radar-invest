from playwright.sync_api import sync_playwright
avis={"date":"2026-12-07","titre":"Point de la semaine : l'IA fait trembler les indices","paragraphes":["Vendredi, les actions américaines ont fortement reculé."],"a_surveiller":[{"theme":"Valorisations de l'intelligence artificielle","raison":"La baisse de vendredi montre que le marché doute du retour sur les investissements massifs en puces et centres de données.","risque":"Les titres très concentrés dans ce thème peuvent perdre rapidement plusieurs dizaines de pour cent."}]}
jour={"date":"2026-12-07","lignes":["Nvidia reporte ses comptes trimestriels, l’action recule (suite de la crise Huang).","Vestas chute d’environ 15 % après la casse d’une pale d’éolienne en mer.","Fed mercredi : une hausse de taux est attendue."]}
with sync_playwright() as p:
    b=p.chromium.launch()
    for nom,vp,cs in [("pc_clair",{"width":1280,"height":900},"light"),("pc_sombre",{"width":1280,"height":900},"dark"),("tel_sombre",{"width":360,"height":800},"dark")]:
        pg=b.new_page(viewport=vp,color_scheme=cs);errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
        # l'interface épurée replie le secondaire : le test ouvre tout
        pg.add_init_script("new MutationObserver(()=>document.querySelectorAll('details:not([open]):not(.c)').forEach(d=>d.open=true)).observe(document,{subtree:true,childList:true})")
        pg.goto("http://localhost:8765/index.html#accueil");pg.wait_for_timeout(1500)
        pg.evaluate("([a,j])=>{afficherAvis(a);afficherJour(j)}",[avis,jour])
        pg.screenshot(path=f"tests/{nom}_accueil.png")
        pg.goto("http://localhost:8765/index.html#actif-cw8-pa");pg.wait_for_timeout(2500)
        pg.fill("#cmpi","PSP5.PA");pg.wait_for_timeout(400)
        pg.locator("#px").scroll_into_view_if_needed();pg.screenshot(path=f"tests/{nom}_baisse.png")
        pg.locator("#cmpo").scroll_into_view_if_needed();pg.screenshot(path=f"tests/{nom}_cmp.png")
        pg.goto("http://localhost:8765/index.html#mes-portefeuilles");pg.wait_for_timeout(2000)
        pg.fill("#ma0","600");pg.fill("#mt0","100");pg.fill("#mpm","200");pg.wait_for_timeout(1500)
        pg.locator("#mpo").scroll_into_view_if_needed();pg.screenshot(path=f"tests/{nom}_mp.png")
        pg.locator("#mpe .gt").first.click();pg.wait_for_timeout(300);pg.screenshot(path=f"tests/{nom}_pop.png");pg.click("#gpx")
        pg.goto("http://localhost:8765/index.html#aide");pg.wait_for_timeout(2000);pg.screenshot(path=f"tests/{nom}_aide.png")
        # éléments qui dépassent de leur boîte
        dep=pg.evaluate("""()=>{const W=document.documentElement.clientWidth;return [...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>W+1}).slice(0,5).map(e=>e.tagName+'.'+e.className+'#'+e.id)}""")
        print(nom,"largeur",pg.evaluate("document.documentElement.scrollWidth"),"dépassements",dep,"erreurs",errs)
        pg.close()
    b.close()
