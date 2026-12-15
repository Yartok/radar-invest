import sys
from playwright.sync_api import sync_playwright
tag=sys.argv[1] if len(sys.argv)>1 else "avant"
tabs=["accueil","classement","portefeuille","simulateur","mes-portefeuilles","aide"]
with sync_playwright() as p:
    b=p.chromium.launch()
    for w,h,n in [(390,844,"tel"),(1280,900,"pc")]:
        pg=b.new_page(viewport={"width":w,"height":h});err=[]
        pg.on("pageerror",lambda e:err.append(str(e)))
        for t in tabs:
            pg.goto(f"http://localhost:8765/index.html#{t}");pg.wait_for_timeout(1800)
            pg.screenshot(path=f"shots/{tag}-{n}-{t}.png",full_page=True)
        print(n,"erreurs:",err)
        pg.close()
    b.close()
