import json
from playwright.sync_api import sync_playwright
j = json.load(open("/home/claude/tests/appli_test.json", encoding="utf-8"))
docs = {"radar/latest": {"genere_le": "2026-12-04", **j},
        "radar/verif": {"date": "2026-12-04", "items": [{"ticker": j["rows"][0][0], "statut": "confirmé", "source": "Test", "url": "https://example.com", "note": "ok"}]}}
init = "window.claude={use:async k=>k==='user'?{canEdit:async()=>false}:{doc:p=>({onSnapshot:(f)=>{const d=DOCS[p];setTimeout(()=>f({exists:!!d,data:()=>d,metadata:{fromCache:false}}),50)}})}};"
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in (380, 900):
        pg = b.new_page(viewport={"width": w, "height": 900}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("const DOCS=" + json.dumps(docs, ensure_ascii=False) + ";" + init)
        pg.goto("http://localhost:8765/index.html"); pg.wait_for_timeout(400)
        pg.locator("#liste summary").first.click(); pg.locator("#liste .lk").first.click(); pg.wait_for_timeout(600)
        assert pg.is_visible("#detail") and not pg.is_visible("#accueil")
        print(w, "hinfo:", pg.inner_text("#hinfo"), "| hdd:", pg.inner_text("#hdd")[:90])
        print("  courbe points:", pg.evaluate("document.querySelector('#gh polyline').getAttribute('points').split(' ').length"))
        for k in ["1 mois", "5 ans", "10 ans"]:
            pg.click(f"[data-pl='{k}']"); print("  ", pg.inner_text("#hinfo")[:60])
        pg.fill("#pn", "5"); pg.locator("#px").fill("50")
        print("  pres:", pg.inner_text("#pres").replace("\n", " ")[:260])
        print("  lignes projection:", pg.locator("#gp polyline").count(), "| largeur:", pg.evaluate("document.documentElement.scrollWidth"))
        pg.screenshot(path=f"/home/claude/tests/detail_{w}.png", full_page=False)
        pg.click("text=Retour au classement"); pg.wait_for_timeout(200)
        assert pg.is_visible("#accueil") and not pg.is_visible("#detail")
        print("  retour OK | erreurs:", errs); pg.close()
    b.close()
