from playwright.sync_api import sync_playwright
MOCK = """
window.__ecrit=[];
const remote={maj:"2030-01-01T00:00:00.000Z",mp:{i:0,pfs:[{nom:"Depuis le compte",env:"pea5",m:50,n:8,l:[{c:"CW8.PA",q:"2",a:"400",t:"100"}]}]}};
const snap=(d)=>({exists:!!d,data:()=>d,metadata:{fromCache:false}});
const db={doc:p=>({onSnapshot:(f)=>{setTimeout(()=>f(snap(null)),0);return()=>{}}}),
 collection:p=>({doc:k=>({onSnapshot:(f)=>{window.__path=p+"/"+k;setTimeout(()=>f(snap(remote)),300);return()=>{}},set:async d=>{window.__ecrit.push(d)}})})};
window.claude={use:async n=>n==="db"?db:n==="user"?{canEdit:async()=>false,id:async()=>"u1"}:null};
"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.add_init_script(MOCK)
    pg.goto("http://localhost:8765/index.html#mes-portefeuilles"); pg.wait_for_timeout(2500)
    print("chemin:", pg.evaluate("window.__path"))
    print("adopté:", pg.locator("#mpl button").all_inner_texts(), pg.input_value("#mpenv"), "|", pg.inner_text("#mpsync")[:60])
    pg.fill("#mq0", "3"); pg.wait_for_timeout(2000)
    e = pg.evaluate("window.__ecrit"); print("écritures:", len(e), e[-1]["mp"]["pfs"][0]["l"][0] if e else None, e[-1]["maj"] > "2030" if e else None)
    print("erreurs:", errs); b.close()
