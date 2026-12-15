import sys
from playwright.sync_api import sync_playwright
tag=sys.argv[1]
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={"width":390,"height":844});err=[]
    pg.on("pageerror",lambda e:err.append(str(e)))
    for t in ["AAPL","CW8.PA"]:
        pg.goto(f"http://localhost:8765/index.html#actif-{t.lower().replace(".","-")}");pg.wait_for_timeout(2500)
        pg.screenshot(path=f"shots/{tag}-det-{t}.png",full_page=True)
    print(err);b.close()
