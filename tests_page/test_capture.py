from playwright.sync_api import sync_playwright
MOCK="""
window.__appel=null;
const s=async()=>({text:""});
s.limits=async()=>({images:true});
s.json=async(input,opts)=>{window.__appel={n:input.length,img:(opts.images||[]).length};await new Promise(r=>setTimeout(r,200));
 return {lignes:[{nom:"Amundi MSCI World",code:"CW8.PA",quantite:3,valeur:2094,pru:650},{nom:"Apple Inc",code:"aapl",quantite:null,valeur:"500,5",pru:null},{nom:"Truc <b>inconnu</b>",code:"ZZZ",quantite:5}]}};
window.claude={use:async n=>n==="sample"?s:null};
"""
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(viewport={"width":390,"height":844});err=[]
    pg.on("pageerror",lambda e:err.append(str(e)))
    pg.add_init_script(MOCK)
    pg.goto("http://localhost:8765/index.html#mes-portefeuilles");pg.wait_for_timeout(2000)
    print("bouton visible:",pg.is_visible("#mpcap"))
    n0=pg.evaluate("JSON.parse(localStorage.getItem('rv-mp')||'{\"pfs\":[]}').pfs.length")
    pg.set_input_files("#mpfile",files=[{"name":"cap.png","mimeType":"image/png","buffer":b"\x89PNG\r\n\x1a\nfake"}])
    pg.wait_for_timeout(800)
    print("appel:",pg.evaluate("window.__appel"))
    print("revue:",pg.inner_text("#mpimp").replace("\n"," | ")[:300])
    print("cases:",pg.eval_on_selector_all("#mpimp input[type=checkbox]","x=>x.map(c=>c.checked)"))
    pg.screenshot(path="shots/capture-revue.png",full_page=False)
    # rattacher la ligne inconnue par son nom
    pg.click('[data-rat="2"]');pg.wait_for_timeout(200)
    pg.fill('[data-ik="s"]',"lvmh");pg.wait_for_timeout(200)
    print("choix:",pg.inner_text("#ratl").replace("\n"," | ")[:120])
    pg.click("#ratl button >> nth=0");pg.wait_for_timeout(200)
    print("après rattachement:",pg.inner_text("#mpimp").replace("\n"," | ")[:400])
    print("cases:",pg.eval_on_selector_all("#mpimp input[type=checkbox]","x=>x.map(c=>c.checked)"))
    pg.click('[data-rat="0"]');pg.fill('[data-ik="s"]',"msci world");pg.wait_for_timeout(200)
    print("etf:",pg.inner_text("#ratl").replace("\n"," | ")[:200]);pg.click('[data-rat="0"]')
    pg.screenshot(path="shots/capture-revue.png",full_page=True)
    pg.click("#impnew");pg.wait_for_timeout(800)
    mp=pg.evaluate("JSON.parse(localStorage.getItem('rv-mp'))")
    print("portefeuilles:",n0,"->",len(mp["pfs"]),"lignes:",mp["pfs"][-1]["l"])
    print("valeur:",pg.inner_text("#mpv")[:80].replace("\n"," "))
    print("largeur",pg.evaluate("document.documentElement.scrollWidth"),"erreurs",err)
    b.close()
