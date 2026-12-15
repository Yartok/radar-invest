# Base partagée simulée : vérifie l'affichage de radar/latest, radar/avis et radar/verif
import json
from playwright.sync_api import sync_playwright
j = json.load(open("/home/claude/tests/appli_test.json", encoding="utf-8"))
j["cols"] = j["cols"][:-1] if j["cols"][-1] == "Vérification 2e source" else j["cols"]
j["rows"] = [r[:len(j["cols"])] for r in j["rows"]]
t0, t1 = j["rows"][0][0], j["rows"][1][0]
docs = {"radar/latest": {"genere_le": "2026-12-04", **j},
        "radar/avis": {"date": "2026-12-04", "titre": "Titre <b>test</b>", "paragraphes": ["Un.", "Deux."], "a_surveiller": [{"theme": "IA", "raison": "r", "risque": "x"}]},
        "radar/verif": {"date": "2026-12-04", "items": [{"ticker": t0, "statut": "confirmé", "source": "Reuters", "url": "https://example.com"},
                                                        {"ticker": t1, "statut": "contredit", "source": "Site", "url": "javascript:alert(1)", "note": "autre chiffre"}]}}
init = "window.claude={use:async k=>k==='user'?{canEdit:async()=>false}:{doc:p=>({onSnapshot:(f)=>{const d=DOCS[p];setTimeout(()=>f({exists:!!d,data:()=>d,metadata:{fromCache:false}}),50)}})}};"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script("const DOCS=" + json.dumps(docs, ensure_ascii=False) + ";" + init)
    pg.goto("file:///home/claude/radar-invest-v3.html"); pg.wait_for_timeout(500)
    src = pg.inner_text("#src"); print(src)
    assert "1 confirmés, 0 non confirmés, 1 contredits" in src
    assert "<b>test</b>" in pg.inner_text("#avis")          # texte échappé, pas du HTML
    html = pg.inner_html("#liste")
    assert "javascript:" not in html and 'href="https://example.com"' in html
    print("cartes:", pg.locator("#liste details").count(), "| erreurs:", errs); b.close()
