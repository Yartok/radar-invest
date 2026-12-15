from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={"width":360,"height":800});err=[]
    pg.on("pageerror",lambda e:err.append(str(e)))
    pg.goto("http://localhost:8765/index.html#accueil");pg.wait_for_timeout(2500)
    for cp in ["j","s","m","12"]:
        pg.click(f'#cpe [data-cp="{cp}"]');pg.wait_for_timeout(1500)
        t=pg.inner_text("#carte").replace("\n"," | ")[:160]
        on=pg.get_attribute(f'#cpe [data-cp="{cp}"]',"class")
        print(cp,on,t)
    print("erreurs:",err)
    b.close()
