{
const K={re:"Score rentabilité",ri:"Score risque",rr:"Score rendement/risque",po:"Score popularité",niv:"Niveau de risque",est:"Estimation prudente %/an",bas:"Scénario bas %/an",haut:"Scénario haut %/an",c1:"10 000 en 10 ans : bas",c2:"10 000 en 10 ans : central",c3:"10 000 en 10 ans : haut",vol:"Volatilité %",dd:"Pire baisse (10 ans) %",cg:"Rendement annuel moyen depuis le début %",p12:"Perf 12 mois %",p1s:"Perf 1 semaine %",co:"Corrélation monde",p6:"Perf 6 mois %",p3a:"Perf annuelle 3 ans %",dep:"Données depuis",dc:"Dernier cours",ap:"Articles positifs",an:"Articles négatifs"};
const W={prudent:{rr:.25,re:.15,se:.5,po:.1},equilibre:{rr:.3,re:.3,se:.3,po:.1},dynamique:{rr:.3,re:.5,se:.1,po:.1}};
const HINT={prudent:"Profil prudent : la sécurité pèse le plus (50 %).",equilibre:"Profil équilibré : rendement, rentabilité et sécurité à poids égal (30 % chacun).",dynamique:"Profil dynamique : la rentabilité pèse le plus (50 %), la sécurité le moins."};
const mk=(a,g,re,ri,rr,po,est,vol,dd,cg,p12,p1s,co)=>({Actif:a,Groupe:g,[K.re]:re,[K.ri]:ri,[K.rr]:rr,[K.po]:po,[K.est]:est,[K.vol]:vol,[K.dd]:dd,[K.cg]:cg,[K.p12]:p12,[K.p1s]:p1s,[K.co]:co});
const DEMO=[mk("ETF monde diversifié (exemple)","ETF monde et grands indices",72,32,75,90,6.9,15,-34,7.5,9,1.2,1),mk("Obligations d’État (exemple)","Obligations",48,28,55,70,4.3,9,-30,3.8,2,-.3,.2),mk("ETF technologie (exemple)","ETF secteurs et thèmes",84,58,62,80,9.5,26,-36,13,22,4.1,.85),mk("Action géante IA (exemple)","Actions Amériques",90,82,64,95,11,45,-65,25,40,7.5,.7),mk("Or (exemple)","ETF monde et grands indices",60,36,58,75,4.8,15,-32,5.5,25,-2.2,.15),mk("Pétrole (exemple)","Or, matières premières et Bitcoin",30,62,20,65,2,35,-70,-1,-8,-5.4,.35),mk("Marché émergent (exemple)","ETF pays et régions",45,48,40,60,6.8,18,-35,3,10,2.6,.75),mk("Petite action (exemple)","Actions Amériques",65,70,45,40,8,38,-55,10,12,-6.1,.6)].map((r,i)=>({Ticker:"DÉMO-"+(i+1),...r}));
/* Monnaie d’affichage des cours et page du classement (50 actifs par page) */
let monnaie="EUR",page=0;try{monnaie=localStorage.getItem("rv-mo")||"EUR"}catch(e){}
const PAR_PAGE=50;
/* Catégories dans un ordre logique : ETF larges, puis ciblés, obligations, matières premières, actions par région */
const ORDRE=["ETF monde et grands indices","ETF pays et régions","ETF secteurs et thèmes","Obligations","Or, matières premières et Bitcoin","Actions Amériques","Actions Europe, Afrique et Moyen-Orient","Actions Asie-Pacifique"];
const cats=()=>[...new Set(data.map(r=>r.Groupe))].sort((a,b)=>(ORDRE.indexOf(a)+1||99)-(ORDRE.indexOf(b)+1||99));
/* Facteur de conversion et symbole pour afficher le cours d’un actif dans la monnaie choisie */
function conv(r){const t=+r["Taux USD"];if(monnaie==="orig"||!t)return[1,devise(r)];if(monnaie==="USD")return[t,"$"];
 const e=data.find(x=>x.Devise==="EUR"&&+x["Taux USD"]);return e?[t/+e["Taux USD"],"€"]:[1,devise(r)]}
let VOL=null,verif={},verifDate="",data=[],genere=null,demo=true,profil="equilibre",groupe="",DB=null,canW=false,loadTimer=null,dbMsg="";
const $=s=>document.querySelector(s);
/* Blocs repliables : l'état ouvert/fermé survit aux re-rendus (clé data-k) ; un graphique se redessine à l'ouverture */
const OUV=new Set(),pli=(k,t,res,corps,x="")=>`<details class="i" data-k="${k}"${x}${OUV.has(k)?" open":""}><summary><span>${t}${res?`<small>${res}</small>`:""}</span></summary>${corps}</details>`;
document.addEventListener("toggle",e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.dataset.k)return;d.open?OUV.add(d.dataset.k):OUV.delete(d.dataset.k);if(d.open){if(d.dataset.bt)passe(d.dataset.bt);if(d.dataset.k==="pj")projection()}},true);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=(v,d=1)=>v==null||isNaN(v)?"–":Number(v).toLocaleString("fr-FR",{maximumFractionDigits:d,minimumFractionDigits:d});
const sg=(v,d=1)=>(v>0?"+":"")+num(v,d);
const eur=v=>Number(v).toLocaleString("fr-FR",{maximumFractionDigits:0})+" €";
const gv=(r,k)=>r[k]??50;
/* rang de la veille : mêmes poids appliqués aux sous-scores de la mise à jour précédente (colonne Veille) */
let EVO={};
function evolutions(){
 const w=W[profil],v=r=>{const x=r.Veille;return Array.isArray(x)?w.rr*(x[0]??50)+w.re*(x[1]??50)+w.se*(100-(x[2]??50))+w.po*(x[3]??50):null};
 const rg=a=>Object.fromEntries(a.sort((x,y)=>y.s-x.s).map((x,i)=>[x.t,i+1]));
 const auj=rg(data.map(r=>({t:r.Ticker,s:sc(r)}))),hier=rg(data.filter(r=>v(r)!=null).map(r=>({t:r.Ticker,s:v(r)})));
 EVO={};for(const t in auj)EVO[t]=hier[t]?hier[t]-auj[t]:null}
const evoTxt=t=>{const d=EVO[t];return d==null?"":d>0?`<i class="up" aria-label="gagne ${d} place${d>1?"s":""}">▲${d}</i>`:d<0?`<i class="dn" aria-label="perd ${-d} place${d<-1?"s":""}">▼${-d}</i>`:""};
function afficherEvo(){
 evolutions();const a=data.filter(r=>EVO[r.Ticker]).sort((x,y)=>EVO[y.Ticker]-EVO[x.Ticker]);
 if(!a.length){$("#evo").innerHTML="<small>Disponible à partir de la prochaine mise à jour.</small>";return}
 const li=r=>`<li><span class="nm">${esc(r.Actif)}<small>${esc(r.Groupe)}</small></span><span class="${EVO[r.Ticker]>0?"up":"dn"}">${EVO[r.Ticker]>0?"+":"−"}${Math.abs(EVO[r.Ticker])} place${Math.abs(EVO[r.Ticker])>1?"s":""}</span></li>`;
 const up=a.filter(r=>EVO[r.Ticker]>0).slice(0,5),dn=a.filter(r=>EVO[r.Ticker]<0).slice(-5).reverse();
 $("#evo").innerHTML=`<div class="box"><h3>Plus fortes progressions</h3><ul class="ol">${up.map(li).join("")||"<li>Aucune</li>"}</ul></div><div class="box"><h3>Plus forts reculs</h3><ul class="ol">${dn.map(li).join("")||"<li>Aucun</li>"}</ul></div>`}
const sc=r=>{const w=W[profil];return w.rr*gv(r,K.rr)+w.re*gv(r,K.re)+w.se*(100-gv(r,K.ri))+w.po*gv(r,K.po)};
/* Dates en heure de Paris (YYYY-MM-DD) */
const aujourdhui=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris"}).format(new Date());
/* dernier jour de Bourse avant aujourd'hui (pas de mise à jour le samedi ni le dimanche) */
function hier(){const d=new Date(aujourdhui()+"T00:00:00Z");do d.setUTCDate(d.getUTCDate()-1);while(d.getUTCDay()===0||d.getUTCDay()===6);return d.toISOString().slice(0,10)}
const weekend=()=>[0,6].includes(new Date(aujourdhui()+"T00:00:00Z").getUTCDay());
const jolie=s=>new Date(s+"T00:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"});
function norm(r){const o={...r},e=o[K.est],v=o[K.vol];
 if(o[K.bas]==null&&e!=null&&v!=null){const m=v/Math.sqrt(10);o[K.bas]=e-m;o[K.haut]=e+m}
 [[K.c1,K.bas],[K.c2,K.est],[K.c3,K.haut]].forEach(([c,k])=>{if(o[c]==null&&o[k]!=null)o[c]=10000*Math.pow(1+o[k]/100,10)});
 if(!o[K.niv]){const s=gv(o,K.ri);o[K.niv]=s<=30?"Faible":s<=50?"Modéré":s<=70?"Élevé":"Très élevé"}
 return o}
/* Format compact {cols, rows} (appli.json) ou liste d'objets (classement_marches.json) */
const DEV={USD:"$",EUR:"€",GBP:"£",GBp:"pence",JPY:"¥",CHF:"CHF",USX:"cents $",ZAc:"cents ZAR",ILA:"agorot"};
const devise=r=>r.Devise?DEV[r.Devise]||r.Devise:/\.(PA|AS)$/.test(r.Ticker)?"€":"$";
const versObjets=d=>Array.isArray(d.cols)&&Array.isArray(d.rows)?d.rows.map(r=>Object.fromEntries(d.cols.map((c,i)=>[c,r[i]]))):d.actifs;
const R=(l,v)=>`<dt>${l}</dt><dd>${v}</dd>`;
/* Indices de volatilité : [nom, dernier, moyenne 1 an, rang dans l'année %, variation 1 semaine, actifs liés] */
const IVL={"VIX":"volatilité attendue du S&P 500 sur 30 jours (« indice de la peur »)","VXN":"volatilité attendue du Nasdaq 100","RVX":"volatilité attendue des petites capitalisations USA","VSTOXX":"volatilité attendue des actions européennes (Euro Stoxx 50)","VXEEM":"volatilité attendue des marchés émergents","VXEWZ":"volatilité attendue de la bourse brésilienne","VXFXI":"volatilité attendue des actions chinoises","India VIX":"volatilité attendue de la bourse indienne (Nifty 50)","GVZ":"volatilité attendue de l’or","VXSLV":"volatilité attendue de l’argent","OVX":"volatilité attendue du pétrole","MOVE":"volatilité attendue des taux d’intérêt américains","VXTLT":"volatilité attendue des obligations d’État long terme"};
const ivNiv=p=>p<25?"bas pour l’année":p<75?"dans la moyenne de l’année":"haut pour l’année";
const ivDe=t=>VOL?VOL.filter(v=>Array.isArray(v)&&Array.isArray(v[5])&&v[5].includes(t)):null;
const ivCourt=t=>{const l=ivDe(t);return l==null?"":l.length?l.map(v=>`${esc(v[0])} ${num(+v[1])} (${ivNiv(+v[3])})`).join(" · "):"Néant"};
const ivLong=t=>{const l=ivDe(t);return l==null?"<small>Pas encore disponible : arrive avec la prochaine mise à jour.</small>":l.length?l.map(v=>`<div class="dt"><span><b style="text-align:left">${esc(v[0])}</b> · ${esc(IVL[v[0]]||"indice de volatilité")}</span><b>${num(+v[1])}</b><small>Moyenne sur 1 an : ${num(+v[2])}. Plus haut que ${num(+v[3],0)} % des jours de l’année : ${ivNiv(+v[3])}. Sur 1 semaine : ${sg(+v[4])} point${Math.abs(+v[4])>=2?"s":""}.</small></div>`).join(""):"<p><b>Néant</b> : aucun indice de volatilité publié pour ce marché.</p>"};
/* Contrôle web quotidien (radar/verif) : statut d'un chiffre extrême comparé à une autre source */
const LV={"confirmé":"chiffre confirmé par une autre source","non confirmé":"chiffre non confirmé, prudence","contredit":"chiffre contredit par une autre source, prudence"};
const ctrl=i=>{const u=/^https:\/\//.test(i.url||"")?i.url:"";const src=esc(i.source||"source");
 return `${i.statut==="confirmé"?"":"<b>"}${esc(LV[i.statut]||i.statut)}${i.statut==="confirmé"?"":"</b>"}${i.source?` (${u?`<a href="${esc(u)}" target="_blank" rel="noopener">${src}</a>`:src})`:""}${i.note?`<br><small>${esc(i.note)}</small>`:""}`};
function majSrc(){
 let h;
 if(demo)h='<div class="demo">DÉMO : chiffres fictifs pour tester l’appli. Les vraies données arrivent après la première mise à jour.</div>';
 else{const ok=genere&&genere>=hier();
  h=`<div class="src"><span>Données du ${esc(jolie(genere))}</span><em class="st ${ok?"ok":"ko"}">${ok?"À jour":"Mise à jour du jour en attente"}</em>${weekend()?"<small>Pas de mise à jour le week-end : les marchés sont fermés.</small>":""}</div>`;
  const v=Object.values(verif),n=x=>v.filter(i=>i.statut===x).length;
  if(v.length)h+=`<small>Contrôle web du ${esc(jolie(verifDate))} : les chiffres les plus extrêmes ont été comparés à d’autres sources. ${n("confirmé")} confirmés, ${n("non confirmé")} non confirmés, ${n("contredit")} contredits.</small>`}
 $("#src").innerHTML=h+(dbMsg?`<small>${esc(dbMsg)}</small>`:"");
 etat();
 $("#sub").textContent=`Compare ${data.length} marchés, ETF, actions et matières premières selon le rendement, le risque et la popularité.`}
function outsiders(){
 const a=data.filter(r=>typeof r[K.p1s]==="number").sort((x,y)=>y[K.p1s]-x[K.p1s]);
 if(!a.length){$("#out").innerHTML="<small>Pas encore de données sur la semaine.</small>";return}
 const li=r=>{const z=r[K.vol]?Math.abs(r[K.p1s])/(r[K.vol]/Math.sqrt(52)):null;
  return `<li><span class="nm">${esc(r.Actif)}<small>${esc(r.Groupe)}${z!=null&&z>=1.5?` · ${num(z)}× son mouvement habituel`:""}${verif[r.Ticker]?" · "+esc(LV[verif[r.Ticker].statut]||""):""}</small></span><span class="${r[K.p1s]>=0?"up":"dn"}">${sg(r[K.p1s])} %</span></li>`};
 $("#out").innerHTML=`<div class="box"><h3>Plus fortes hausses</h3><ul class="ol">${a.slice(0,5).map(li).join("")}</ul></div><div class="box"><h3>Plus fortes baisses</h3><ul class="ol">${a.slice(-5).reverse().map(li).join("")}</ul></div>`}
function render(){
 const cl={"Faible":"f","Modéré":"m","Élevé":"e","Très élevé":"t"};
 const q=($("#q").value||"").trim().toLowerCase();
 const fp=$("#fpea").checked;
 const rows=data.filter(r=>(!fp||peaOk(r.Ticker))&&(!groupe||(groupe==="__fav"?FAV.has(r.Ticker):r.Groupe===groupe))&&(!q||(r.Actif+" "+r.Ticker+" "+r.Groupe).toLowerCase().includes(q))).map(r=>({r,s:sc(r)})).sort((a,b)=>b.s-a.s);VUE=rows;
 const nbp=Math.max(1,Math.ceil(rows.length/PAR_PAGE));page=Math.min(page,nbp-1);const deb=page*PAR_PAGE,vue=rows.slice(deb,deb+PAR_PAGE);
 $("#pgi").textContent=rows.length?`Actifs ${deb+1} à ${deb+vue.length} sur ${rows.length}`:"";
 $("#pg").innerHTML=nbp>1?`<button data-pg="${page-1}"${page?"":" disabled"} aria-label="Page précédente">‹</button>`+Array.from({length:nbp},(_,k)=>`<button data-pg="${k}"${k===page?' class="on" aria-current="page"':""}>${k+1}</button>`).join("")+`<button data-pg="${page+1}"${page<nbp-1?"":" disabled"} aria-label="Page suivante">›</button>`:"";
 $("#liste").innerHTML=vue.map((x,j)=>{const r=x.r,i=deb+j,[f,sy]=conv(r);
  const n=r[K.ap]!=null?R("Actualités 7 jours (info)",`${esc(r[K.ap])} positifs · ${esc(r[K.an])} négatifs`):"";
  return `<details class="c"><summary><b>${i+1}${evoTxt(r.Ticker)}</b><span class="nm"><span><i class="fs" data-fs="${esc(r.Ticker)}"${FAV.has(r.Ticker)?"":" hidden"}>★ </i>${esc(r.Actif)}</span><small>${esc(r.Ticker)} · ${esc(r.Groupe)}</small></span><span class="sc">${num(x.s,0)}<i style="width:${Math.max(0,Math.min(100,x.s))}%"></i></span><em class="b ${cl[r[K.niv]]||"m"}">${esc(r[K.niv])}</em></summary><dl>`+
  (r[K.dc]!=null?R("Dernier cours",`${esc(prix(+r[K.dc]*f))} ${esc(sy)}`):"")+R("Estimation prudente",`${num(r[K.est])} %/an (${num(r[K.bas])} à ${num(r[K.haut])})`)+
  R("10 000 € dans 10 ans",`${eur(r[K.c1])} · ${eur(r[K.c2])} · ${eur(r[K.c3])}`)+
  R("Rendement moyen depuis le début",`${num(r[K.cg])} %/an`)+R("Performance 12 mois",`${num(r[K.p12])} %`)+R("Performance 1 semaine",`${num(r[K.p1s])} %`)+
  R("Volatilité",`${num(r[K.vol])} %`)+R("Pire baisse (10 ans)",`${num(r[K.dd])} %`)+R("Lien avec le marché mondial",num(r[K.co],2))+(verif[r.Ticker]?R("Contrôle web",ctrl(verif[r.Ticker])):"")+(VOL?R("Indicateurs de volatilité",ivCourt(r.Ticker)):"")+
  R("Rentabilité · risque",`${num(r[K.re],0)} · ${num(r[K.ri],0)}`)+R("Rendement/risque · popularité",`${num(r[K.rr],0)} · ${num(r[K.po],0)}`)+n+`</dl>${troisEtf(r.Ticker)}<p style="margin:0;padding:0 .8rem .8rem">${etoile(r.Ticker)} <a class="lk" href="#${slug(r.Ticker)}">Développer</a></p></details>`}).join("")||`<p>${q?"Aucun actif ne correspond à ta recherche.":"Aucune donnée."}</p>`}
/* ---- Simulateur de portefeuille ---- */
let lignes=[],mode="pct";
const MDH={pct:"Compose un portefeuille avec plusieurs actifs et une part pour chacun. Les parts sont ramenées à 100 % si leur total est différent.",eur:"Indique la valeur actuelle de chaque placement que tu possèdes déjà (en €). La simulation part de ce total, et tes versements mensuels sont répartis dans les mêmes proportions. Si un placement n’est pas dans la liste, choisis l’actif le plus proche (par exemple un ETF monde pour un fonds actions monde)."};
/* Change de mode en convertissant les lignes : parts (%) <-> montants (€) */
function choisirMode(m,conv){if(m!==mode&&conv){const P=Math.max(0,+$("#s1").value||0),tw=lignes.reduce((s,l)=>s+Math.max(0,+l.w||0),0)||1;
 lignes=lignes.map(l=>({...l,w:m==="eur"?Math.round(Math.max(0,+l.w||0)/tw*P):Math.round(Math.max(0,+l.w||0)/tw*1000)/10}))}
 mode=m==="eur"?"eur":"pct";document.querySelectorAll("#md button").forEach(b=>{b.classList.toggle("on",b.dataset.m===mode);b.setAttribute("aria-pressed",b.dataset.m===mode)});
 $("#mdh").textContent=MDH[mode];$("#s1l").textContent=mode==="eur"?"Valeur actuelle (€)":"Départ (€)";$("#s1").readOnly=mode==="eur"}
const parT=t=>data.find(r=>r.Ticker===t);
function options(){return cats().map(g=>`<optgroup label="${esc(g)}">${data.filter(r=>r.Groupe===g).map(r=>`<option value="${esc(r.Ticker)}">${esc(r.Actif)}</option>`).join("")}</optgroup>`).join("")}
/* ETF réellement achetable choisi pour une ligne (ETF_DOM) : le simulateur déduit ses frais */
const etfsDe=t=>{const d=ETF_DOM[DOM_DE[t]];return d?d.e:null};
const etfChoisi=l=>{const L=etfsDe(l.t);return L?L.find(x=>x[1]===l.e)||null:null};
const infoEtf=x=>x?`ISIN ${esc(x[1])} · ${frais(x[2])} · PEA : ${peaTxt(x[4])}`:"";
function dessinerLignes(){
 const o=options(),pea=$("#pea")?$("#pea").checked:true;
 lignes.forEach(l=>{const L=etfsDe(l.t);if(!L)delete l.e;else if(!L.some(x=>x[1]===l.e))l.e=etfTries(DOM_DE[l.t],pea)[0][1]});
 $("#pf").innerHTML=lignes.map((l,i)=>{const L=etfsDe(l.t);
  return `<div class="ln"><div><label for="a${i}">Actif ${i+1}</label><select id="a${i}" data-i="${i}" data-k="t">${o}</select></div><div><label for="w${i}">${mode==="eur"?"Montant (€)":"Part (%)"}</label><input id="w${i}" data-i="${i}" type="number" min="0"${mode==="eur"?"":' max="100"'} inputmode="decimal" value="${esc(l.w)}"></div><button data-x="${i}" aria-label="Retirer l’actif ${i+1}" title="Retirer">✕</button>${L?`<div class="lne"><label for="e${i}">ETF à acheter en France</label><select id="e${i}" data-i="${i}" data-k="e">${etfTries(DOM_DE[l.t],true).map(x=>`<option value="${esc(x[1])}">${esc(x[0])}${x[4]===1?" · PEA":""}</option>`).join("")}</select><small id="ei${i}">${infoEtf(etfChoisi(l))}</small></div>`:""}</div>`}).join("");
 lignes.forEach((l,i)=>{$("#a"+i).value=l.t;if(l.e&&$("#e"+i))$("#e"+i).value=l.e});
 calcPf()}
/* ---- Graphiques de diversification : type de placement, zone, secteur (partie actions), devise ----
   Répartitions indicatives : les ETF larges sont découpés selon les poids approximatifs de leur indice (fin 2026). */
const SECT={T:"Technologie",F:"Finance",S:"Santé",I:"Industrie",D:"Conso. discrétionnaire",C:"Communication",B:"Conso. de base",E:"Énergie",M:"Matériaux",U:"Services publics",R:"Immobilier",X:"Plusieurs secteurs (non détaillé)"};
const ZONES={U:"États-Unis",E:"Europe",J:"Japon",M:"Pays émergents",A:"Autres pays développés",P:"Plusieurs pays (thèmes)",N:"Or, matières, bitcoin"};
const ACT=Object.fromEntries(("NVDA T U,MSFT T U,AAPL T U,GOOGL C U,AMZN D U,META C U,AVGO T U,TSLA D U,BRK-B F U,JPM F U,LLY S U,V F U,MA F U,WMT B U,ORCL T U,XOM E U,UNH S U,COST B U,NFLX C U,JNJ S U,PG B U,HD D U,BAC F U,ABBV S U,KO B U,AMD T U,PLTR T U,CRM T U,CSCO T U,CVX E U,MRK S U,PEP B U,ADBE T U,MCD D U,IBM T U,GE I U,TMO S U,ABT S U,INTU T U,QCOM T U,TXN T U,CAT I U,NOW T U,GS F U,MS F U,AXP F U,DIS C U,AMGN S U,ISRG S U,UBER I U,BKNG D U,RTX I U,HON I U,LIN M U,NEE U U,PFE S U,SPGI F U,LMT I U,MU T U,ANET T U,VRT I U,CEG U U,CRWD T U,PANW T U,SHOP T A,RY F A,TD F A,ENB E A,CNQ E A,"+
 "ASML.AS T E,NVO S E,SAP.DE T E,MC.PA D E,RMS.PA D E,OR.PA B E,TTE.PA E E,SAN.PA S E,AIR.PA I E,SU.PA I E,AI.PA M E,CS.PA F E,SAF.PA I E,BNP.PA F E,EL.PA S E,DG.PA I E,BN.PA B E,RI.PA B E,ORA.PA C E,ENGI.PA U E,HO.PA I E,SGO.PA I E,DSY.PA T E,LR.PA I E,CAP.PA T E,ML.PA D E,GLE.PA F E,SIE.DE I E,ALV.DE F E,DTE.DE C E,RHM.DE I E,MBG.DE D E,NESN.SW B E,RHHBY S E,NOVN.SW S E,UBSG.SW F E,ABBN.SW I E,AZN.L S E,SHEL.L E E,HSBA.L F E,ULVR.L B E,RR.L I E,INGA.AS F E,ITX.MC D E,SAN.MC F E,IBE.MC U E,RACE.MI D E,ENEL.MI U E,UCG.MI F E,ATCO-A.ST I E,SPOT C E,"+
 "TSM T M,2317.TW T M,2454.TW T M,005930.KS T M,000660.KS T M,7203.T D J,6758.T D J,8306.T F J,6861.T T J,8035.T T J,6501.T I J,9983.T D J,7974.T C J,9984.T C J,7011.T I J,0700.HK C M,9988.HK D M,1810.HK T M,3690.HK D M,1211.HK D M,300750.SZ I M,600519.SS B M,1398.HK F M,0941.HK C M,PDD D M,RELIANCE.NS E M,HDFCBANK.NS F M,TCS.NS T M,INFY.NS T M,ICICIBANK.NS F M,BHARTIARTL.NS C M,D05.SI F A,"+
 "BHP.AX M A,CBA.AX F A,CSL.AX S A,NAB.AX F A,WES.AX D A,RIO.AX M A,MELI D M,NU F M,VALE M M,PBR E M,ITUB F M,WALMEX.MX B M,SQM M M,2222.SR E M,1120.SR F M,NPN.JO D M,FSR.JO F M,CHKP T A,TEVA S A,"+
 "WFC F U,C F U,SCHW F U,BLK F U,PGR F U,CB F U,AJG F U,ICE F U,CME F U,BX F U,KKR F U,PNC F U,USB F U,COF F U,AON F U,MCO F U,MET F U,AIG F U,PYPL F U,AMP F U,ACN T U,AMAT T U,LRCX T U,KLAC T U,ADI T U,INTC T U,MRVL T U,SNPS T U,CDNS T U,APH T U,DELL T U,MSI T U,ADSK T U,WDAY T U,FTNT T U,APP T U,TEL T U,NXPI T U,MCHP T U,ON T U,ROP T U,TMUS C U,VZ C U,T C U,CMCSA C U,CHTR C U,TTWO C U,LOW D U,NKE D U,SBUX D U,TJX D U,CMG D U,ORLY D U,AZO D U,MAR D U,HLT D U,ABNB D U,GM D U,F D U,LULU D U,DHI D U,PM B U,MO B U,MDLZ B U,CL B U,MNST B U,TGT B U,KR B U,EL B U,DHR S U,SYK S U,BSX S U,MDT S U,GILD S U,VRTX S U,REGN S U,BMY S U,CVS S U,CI S U,ELV S U,HCA S U,MCK S U,COR S U,EW S U,UNP I U,UPS I U,DE I U,BA I U,ETN I U,GD I U,NOC I U,LHX I U,MMM I U,ITW I U,EMR I U,PH I U,CSX I U,NSC I U,FDX I U,WM I U,RSG I U,CTAS I U,GWW I U,JCI I U,TT I U,PWR I U,DAL I U,AXON I U,HWM I U,TDG I U,GEV I U,COP E U,EOG E U,SLB E U,MPC E U,PSX E U,VLO E U,OXY E U,WMB E U,KMI E U,OKE E U,HAL E U,SHW M U,APD M U,ECL M U,FCX M U,NEM M U,NUE M U,DOW M U,VMC M U,MLM M U,DUK U U,SO U U,D U U,AEP U U,EXC U U,SRE U U,XEL U U,VST U U,PLD R U,AMT R U,EQIX R U,WELL R U,SPG R U,O R U,DLR R U,BN F A,CP I A,CNI I A,BMO F A,TRI I A,SU E A,KER.PA D E,STLAP.PA D E,PUB.PA C E,VIE.PA U E,ACA.PA F E,AC.PA D E,URW.PA R E,STMPA.PA T E,ERF.PA S E,EN.PA I E,TEP.PA I E,ALO.PA I E,SW.PA D E,BVI.PA I E,RNO.PA D E,ENX.PA F E,FGR.PA I E,ADP.PA I E,CA.PA B E,AMUN.PA F E,MT.AS M E,BAS.DE M E,BAYN.DE S E,BMW.DE D E,VOW3.DE D E,MUV2.DE F E,DBK.DE F E,DB1.DE F E,IFX.DE T E,ADS.DE D E,DHL.DE I E,EOAN.DE U E,RWE.DE U E,HEN3.DE B E,MRK.DE S E,HNR1.DE F E,ENR.DE I E,MTX.DE I E,SHL.DE S E,ADYEN.AS F E,PRX.AS C E,WKL.AS I E,AD.AS B E,HEIA.AS B E,PHIA.AS S E,ASM.AS T E,ISP.MI F E,G.MI F E,ENI.MI E E,PRY.MI I E,MONC.MI D E,LDO.MI I E,TRN.MI U E,SRG.MI U E,PST.MI F E,BBVA.MC F E,CABK.MC F E,AMS.MC T E,FER.MC I E,AENA.MC I E,TEF.MC C E,REP.MC E E,CLNX.MC C E,DSV.CO I E,VWS.CO I E,ORSTED.CO U E,CARL-B.CO B E,MAERSK-B.CO I E,VOLV-B.ST I E,INVE-B.ST F E,ERIC-B.ST T E,ASSA-B.ST I E,HM-B.ST D E,EQT.ST F E,SAAB-B.ST I E,NOKIA.HE T E,NESTE.HE E E,SAMPO.HE F E,EQNR.OL E E,ABI.BR B E,UCB.BR S E,CRH M E,RYA.IR I E,EDP.LS U E,GALP.LS E E,BP.L E E,GSK.L S E,LSEG.L F E,REL.L I E,BATS.L B E,DGE.L B E,BARC.L F E,GLEN.L M E,BA.L I E,AAL.L M E,ARM T E,ZURN.SW F E,CFR.SW D E,LONN.SW S E,SIKA.SW M E,HOLN.SW M E,ALC S E,SREN.SW F E,8058.T I J,8001.T I J,8031.T I J,6098.T I J,4063.T M J,9432.T C J,9433.T C J,8316.T F J,8411.T F J,4502.T S J,4568.T S J,6367.T I J,6902.T D J,7267.T D J,6981.T T J,6273.T I J,4519.T S J,8766.T F J,6954.T I J,7741.T S J,6503.T I J,4661.T D J,2914.T B J,6146.T T J,6857.T T J,0939.HK F M,3988.HK F M,1299.HK F A,0388.HK F A,2318.HK F M,0883.HK E M,0857.HK E M,9618.HK D M,9999.HK C M,9888.HK C M,2020.HK D M,0016.HK R A,2269.HK S M,1088.HK E M,3968.HK F M,BAJFINANCE.NS F M,LT.NS I M,HINDUNILVR.NS B M,ITC.NS B M,SBIN.NS F M,KOTAKBANK.NS F M,SUNPHARMA.NS S M,MARUTI.NS D M,HCLTECH.NS T M,M&M.NS D M,2308.TW T M,2382.TW T M,2881.TW F M,2412.TW C M,3711.TW T M,005380.KS D M,035420.KS C M,207940.KS S M,105560.KS F M,O39.SI F A,U11.SI F A,BBCA.JK F M,BBRI.JK F M,WBC.AX F A,ANZ.AX F A,MQG.AX F A,GMG.AX R A,WDS.AX E A,ABEV B M,WEGE3.SA I M,BAP F M,GFNORTEO.MX F M,AMXB.MX C M,2010.SR M M,7010.SR C M,MTN.JO C M,SBK.JO F M").split(",").map(x=>{const[t,s,z]=x.split(" ");return[t,{s,z}]}));
/* poids sectoriels approximatifs des grands indices */
const PROF={monde:{T:27,F:16,I:11,D:10,S:9,C:8,B:6,E:4,M:3,U:3,R:2},sp500:{T:34,F:13,D:10,C:10,S:9,I:8,B:5,E:3,U:3,R:2,M:2},nasdaq:{T:52,C:16,D:13,S:5,B:5,I:5,U:2,M:2},
 europe:{F:23,I:18,S:14,B:9,D:8,T:8,M:6,E:5,U:5,C:3,R:1},france:{D:22,I:22,S:10,F:9,B:8,E:7,T:6,M:6,U:5,C:3,R:2},emergents:{T:26,F:23,D:13,C:9,I:7,M:6,E:5,B:4,S:3,U:3,R:1},
 petitesus:{I:18,F:17,S:16,T:13,D:10,R:6,E:5,M:5,B:4,U:3,C:3},japon:{I:24,D:17,T:14,F:14,C:8,S:7,B:5,M:5,R:3,E:2,U:1}};
const PROF_DE={"IWDA.AS":"monde","CW8.PA":"monde",SPY:"sp500","PSP5.PA":"sp500",QQQ:"nasdaq","PUST.PA":"nasdaq",IWM:"petitesus",EEM:"emergents","PAEEM.PA":"emergents",VGK:"europe","MEUD.PA":"europe","C50.PA":"europe",EWQ:"france","CAC.PA":"france",EWJ:"japon"};
const SECT_ETF={XLK:"T",SMH:"T",AIQ:"T",IGV:"T",CIBR:"T",XLV:"S",XBI:"S",XLF:"F",XLE:"E",URA:"E",XLI:"I",ITA:"I",GRID:"I",XLY:"D",XLC:"C",XLB:"M",COPX:"M",GDX:"M",REMX:"M",LIT:"M",XLU:"U",ICLN:"U",XLP:"B",VNQ:"R"};
const Z_ETF={};"SPY PSP5.PA QQQ PUST.PA IWM VTV RSP USMV SCHD XLK XLV XLF XLE XLI XLY XLC XLB XLU XLP IGV XBI ITA VNQ AGG IEF LQD TLT SHY TIP HYG".split(" ").forEach(t=>Z_ETF[t]={U:1});
"VGK MEUD.PA C50.PA CAC.PA EWQ EWG EWU EWL EWI EWP".split(" ").forEach(t=>Z_ETF[t]={E:1});
"EEM PAEEM.PA INDA MCHI EWT EWY EWZ EWW EZA KSA EMB".split(" ").forEach(t=>Z_ETF[t]={M:1});
"SMH AIQ CIBR GRID URA ICLN COPX GDX REMX LIT".split(" ").forEach(t=>Z_ETF[t]={P:1});
Object.assign(Z_ETF,{"IWDA.AS":{U:.72,E:.15,J:.05,A:.08},"CW8.PA":{U:.72,E:.15,J:.05,A:.08},EWJ:{J:1},EWC:{A:1},EWA:{A:1}});
const EURO=new Set("C50.PA CAC.PA EWQ EWG EWI EWP".split(" "));
function classeDe(r){const t=r.Ticker;if(t==="VNQ")return"Immobilier";if(r.Groupe==="Obligations")return"Obligations";
 if(r.Groupe.startsWith("Or")){if(t==="IBIT")return"Bitcoin";if(["GLD","SLV","PPLT","PALL"].includes(t))return"Or et métaux précieux";return"Matières premières"}return"Actions"}
/* un ETF « Global Aggregate » acheté à la place d’AGG détient des obligations du monde entier (poids approximatifs de l’indice) */
function zoneDe(r,x){if(x&&/Global Aggregate/i.test(x[0]))return{U:.4,E:.25,J:.1,M:.12,A:.13};const a=ACT[r.Ticker];if(a)return{[a.z]:1};if(Z_ETF[r.Ticker])return Z_ETF[r.Ticker];return classeDe(r)==="Actions"?{P:1}:{N:1}}
function secteurDe(r){const a=ACT[r.Ticker];if(a)return{[a.s]:1};if(SECT_ETF[r.Ticker])return{[SECT_ETF[r.Ticker]]:1};const p=PROF[PROF_DE[r.Ticker]];
 if(p){const s=Object.values(p).reduce((a,b)=>a+b,0);return Object.fromEntries(Object.entries(p).map(([k,v])=>[k,v/s]))}return{X:1}}
/* devise vue d'un épargnant en euros ; un ETF « couvert en euros » (EUR Hedged) compte en euro */
function deviseDe(r,x){if(x&&/EUR Hedged|couvert en euros/i.test(x[0]))return{"Euro":1};const a=ACT[r.Ticker];
 if(a)return{[r.Devise==="EUR"?"Euro":a.z==="U"?"Dollar US":"Autres devises"]:1};
 if(EURO.has(r.Ticker))return{"Euro":1};const z=zoneDe(r,x),o={};
 Object.entries(z).forEach(([k,v])=>{const d=k==="U"||k==="N"||(k==="M"&&r.Ticker==="EMB")?{"Dollar US":1}:k==="E"?{"Euro":.55,"Autres devises":.45}:{"Autres devises":1};Object.entries(d).forEach(([c,f])=>o[c]=(o[c]||0)+v*f)});return o}
const COUL=["#007aff","#34c759","#ff9500","#af52de","#ff2d55","#5ac8fa","#ffcc00","#a2845e","#5856d6","#30b0c7","#ff3b30","#8e8e93"];
function donut(titre,parts,noms,legende){const e=Object.entries(parts).filter(([,v])=>v>.0005).sort((a,b)=>b[1]-a[1]);if(!e.length)return"";
 const lib=k=>noms?noms[k]||k:k,gap=e.length>1?.8:0;let acc=0;
 const arcs=e.map(([k,v],i)=>{const l=Math.max(.01,v*100-gap),s=`<circle r="15.9155" cx="21" cy="21" fill="none" style="stroke:${COUL[i%COUL.length]}" stroke-width="5.5" stroke-dasharray="${l.toFixed(2)} ${(100-l).toFixed(2)}" stroke-dashoffset="${(25-acc*100).toFixed(2)}"/>`;acc+=v;return s}).join("");
 return `<figure class="an"><figcaption>${esc(titre)}${legende?`<small>${esc(legende)}</small>`:""}</figcaption><svg viewBox="0 0 42 42" role="img" aria-label="${esc(titre)} : ${esc(e.map(([k,v])=>`${lib(k)} ${num(v*100,0)} %`).join(", "))}"><circle r="15.9155" cx="21" cy="21" fill="none" style="stroke:var(--fill)" stroke-width="5.5"/>${arcs}<text x="21" y="21.2" text-anchor="middle" class="an1">${num(e[0][1]*100,0)} %</text><text x="21" y="26" text-anchor="middle" class="an2">${esc(lib(e[0][0]).split(" ")[0])}</text></svg>
 <ul>${e.map(([k,v],i)=>`<li><i style="background:${COUL[i%COUL.length]}"></i><span>${esc(lib(k))}</span><b>${num(v*100,0)} %</b></li>`).join("")}</ul></figure>`}
/* items : [{r, w (fraction du portefeuille), x (ETF choisi ou null)}] */
function diversif(items,cle){const add=(o,parts,w)=>Object.entries(parts).forEach(([k,f])=>o[k]=(o[k]||0)+w*f);
 const cl={},zo={},se={},dv={};let act=0;
 items.forEach(({r,w,x})=>{const c=classeDe(r);cl[c]=(cl[c]||0)+w;add(zo,zoneDe(r,x),w);add(dv,deviseDe(r,x),w);if(c==="Actions"){act+=w;add(se,secteurDe(r),w)}});
 if(act)Object.keys(se).forEach(k=>se[k]/=act);
 const pts=[],us=zo.U||0,etr=1-(dv["Euro"]||0),top=Object.entries(se).filter(([k])=>k!=="X").sort((a,b)=>b[1]-a[1])[0],gros=items.filter(y=>ACT[y.r.Ticker]).sort((a,b)=>b.w-a.w)[0];
 if(us>.6)pts.push(`${num(us*100,0)} % de ton portefeuille dépend des États-Unis. C’est courant (un ETF monde en contient environ 72 %), mais une crise américaine toucherait la plus grande partie de ton argent.`);
 if(top&&top[1]>.35&&act>.2)pts.push(`Le secteur ${SECT[top[0]].toLowerCase()} pèse ${num(top[1]*100,0)} % de ta partie actions : un seul secteur peut chuter fortement d’un coup.`);
 if(gros&&gros.w>.1)pts.push(`${gros.r.Actif} pèse ${num(gros.w*100,0)} % à elle seule : une seule entreprise peut perdre 50 % ou plus, même si le marché tient.`);
 if(etr>.5)pts.push(`${num(etr*100,0)} % est exposé à d’autres devises que l’euro : la hausse ou la baisse du dollar change ta performance en euros, dans les deux sens.`);
 if(act>.9)pts.push(`${num(act*100,0)} % en actions : des baisses de 30 à 50 % sont possibles lors d’une crise.`);
 if(!pts.length)pts.push("Pas de concentration marquée sur un pays, un secteur, une entreprise ou une devise.");
 const gr=`<div class="dv">${donut("Type de placement",cl)}${donut("Zone géographique",zo,ZONES)}${act?donut("Secteurs",se,SECT,`de la partie actions (${num(act*100,0)} %)`):""}${donut("Devises",dv,null,"pour un épargnant en euros")}</div>`,pa=`<h3>Points d’attention</h3><ul class="pa">${pts.map(p=>`<li>${esc(p)}</li>`).join("")}</ul>`,nt=`<p><small>Répartition indicative : les ETF larges (monde, S&P 500, Nasdaq, Europe, émergents…) sont découpés selon les poids approximatifs de leur indice, les actions selon leur pays et leur secteur principal. Les ETF thématiques sont comptés dans un seul secteur. Les obligations mondiales (« Global Aggregate ») sont réparties selon les pays émetteurs.</small></p>`;
 return cle?`<div class="box">${pa}</div>`+pli("dv-"+cle,"Répartition","type de placement, zones, secteurs, devises",gr+nt):`<h3>${G("diversification","Diversification")}</h3>${gr}${pa}${nt}`}
const G=(k,t)=>`<button type="button" class="gt" data-g="${k}">${t}</button>`;
const GLOS={
 "volatilite":["Volatilité","Ampleur habituelle des variations d’un placement sur un an. Avec 20 %, une année à ±20 % autour de la moyenne est courante. Plus elle est haute, plus le parcours est agité."],
 "pire-baisse":["Pire baisse","Plus forte chute entre un sommet et le creux qui suit. Elle montre ce qu’il aurait fallu supporter sans vendre."],
 "estimation":["Estimation prudente","Rendement annuel retenu par l’appli pour ses scénarios : un mélange d’un rendement de référence (7 % pour les actions) et du rendement passé plafonné. Ce n’est pas une promesse."],
 "correlation":["Lien avec le marché mondial","Nombre entre 0 et 1 qui dit à quel point un actif bouge comme le MSCI World. Mélanger des actifs peu liés réduit le risque du portefeuille."],
 "etf":["ETF (fonds indiciel coté)","Fonds qui achète d’un coup tous les titres d’un indice (par exemple le MSCI World) et s’achète en Bourse comme une action. Frais bas, diversification immédiate."],
 "indice":["Indice","Panier de titres qui sert de référence à un marché : CAC 40, S&P 500, MSCI World… Un ETF cherche à reproduire sa performance."],
 "isin":["Code ISIN","Identifiant unique de 12 caractères d’un titre (ex. FR0010315770). C’est le code à saisir chez ton courtier pour acheter exactement le bon ETF."],
 "frais":["Frais annuels (TER)","Pourcentage prélevé chaque année par un ETF, déjà déduit de sa performance. 0,2 % au lieu de 0,7 % peut représenter plusieurs milliers d’euros sur 20 ans."],
 "pea":["PEA (plan d’épargne en actions)","Enveloppe française réservée aux actions de l’Union européenne (et de l’EEE) et aux ETF éligibles. Après 5 ans, les gains ne paient que les prélèvements sociaux (18,6 % en 2026). Versements limités à 150 000 €."],
 "cto":["Compte-titres (CTO)","Compte sans plafond où l’on peut acheter presque tout (actions du monde entier, obligations…). Les gains sont taxés à 31,4 % (flat tax 2026) quand on vend."],
 "enveloppe":["PEA ou compte-titres ?","Le PEA est fiscalement avantageux après 5 ans, mais n’accepte que les actions européennes et des ETF éligibles. Le compte-titres accepte presque tout, mais chaque gain est taxé à 31,4 % quand tu vends."],
 "pfu":["Flat tax (PFU)","Prélèvement forfaitaire unique sur les gains de placement : 12,8 % d’impôt sur le revenu + 18,6 % de prélèvements sociaux, soit 31,4 % depuis 2026. On peut choisir le barème progressif à la place."],
 "ps":["Prélèvements sociaux","CSG, CRDS et prélèvement de solidarité payés sur les gains de placement : 18,6 % depuis le 1er janvier 2026 (17,2 % avant)."],
 "pru":["Prix d’achat (prix de revient unitaire)","Prix moyen payé pour une unité, frais d’achat compris. Si tu as acheté en plusieurs fois, ton courtier l’affiche, souvent sous le nom « PRU »."],
 "plus-value":["Plus-value","Gain entre ton prix d’achat et le prix actuel. Elle est « latente » tant que tu n’as pas vendu : rien n’est encore gagné ni taxé."],
 "diversification":["Diversification","Répartir son argent entre des placements qui ne bougent pas tous ensemble (pays, secteurs, types d’actifs). Elle réduit le risque sans forcément réduire le rendement moyen."],
 "reequilibrage":["Rééquilibrage","Revenir à la répartition que tu t’es fixée quand les marchés l’ont déformée. Le plus simple : orienter tes nouveaux versements vers les lignes en retard sur leur cible."],
 "versements":["Versements programmés","Investir la même somme chaque mois. Tu achètes plus de parts quand c’est bas, moins quand c’est haut, et tu évites de tout placer au pire moment."],
 "composes":["Intérêts composés","Les gains produisent à leur tour des gains. À 7 % par an, une somme double en environ 10 ans."],
 "obligation":["Obligation","Prêt à un État ou à une entreprise qui te verse des intérêts. En général moins risquée qu’une action, mais son prix baisse quand les taux d’intérêt montent."],
 "change":["Risque de change","Un placement en dollars gagne ou perd en euros quand le dollar monte ou baisse, en plus de sa propre performance."],
 "per":["PER (cours / bénéfices)","Cours de l’action divisé par le bénéfice par action. Un PER de 20 veut dire que le cours vaut 20 ans de bénéfices actuels : le marché attend de la croissance. À comparer avec des entreprises du même secteur."],
 "dividende":["Dividende et date de détachement","Part des bénéfices versée aux actionnaires. Pour la toucher, il faut détenir l’action la veille de la date de détachement ; le cours baisse d’autant ce jour-là. Le paiement arrive quelques jours ou semaines plus tard."],
 "analystes":["Consensus des analystes","Moyenne des avis des analystes de banques et de courtiers qui suivent une entreprise : achat fort, achat, conserver, alléger, vente. Ils se trompent souvent et suivent parfois la tendance."],
 "objectif":["Objectif de cours","Cours que les analystes jugent atteignable d’ici environ 12 mois. C’est une estimation, pas une promesse : la fourchette entre le plus bas et le plus haut montre leur désaccord."],
 "scenario":["Scénarios pessimiste, normal, optimiste","Estimation ± volatilité/√années : la fourchette par an se resserre avec le temps, car bonnes et mauvaises années se compensent en partie. La réalité peut en sortir."]};
/* [question, réponses, indice de la bonne, explication] */
const QUIZ=[
 ["Un ETF, c’est…",["Une action d’une seule entreprise","Un fonds coté en Bourse qui reproduit un indice","Un livret à capital garanti"],1,"Un ETF achète tous les titres d’un indice (MSCI World, CAC 40…) : une seule ligne suffit pour être diversifié."],
 ["Une volatilité de 20 % veut dire…",["Que tu vas perdre 20 %","Que des variations d’environ ±20 % sur un an sont courantes","Que tu vas gagner 20 % par an"],1,"La volatilité mesure l’ampleur habituelle des hausses et des baisses, pas leur sens."],
 ["Si ton portefeuille baisse de 50 %, de combien doit-il monter pour revenir au départ ?",["+50 %","+100 %","+25 %"],1,"100 € qui tombent à 50 € doivent doubler (+100 %) pour revenir à 100 €. C’est pour ça que limiter les grosses baisses compte autant."],
 ["Pourquoi diversifier ?",["Pour garantir un gain","Pour qu’un seul placement ne puisse pas faire chuter tout le portefeuille","Pour payer moins d’impôts"],1,"La diversification réduit le risque, mais ne garantit rien."],
 ["Dans un PEA ouvert depuis plus de 5 ans, les gains retirés sont soumis à…",["Rien du tout","La flat tax de 31,4 %","Seulement les prélèvements sociaux (18,6 % en 2026)"],2,"Après 5 ans, plus d’impôt sur le revenu : seuls les prélèvements sociaux restent dus."],
 ["Investir 100 € chaque mois plutôt que tout d’un coup…",["Lisse ton prix d’achat dans le temps","Garantit de ne jamais perdre","Supprime les frais"],0,"Les versements réguliers évitent de tout placer au pire moment, sans supprimer le risque."],
 ["Des frais de 0,2 % au lieu de 0,7 % par an, sur 20 ans…",["Ne changent presque rien","Peuvent coûter plusieurs % du capital final","Ne comptent que la première année"],1,"Les frais se cumulent chaque année comme les intérêts composés, mais contre toi."],
 ["Un actif a fait +80 % en un an. Cela veut dire…",["Qu’il va forcément continuer","Qu’il est sans risque","Rien de sûr pour la suite : il est peut-être devenu cher"],2,"Les performances passées ne prédisent pas l’avenir, surtout après une très forte hausse."],
 ["Un ETF MSCI World contient environ…",["70 % d’actions américaines","Autant de chaque pays","Surtout des actions européennes"],0,"L’indice suit la taille des entreprises : les États-Unis pèsent environ 70 %."],
 ["Une obligation, c’est…",["Une part d’entreprise","Un prêt à un État ou une entreprise qui verse des intérêts","Un lingot d’or"],1,"En général moins risquée qu’une action, mais son prix baisse quand les taux montent."],
 ["Les intérêts composés, c’est…",["Gagner aussi sur les gains déjà obtenus","Des intérêts fixes sur la seule mise de départ","Des frais bancaires"],0,"À 7 % par an, une somme double en environ 10 ans grâce à cet effet."],
 ["Une plus-value « latente », c’est…",["Un gain déjà encaissé","Un gain sur le papier, tant que tu n’as pas vendu","Un impôt"],1,"Tant que tu ne vends pas, le gain peut encore disparaître, et il n’est pas taxé."]];
let avisDate="";
/* État des données : chaque source et sa fraîcheur */
function etat(){const e=$("#etat");if(!e)return;if(demo){e.innerHTML="<small>Données de démonstration : les vraies données arrivent avec la première mise à jour.</small>";return}
 const L=(n,ok,t)=>`<div class="dt"><span>${n}</span><b><em class="st ${ok?"ok":"ko"}">${ok?"À jour":"En retard"}</em></b><small>${t}</small></div>`,pj=d=>new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Paris"}).format(d);
 const cm=COURS&&COURS.maj?new Date(COURS.maj.replace(/Z$/,":00Z")):null,lun=new Date(aujourdhui()+"T00:00:00Z");lun.setUTCDate(lun.getUTCDate()-8);
 e.innerHTML=L("Classement et scores",genere>=hier(),`Données du ${esc(jolie(genere))}. Publiées chaque matin vers 10 h, du lundi au vendredi.`)+
 L("Cours de « Mes avoirs »",!!cm&&pj(cm)>=hier(),cm?`Dernier relevé : ${esc(cm.toLocaleString("fr-FR",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Paris"}))}. Relevés à 10 h 20 et 16 h 30 en semaine.`:"Pas encore de relevé publié : la clôture de la veille est utilisée.")+
 L("Historique des graphiques",histEtat==="ok",histEtat==="ok"?`${Object.keys(HIST).length} actifs.`:histEtat==="ko"?"Indisponible pour le moment.":"Chargement…")+
 L("Point de la semaine",!!avisDate&&avisDate>=lun.toISOString().slice(0,10),avisDate?`Semaine du ${esc(jolie(avisDate))}. Rédigé chaque lundi matin.`:"Pas encore publié.")+
 L("Données mensuelles (entreprise, analystes, calendrier)",!!MENS&&(Date.now()-Date.parse(MENS.maj))<40*864e5,MENS?`Mises à jour le ${esc(jolie(MENS.maj))}. Récupérées le 1er de chaque mois.`:"Pas encore publiées.")+
 L("Contrôle web",!!verifDate&&verifDate>=hier(),verifDate?`Fait le ${esc(jolie(verifDate))}.`:"Pas encore fait.")}
/* ---- Favoris (gardés dans ce navigateur) ---- */
let FAV=new Set(),VUE=[],MPX=[],DL=null,MENS=null,CP={p:"s",v:"sect"};
try{FAV=new Set((JSON.parse(localStorage.getItem("rv-fav")||"[]")||[]).filter(x=>typeof x==="string").slice(0,300))}catch(e){}
const etoile=t=>`<button type="button" class="lk" data-fav="${esc(t)}" aria-pressed="${FAV.has(t)}">${FAV.has(t)?"★ Retirer des favoris":"☆ Ajouter aux favoris"}</button>`;
document.addEventListener("click",e=>{const b=e.target.closest("[data-fav]");if(!b)return;e.preventDefault();const t=b.dataset.fav;
 FAV.has(t)?FAV.delete(t):FAV.add(t);try{localStorage.setItem("rv-fav",JSON.stringify([...FAV]))}catch(x){}
 document.querySelectorAll("[data-fav]").forEach(x=>{if(x.dataset.fav===t)x.outerHTML=etoile(t)});
 document.querySelectorAll("[data-fs]").forEach(x=>{if(x.dataset.fs===t)x.hidden=!FAV.has(t)});
 if(groupe==="__fav")render()});
/* ---- Carte des marchés : moyenne des actions suivies par secteur ou par pays (aucune donnée en plus) ---- */
const PAYS={PA:"France",DE:"Allemagne",F:"Allemagne",AS:"Pays-Bas",BR:"Belgique",MI:"Italie",MC:"Espagne",LS:"Portugal",HE:"Finlande",ST:"Suède",CO:"Danemark",OL:"Norvège",IR:"Irlande",VI:"Autriche",L:"Royaume-Uni",SW:"Suisse",T:"Japon",HK:"Hong Kong",SS:"Chine",SZ:"Chine",NS:"Inde",BO:"Inde",TW:"Taïwan",KS:"Corée du Sud",KQ:"Corée du Sud",SI:"Singapour",JK:"Indonésie",AX:"Australie",TO:"Canada",SA:"Brésil",MX:"Mexique",SR:"Arabie saoudite",JO:"Afrique du Sud"};
const paysDe=r=>{const m=r.Ticker.match(/\.([A-Z]+)$/),z=ACT[r.Ticker].z;return m?PAYS[m[1]]||ZONES[z]:z==="U"?"États-Unis":ZONES[z]+" (cotées aux USA)"};
/* jour et mois : calculés sur l'historique journalier (22 séances), le reste vient d'appli.json */
function varHist(t,p){const j=HIST&&HIST[t]?serie(HIST[t],"j"):[],n=j.length;if(n<(p==="j"?2:15))return NaN;return(j[n-1][1]/j[p==="j"?n-2:0][1]-1)*100}
function carte(){const e=$("#carte");if(!e)return;document.querySelectorAll("#cpe [data-cp]").forEach(b=>b.classList.toggle("on",b.dataset.cp===CP.p));document.querySelectorAll("#cpe [data-cv]").forEach(b=>b.classList.toggle("on",b.dataset.cv===CP.v));const hi=CP.p==="j"||CP.p==="m",k={s:K.p1s,"12":K.p12}[CP.p],ech={j:2,s:5,m:10,"12":35}[CP.p],g={};
 if(hi&&histEtat!=="ok"){e.innerHTML=histEtat==="ko"?"<small>Historique indisponible pour le moment.</small>":"<small>Chargement de l’historique…</small>";if(!histEtat)chargerHist();return}
 data.forEach(r=>{const a=ACT[r.Ticker],v=hi?varHist(r.Ticker,CP.p):+r[k];if(!a||(!hi&&r[k]==null)||isNaN(v))return;const c=CP.v==="sect"?(SECT[a.s]||"Autre"):paysDe(r);(g[c]=g[c]||[]).push(v)});
 const L=Object.entries(g).filter(([,v])=>v.length>=2).map(([c,v])=>[c,v.reduce((a,b)=>a+b,0)/v.length,v.length]).sort((a,b)=>b[1]-a[1]);
 e.innerHTML=L.length?L.map(([c,m,n])=>`<div style="background:color-mix(in srgb,var(${m>=0?"--ok":"--ko"}) ${Math.round(Math.min(1,Math.abs(m)/ech)*45)}%,var(--card))"><span>${esc(c)}</span><b>${sg(m)} %</b><small>${n} actions</small></div>`).join(""):"<small>Pas encore de données.</small>";
}
$("#cpe").onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.cp)CP.p=b.dataset.cp;if(b.dataset.cv)CP.v=b.dataset.cv;carte()};
/* ---- « Aller à… » : un actif ou un onglet, touche / pour y aller au clavier ---- */
const NOM_ONG={accueil:"Accueil",classement:"Classement","mes-portefeuilles":"Mes avoirs",portefeuille:"Créer mon portefeuille",simulateur:"Simulateur",aide:"Aide"};
function remplirGo(){$("#gol").innerHTML=Object.values(NOM_ONG).map(n=>`<option value="Onglet : ${n}"></option>`).join("")+data.map(r=>`<option value="${esc(r.Ticker)}">${esc(r.Actif)}</option>`).join("")}
$("#go").addEventListener("change",e=>{const v=e.target.value.trim(),u=v.toUpperCase().replace(/^ONGLET : /,"");if(!v)return;
 const o=Object.entries(NOM_ONG).find(([,n])=>n.toUpperCase()===u),r=o?null:data.find(x=>x.Ticker.toUpperCase()===u||x.Actif.toUpperCase()===u)||data.find(x=>(x.Actif+" "+x.Ticker).toUpperCase().includes(u));
 if(o)location.hash=o[0];else if(r)location.hash=slug(r.Ticker);else return;e.target.value="";e.target.blur()});
document.addEventListener("keydown",e=>{if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)){e.preventDefault();if($("#go").offsetParent)$("#go").focus();else{location.hash="accueil";setTimeout(()=>$("#go").focus(),60)}}});
/* ---- Export CSV (capacité « downloads » : le visiteur confirme chaque fichier) ---- */
const csvC=v=>{const t=typeof v==="number"?String(v).replace(".",","):String(v??"");return/[;"\n\r]/.test(t)?`"${t.replace(/"/g,'""')}"`:t};
const csv=(t,L)=>"﻿"+[t,...L].map(l=>l.map(csvC).join(";")).join("\r\n");/* ; et virgule décimale : Excel en français */
async function telecharger(nom,txt,m){const e=$(m);if(!DL){e.textContent="Téléchargement indisponible ici.";return}
 try{await DL.save({filename:nom,data:txt});e.textContent=""}catch(x){const c=x&&x.code;e.textContent=c==="declined"?"":c==="host_unavailable"?"Ouvre l’appli dans un navigateur pour télécharger.":c==="rate_limited"?"Une demande est déjà ouverte, réessaie dans un instant.":"Le téléchargement n’a pas marché."}}
(async()=>{try{const c=window.claude;DL=c&&c.use?await c.use("downloads"):null;document.querySelectorAll(".dlz").forEach(p=>p.hidden=!DL)}catch(e){}})();
(async()=>{try{const c=window.claude,s=c&&c.use?await c.use("sample"):null,L=s&&await s.limits();if(s&&L&&L.images){SAMPLE=s;$("#mpib").hidden=false}}catch(e){}})();
$("#dlc").onclick=()=>telecharger(`radar-invest-classement-${aujourdhui()}.csv`,csv(["Rang","Actif","Code","Catégorie","Score","Risque","Estimation %/an","Volatilité %","Pire baisse 10 ans %","Perf 12 mois %","Perf 1 semaine %","Dernier cours","Devise"],
 VUE.map((x,i)=>[i+1,x.r.Actif,x.r.Ticker,x.r.Groupe,Math.round(x.s),x.r[K.niv],x.r[K.est],x.r[K.vol],x.r[K.dd],x.r[K.p12],x.r[K.p1s],x.r[K.dc],x.r.Devise])),"#dlcm");
$("#dlm").onclick=()=>telecharger(`radar-invest-${MP.pfs[MP.i].nom.replace(/[^\p{L}\p{N} _-]+/gu,"").trim()||"portefeuille"}-${aujourdhui()}.csv`,
 csv(["Code","Nom","Saisie","Quantité","Prix actuel €","Valeur €","Prix d’achat €","Plus-value €","Cible %"],MPX),"#dlmm");
/* ---- Données mensuelles (mensuel.json) : chiffres clés, dividendes, résultats, avis des analystes ---- */
async function chargerMens(){try{const x=await fetch("mensuel.json",{cache:"no-store"});if(!x.ok)return;const j=await x.json();
 if(j&&j.rows&&Array.isArray(j.cols)&&typeof j.maj==="string"){MENS=j;etat();if(det)afficherDetail(det);else if(onglet==="mes-portefeuilles")calcMP()}}catch(e){}}
const mens=t=>{const v=MENS&&MENS.rows[t];return Array.isArray(v)?Object.fromEntries(MENS.cols.map((c,i)=>[c,v[i]])):null};
const RECO={strong_buy:"Achat fort",buy:"Achat",hold:"Conserver",underperform:"Alléger",sell:"Vente"};
const dOk=d=>typeof d==="string"&&/^\d{4}-\d\d-\d\d$/.test(d);
function ficheEntreprise(r){const m=mens(r.Ticker);if(!m)return"";const D=(l,v,x)=>`<div class="dt"><span>${l}</span><b>${v}</b><small>${x}</small></div>`,px=+r[K.dc],auj=aujourdhui();let a="";
 let h=`<p><small>Chiffres mis à jour une fois par mois (le ${esc(jolie(MENS.maj))}), source Yahoo Finance.</small></p>`;
 if(m.per!=null)h+=D(G("per","PER (cours / bénéfices)"),num(m.per,1),"Nombre d’années de bénéfices actuels que représente le cours. Plus il est haut, plus le marché attend de croissance.");
 if(m.rdt!=null)h+=D(G("dividende","Rendement du dividende"),num(m.rdt,1)+" %/an",(dOk(m.exdiv)&&m.exdiv>=auj?`Prochain détachement connu : ${esc(jolie(m.exdiv))}. `:"")+(dOk(m.paie)&&m.paie>=auj?`Paiement : ${esc(jolie(m.paie))}.`:"")||"Dividende annuel divisé par le cours.");
 if(m.crois!=null)h+=D("Croissance du chiffre d’affaires",sg(m.crois)+" % sur un an","Évolution des ventes par rapport à la même période l’an dernier.");
 if(m.marge!=null)h+=D("Marge nette",num(m.marge,1)+" %","Part du chiffre d’affaires qui reste en bénéfice.");
 if(dOk(m.res)&&m.res>=auj)h+=D("Prochains résultats",esc(jolie(m.res)),"Date annoncée de publication des comptes : le cours bouge souvent ce jour-là.");
 if(m.nb){const pot=m.obj&&px?(m.obj/px-1)*100:null;
  a=D("Consensus",esc(RECO[m.reco]||"–"),`${m.nb} analyste${m.nb>1?"s":""}${m.recm!=null?`, note moyenne ${num(m.recm,1)} sur une échelle de 1 (achat fort) à 5 (vente)`:""}.`)+
  (m.obj?D(G("objectif","Objectif de cours moyen"),`${esc(prix(m.obj))} ${esc(r.Devise)}`,`${m.objb&&m.objh?`Fourchette de ${esc(prix(m.objb))} à ${esc(prix(m.objh))}. `:""}${pot!=null?`Soit ${sg(pot)} % par rapport au dernier cours.`:""}`):"")+
  `<p><small>Avis de banques et de courtiers, relayés par Yahoo Finance. Ce n’est pas l’avis de Radar Invest, et les analystes se trompent souvent : un objectif de cours n’est pas une promesse.</small></p>`}
 return pli("ent","L’entreprise",[m.per!=null&&`PER ${num(m.per,1)}`,m.rdt!=null&&`dividende ${num(m.rdt,1)} %/an`].filter(Boolean).join(" · ")||"chiffres du mois",h)+(a?pli("ana","L’avis des analystes",`${RECO[m.reco]||"consensus inconnu"} · ${m.nb} analyste${m.nb>1?"s":""}`,a):"")}
function calendrier(tick){const auj=aujourdhui(),lim=new Date(Date.now()+100*864e5).toISOString().slice(0,10),L=[];
 [...new Set([...tick,...FAV])].forEach(t=>{const m=mens(t),r=parT(t);if(!m||!r)return;[[m.exdiv,"détachement du dividende"],[m.paie,"paiement du dividende"],[m.res,"publication des résultats"]].forEach(([d,l])=>{if(dOk(d)&&d>=auj&&d<=lim)L.push([d,l,r.Actif])})});
 L.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 return`<p><small>Tes lignes et tes ${G("dividende","favoris")}.</small></p>`+(L.length?`<ul class="pa">${L.map(([d,l,n])=>`<li><b>${esc(jolie(d))}</b> · ${esc(n)} : ${esc(l)}</li>`).join("")}</ul>`
  :`<p><small>${MENS?"Aucune date connue dans les 3 prochains mois pour ces actions.":"Calendrier pas encore publié (mise à jour mensuelle)."}</small></p>`)+
 (MENS?`<p><small>Dates connues le ${esc(jolie(MENS.maj))} (mise à jour mensuelle). Elles peuvent changer, et Yahoo ne donne souvent que la prochaine date.</small></p>`:"")}
/* ---- Mes portefeuilles : plusieurs portefeuilles réels (code + quantité), gardés dans le navigateur (rv-mp) ---- */
let MP={i:0,maj:"",pfs:[{nom:"Mon portefeuille",env:"cto",m:100,n:10,l:[{c:"CW8.PA",q:5},{c:"",q:""}]}]},mpSup=false;
/* nettoie un état « Mes avoirs » venu du navigateur ou de la base (structure attendue, textes courts) */
const VAL=x=>x!=null&&x!==""?String(x).slice(0,20):undefined;
function normMP(o){if(!o||!Array.isArray(o.pfs)||!o.pfs.length)return null;
 const pfs=o.pfs.slice(0,30).map(p=>({nom:String(p.nom||"Portefeuille").slice(0,40),env:["pea","pea5","cto"].includes(p.env)?p.env:"cto",m:+p.m||0,n:+p.n||10,
  l:Array.isArray(p.l)?p.l.slice(0,60).map(x=>JSON.parse(JSON.stringify({c:String(x.c||"").slice(0,20),q:VAL(x.q)??"",p:VAL(x.p),a:VAL(x.a),t:VAL(x.t),u:x.u==="e"?"e":undefined}))):[]}));
 return{i:Math.min(Math.max(0,+o.i||0),pfs.length-1),maj:typeof o.maj==="string"?o.maj:"",pfs}}
try{const o=normMP(JSON.parse(localStorage.getItem("rv-mp")||"null"));if(o)MP=o}catch(e){}
/* edit = vraie modification : date de mise à jour + envoi au compte (la plus récente gagne entre appareils) */
let MPREF=null,mpT=0,mpEcrit=false,mpSync="";
const mpSauver=(edit=true)=>{if(edit)MP.maj=new Date().toISOString();try{localStorage.setItem("rv-mp",JSON.stringify(MP))}catch(e){}if(edit)mpPousser()};
/* copie privée dans la base (data/users/<id> : lisible par cette personne seulement), une écriture à la fois */
function mpPousser(){if(!MPREF)return;clearTimeout(mpT);mpT=setTimeout(async()=>{if(mpEcrit)return mpPousser();mpEcrit=true;
 try{await MPREF.set({maj:MP.maj,mp:JSON.parse(JSON.stringify({i:MP.i,pfs:MP.pfs}))});mpSync="ok"}catch(e){mpSync="ko"}mpEcrit=false;mpInfo()},1200)}
function mpInfo(){const e=$("#mpsync");if(e)e.textContent=mpSync==="ok"?"Tes portefeuilles sont gardés dans ton compte claude.ai : tu les retrouves sur tes autres appareils. Ils sont privés, même le propriétaire de l’appli ne peut pas les lire.":mpSync==="ko"?"La sauvegarde dans ton compte n’a pas marché : tes portefeuilles restent dans ce navigateur.":"Tes portefeuilles restent dans ce navigateur (connecte-toi à claude.ai pour les retrouver sur tes autres appareils)."}
async function mpBase(c){try{const u=await c.use("user"),id=u&&await u.id();if(!id||!DB)return;
 MPREF=DB.collection("data/users/"+id).doc("portefeuilles");
 MPREF.onSnapshot(x=>{const d=x.exists?x.data():null,r=d&&d.mp?normMP({...d.mp,maj:d.maj}):null;
  if(r&&r.maj>(MP.maj||"")){MP=r;mpSauver(false);mpSync="ok";if(onglet==="mes-portefeuilles"&&!det)rendreMP()}
  else if(MP.maj&&(!r||r.maj<MP.maj))mpPousser();else if(r)mpSync="ok";mpInfo()},()=>{mpSync="ko";mpInfo()})}catch(e){}}
/* cours.json : dernier cours relevé 2 fois par jour en semaine (10h20 et 16h30, heure de Paris) (retard Yahoo ~15 min), publié par une tâche planifiée */
let COURS=null;
async function chargerCours(){try{const x=await fetch("cours.json",{cache:"no-store"});if(!x.ok)return;const j=await x.json();if(j&&j.cours&&typeof j.maj==="string"){COURS=j;etat();if(onglet==="mes-portefeuilles"&&!det)calcMP()}}catch(e){}}
const coursDuJour=r=>{const c=COURS&&COURS.cours[r.Ticker];return c&&+c[0]>0&&(!genere||c[1]>=genere)?+c[0]:null};
const prixEur=r=>{const t=+r["Taux USD"],e=data.find(x=>x.Devise==="EUR"&&+x["Taux USD"]),px=coursDuJour(r)??r[K.dc];return t&&e&&px!=null?+px*t/+e["Taux USD"]:null};
/* code → actif suivi : code de l'appli, ou ISIN d'un ETF de la liste (suivi via l'indice qu'il réplique, prix à saisir) */
function trouverCode(code){const c=String(code||"").trim().toUpperCase();if(!c)return null;
 const r=data.find(x=>x.Ticker.toUpperCase()===c);if(r)return{r,x:null,prix:prixEur(r)};
 for(const [d,v] of Object.entries(ETF_DOM)){const x=v.e.find(y=>y[1]===c);if(x){const t=Object.keys(DOM_DE).find(k=>DOM_DE[k]===d&&parT(k));if(t)return{r:parT(t),x,prix:null}}}
 return null}
/* Import depuis une capture d'écran : Claude lit l'image (capacité sample), la personne coche les lignes à garder */
let SAMPLE=null,IMP=null;
const lireNb=v=>{const n=typeof v==="number"?v:parseFloat(String(v??"").replace(/\s/g,"").replace(",","."));return isFinite(n)&&n>0?n:null};
function catalogue(){return data.map(r=>r.Ticker+" | "+r.Actif).join("\n")+"\n"+Object.values(ETF_DOM).flatMap(v=>v.e.map(y=>y[1]+" | "+y[0])).join("\n")}
async function lireCapture(f){const e=$("#mpimp");
 if(!/^image\//.test(f.type)){e.innerHTML="<p class=\"box\"><small>Choisis une image (capture d’écran).</small></p>";return}
 e.innerHTML="<p class=\"box\"><small>Lecture de la capture par Claude… (10 à 30 secondes)</small></p>";
 try{const v=await SAMPLE.json(`Tu lis une capture d'écran d'un portefeuille boursier (application d'une banque ou d'un courtier). Extrais chaque ligne détenue (action, ETF, fonds). Pour chacune, trouve le code correspondant dans le CATALOGUE ci-dessous (colonne de gauche : code de l'appli ou ISIN d'un ETF). Si un ISIN visible figure au catalogue, prends-le. Si rien ne correspond vraiment, mets code à null : ne devine pas. N'invente aucun chiffre : null si illisible.
Réponds uniquement avec ce JSON : {"lignes":[{"nom":"nom tel qu'affiché","code":"CODE ou null","quantite":nombre de parts ou null,"valeur":valeur actuelle de la ligne en euros ou null,"pru":prix de revient unitaire en euros ou null}]}
CATALOGUE :
${catalogue()}`,{images:[f],modelTier:"default"});
  const L=(v&&Array.isArray(v.lignes)?v.lignes:[]).slice(0,60).map(x=>{const c=String(x&&x.code||"").trim().toUpperCase(),ok=!!trouverCode(c);
   return{nom:String(x&&x.nom||"").slice(0,60),c:ok?c:"",q:lireNb(x&&x.quantite),v:lireNb(x&&x.valeur),a:lireNb(x&&x.pru)}});
  if(!L.length){e.innerHTML="<p class=\"box\"><small>Aucune ligne trouvée sur cette capture. Essaie une capture plus nette de la liste de tes positions.</small></p>";return}
  IMP=L.map(l=>({...l,on:!!l.c&&!!(l.q||l.v)}));afficherImport()}
 catch(err){const c=err&&err.code;if(c==="not_granted"){$("#mpib").hidden=true;e.innerHTML=""}else e.innerHTML=`<p class="box"><small>${c==="rate_limited"?"Trop de demandes pour le moment : réessaie dans quelques minutes.":"La lecture n’a pas marché. Réessaie, ou saisis tes lignes à la main."}</small></p>`}}
/* rattacher une ligne lue à un actif de l'appli, par son nom (pas besoin de connaître le code) */
const sansAcc=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function chercherActifs(q){const m=sansAcc(q).split(/[^a-z0-9]+/).filter(w=>w.length>1);if(!m.length)return[];
 const L=data.map(r=>[r.Ticker,r.Actif]).concat(Object.values(ETF_DOM).flatMap(v=>v.e.map(y=>[y[1],y[0]])));
 return L.map(([c,n])=>{const h=sansAcc(n+" "+c);return{c,n,s:m.filter(w=>h.includes(w)).length}}).filter(x=>x.s&&trouverCode(x.c)).sort((a,b)=>b.s-a.s||a.n.length-b.n.length).slice(0,8)}
const nomCode=c=>{const f=trouverCode(c);return f?`${f.x?f.x[0]:f.r.Actif} · ${c}`:""};
const listeRat=q=>{const R=chercherActifs(q);return R.length?R.map(x=>`<button type="button" data-pick="${esc(x.c)}">${esc(x.n)} <small>${esc(x.c)}</small></button>`).join(""):"<small>Aucun actif trouvé : essaie un autre mot (nom de l’entreprise ou de l’indice).</small>"};
function afficherImport(){const e=$("#mpimp");if(!IMP){e.innerHTML="";return}const pf=MP.pfs[MP.i];
 e.innerHTML=`<div class="box"><h3>Lignes lues sur ta capture</h3><p><small>Coche celles à garder. Chaque ligne doit être rattachée à un actif de l’appli : touche « Rattacher » et choisis-le par son nom. Une ligne sans quantité est ajoutée en montant (€). Vérifie les chiffres : la lecture peut se tromper.</small></p>
 ${IMP.map((l,i)=>`<div class="imp"><input type="checkbox" data-ii="${i}" data-ik="on"${l.on?" checked":""} aria-label="Garder ${esc(l.nom)}"><b>${esc(l.nom||"(sans nom)")}</b><input class="iq" data-ii="${i}" data-ik="q" type="number" min="0" step="any" inputmode="decimal" value="${l.q??""}" placeholder="${l.v?esc(num(l.v,0))+" €":"quantité"}" aria-label="Quantité de ${esc(l.nom)}">
 <div class="rt2"><span>${l.c?"→ "+esc(nomCode(l.c)):"Pas encore rattachée : ligne non suivie par l’appli."}</span><button type="button" class="lk" data-rat="${i}" aria-expanded="${IMP.sel===i}">${l.c?"Changer":"Rattacher"}</button></div>
 ${IMP.sel===i?`<div class="rat"><input data-ii="${i}" data-ik="s" type="search" value="${esc(l.nom)}" placeholder="Nom de l’action ou de l’ETF" aria-label="Chercher l’actif pour ${esc(l.nom)}" autocomplete="off"><div id="ratl">${listeRat(l.nom)}</div></div>`:""}</div>`).join("")}
 <div class="bar"><button id="impnew" class="pri">Créer un nouveau portefeuille</button><button id="impadd">Ajouter à « ${esc(pf.nom||"Sans nom")} »</button><button id="impno">Annuler</button></div></div>`;
 if(IMP.sel!=null){const s=e.querySelector('[data-ik="s"]');if(s)s.focus()}}
function importer(nouveau){const L=IMP.filter(l=>l.on&&trouverCode(l.c)&&(l.q||l.v)).map(l=>JSON.parse(JSON.stringify({c:l.c,q:String(l.q||Math.round(l.v*100)/100),u:l.q?undefined:"e",a:l.a&&l.q?l.a:undefined})));
 if(!L.length){$("#impnew").insertAdjacentHTML("beforebegin","<small>Coche au moins une ligne rattachée à un actif de l’appli.</small> ");return}
 if(nouveau){MP.pfs.push({nom:"Portefeuille "+(MP.pfs.length+1),env:"cto",m:100,n:10,l:L});MP.i=MP.pfs.length-1;OUV.add("mpr")}
 else{const pf=MP.pfs[MP.i];pf.l=pf.l.filter(l=>l.c||l.q).concat(L)}
 IMP=null;mpSauver();afficherImport();rendreMP()}
const ENV_C={cto:"Compte-titres",pea:"PEA de moins de 5 ans",pea5:"PEA de 5 ans ou plus"},mprRes=pf=>`${ENV_C[pf.env]||ENV_C.cto} · ${eur(Math.max(0,+pf.m||0))} par mois · ${Math.max(1,Math.round(+pf.n||10))} ans`;
function rendreMP(){const pf=MP.pfs[MP.i];
 $("#mpcodes").innerHTML=data.map(r=>`<option value="${esc(r.Ticker)}">${esc(r.Actif)}</option>`).join("")+Object.values(ETF_DOM).flatMap(d=>d.e.map(x=>`<option value="${esc(x[1])}">${esc(x[0])}</option>`)).join("");
 $("#mpl").innerHTML=MP.pfs.map((p,i)=>`<button data-mp="${i}"${i===MP.i?' class="on" aria-pressed="true"':' aria-pressed="false"'}>${esc(p.nom||"Sans nom")}</button>`).join("")+`<button data-mpn>＋ Nouveau</button>`;
 $("#mpe").innerHTML=`<h3>Lignes</h3>
 ${pf.l.map((l,i)=>`<div class="mpln"><input id="mc${i}" data-i="${i}" data-k="c" list="mpcodes" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Code de la ligne ${i+1}" placeholder="Code, ex. CW8.PA" value="${esc(l.c)}"><button data-mx="${i}" aria-label="Retirer la ligne ${i+1}" title="Retirer">✕</button>
 <div class="mp2"><label>Saisie<select data-i="${i}" data-k="u"><option value="q">unités</option><option value="e"${l.u==="e"?" selected":""}>montant €</option></select></label><label>${l.u==="e"?"Montant (€)":"Quantité"}<input id="mq${i}" data-i="${i}" data-k="q" type="number" min="0" step="any" inputmode="decimal" value="${esc(l.q)}"></label><label>Prix actuel (€)<input id="mp${i}" data-i="${i}" data-k="p" type="number" min="0" step="any" inputmode="decimal"></label></div>
 <details class="mpx"${l.a||l.t?" open":""}><summary>Prix d’achat et cible (facultatif)</summary><div class="mp2 m2"><label>Prix d’achat (€ par unité)<input id="ma${i}" data-i="${i}" data-k="a" type="number" min="0" step="any" inputmode="decimal" placeholder="facultatif" value="${esc(l.a)}"></label><label>Cible (% du portefeuille)<input id="mt${i}" data-i="${i}" data-k="t" type="number" min="0" max="100" step="any" inputmode="decimal" placeholder="facultatif" value="${esc(l.t)}"></label></div></details><small id="mi${i}" class="mpi"></small></div>`).join("")}
 <div class="bar"><button id="mpadd">＋ Ajouter une ligne</button></div>
 ${pli("mpr","Réglages",`<span id="mprs">${esc(mprRes(pf))}</span>`,`<label for="mpnom">Nom du portefeuille</label><input id="mpnom" maxlength="40" value="${esc(pf.nom)}">
 <label for="mpenv" style="margin-top:10px">Enveloppe</label><select id="mpenv">${[["cto","Compte-titres (CTO)"],["pea","PEA ouvert depuis moins de 5 ans"],["pea5","PEA ouvert depuis 5 ans ou plus"]].map(([v,t])=>`<option value="${v}"${pf.env===v?" selected":""}>${t}</option>`).join("")}</select><small>${G("enveloppe","PEA ou compte-titres : quelle différence ?")}</small>
 <div class="g2" style="margin-top:10px"><div><label for="mpm">Versement par mois (€)</label><input id="mpm" type="number" min="0" inputmode="decimal" value="${esc(pf.m)}"></div><div><label for="mpn">Durée (années)</label><input id="mpn" type="number" min="1" max="50" inputmode="numeric" value="${esc(pf.n)}"></div></div>
 <div class="bar"><button id="mpdel" class="${mpSup?"pri":""}"${MP.pfs.length<2?" disabled":""}>${mpSup?"Confirmer la suppression":"Supprimer ce portefeuille"}</button></div>`)}`;
 mpInfo();calcMP()}
/* places de cotation de l'UE et de l'EEE (règle simple pour signaler une action hors PEA) */
const EEE=/\.(PA|DE|F|AS|MI|MC|BR|LS|HE|IR|VI|ST|CO|OL|WA|AT|PR)$/;
/* filtre du classement : action cotée UE/EEE, ou ETF dont le domaine a une version PEA connue */
const peaOk=t=>ACT[t]?EEE.test(t):!!(DOM_DE[t]&&etfTries(DOM_DE[t],true)[0]?.[4]===1);
const ENV_TXT={cto:"Compte-titres : la plus-value est taxée à 31,4 % quand tu vends (flat tax 2026 : 12,8 % d’impôt + 18,6 % de prélèvements sociaux). Tu peux choisir le barème de l’impôt à la place. Une moins-value peut réduire l’impôt sur tes autres plus-values pendant 10 ans.",
 pea:"PEA de moins de 5 ans : un retrait ferme en général le plan, et le gain est taxé à 31,4 % (12,8 % d’impôt + 18,6 % de prélèvements sociaux, taux 2026).",
 pea5:"PEA de 5 ans ou plus : pas d’impôt sur le revenu, seulement 18,6 % de prélèvements sociaux sur le gain (taux 2026 ; des gains plus anciens peuvent garder un taux plus bas). Un retrait ne ferme plus le plan."};
const kk=(t,b,x)=>`<div class="k"><small>${t}</small><b>${b}</b><small>${x}</small></div>`;
function calcMP(){const pf=MP.pfs[MP.i];let tot=0,inv=0,vA=0;const lig=[],inc=[],rows=[],pea=new Set();MPX=[];
 pf.l.forEach((l,i)=>{const f=trouverCode(l.c),q0=Math.max(0,+l.q||0),inf=$("#mi"+i),pin=$("#mp"+i);
  if(pin){pin.readOnly=!!(f&&f.prix!=null);pin.parentElement.hidden=pin.readOnly;pin.placeholder=f&&f.prix==null?"à saisir":"";if(f&&f.prix!=null)pin.value=Math.round(f.prix*100)/100;else if(document.activeElement!==pin)pin.value=l.p??""}
  if(!l.c.trim()){if(inf)inf.textContent="";return}
  if(!f){inc.push(l.c);if(inf)inf.innerHTML=`<span class="dn">Code inconnu</span> : choisis dans la liste (codes de l’appli ou ISIN des ETF proposés).`;return}
  const px=f.prix!=null?f.prix:Math.max(0,+l.p||0),eu=l.u==="e",q=eu?(px?q0/px:0):q0,v=eu?q0:q*px,a=Math.max(0,+l.a||0),nom=f.x?f.x[0]:f.r.Actif;let pv="";
  if(a&&px&&q){const g=q*(px-a);inv+=q*a;vA+=v;pv=` · <span class="${g>=0?"up":"dn"}">${g>=0?"+":"−"}${eur(Math.abs(g))} (${sg((px/a-1)*100)} %)</span>`}
  if(inf)inf.innerHTML=`${esc(nom)}${f.x?` · suit ${esc(f.r.Actif)} · ISIN ${esc(f.x[1])} · PEA : ${peaTxt(f.x[4])}`:""} · <b>${px||eu?eur(v):"prix à saisir"}</b>${eu&&px?` ≈ ${num(q,q<10?2:0)} unité${q>=2?"s":""}`:""}${pv}`;
  if(pf.env!=="cto"){const t=f.r.Ticker;
   if(f.x&&f.x[4]===0)pea.add(`${nom} n’est pas éligible au PEA.`);
   else if(!f.x&&ACT[t]&&!EEE.test(t))pea.add(`${nom} est cotée hors de l’Union européenne : en principe, pas éligible au PEA.`);
   else if(!f.x&&!ACT[t]&&/^[A-Z]+$/.test(t))pea.add(`${nom} est un ETF coté aux États-Unis : ni éligible au PEA, ni en général achetable par un particulier en France.`)}
  MPX.push([l.c,nom,eu?"montant €":"unités",+q.toFixed(4),px||"",Math.round(v*100)/100,a||"",a&&px&&q?Math.round(q*(px-a)*100)/100:"",l.t??""]);
  if(px>0)rows.push({f,v,t:Math.max(0,+l.t||0)});
  if(v>0){tot+=v;lig.push({f,v})}});
 if(!lig.length){$("#mpv").innerHTML="";$("#mpo").innerHTML=`<div class="box"><small>Ajoute au moins une ligne avec un code reconnu, une quantité${inc.length?"":" et un prix"}.</small></div>`;return}
 const agg=new Map();lig.forEach(({f,v})=>{const k=f.r.Ticker+"|"+(f.x?f.x[1]:"");const a=agg.get(k)||{f,v:0};a.v+=v;agg.set(k,a)});
 const L=[...agg.values()].map(({f,v})=>ligneRisque(f.r,v/tot,f.x));
 const m=Math.max(0,+pf.m||0),n=Math.max(1,Math.min(50,Math.round(+pf.n||10)));
 const g=vA-inv,imp=g>0?g*(pf.env==="pea5"?.186:.314):0;
 const pvB=inv?`<div class="box"><h3>${G("plus-value","Plus-value")} et impôt</h3><div class="g3">${kk("Investi",eur(inv),"prix d’achat × quantité")}${kk("Plus-value latente",`<span class="${g>=0?"up":"dn"}">${g>=0?"+":"−"}${eur(Math.abs(g))}</span>`,`${sg(g/inv*100)} %`)}${kk("Impôt si tu vendais tout",eur(imp),`net : <span class="nw">${eur(vA-imp)}</span>`)}</div>
  <p><small>${ENV_TXT[pf.env]}${vA<tot-.005?` Calcul sur les lignes qui ont un prix d’achat (${eur(vA)} sur ${eur(tot)}).`:""} Estimation simplifiée, hors frais de courtage.</small></p></div>`
  :`<p><small>Ajoute le ${G("pru","prix d’achat")} de chaque ligne pour voir ta plus-value et l’impôt estimé en cas de vente.</small></p>`;
 $("#mpv").innerHTML=`<div class="k big" style="margin:10px 0"><small>Valeur actuelle de « ${esc(pf.nom)} »</small><b>${eur(tot)}</b><small>${agg.size} ligne${agg.size>1?"s":""} · ${lig.some(({f})=>coursDuJour(f.r)!=null)?`cours relevés à ${esc(new Date(COURS.maj.replace(/Z$/,":00Z")).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}))} (retard d’environ 15 min)`:genere?`cours de clôture du dernier jour de Bourse`:"cours de démonstration"}</small></div>`;
 const cal=calendrier(lig.map(({f})=>f.r.Ticker)),nc=(cal.match(/<li>/g)||[]).length;
 $("#mpo").innerHTML=pvB+
  (pea.size?`<div class="box"><h3>Éligibilité au ${G("pea","PEA")}</h3><ul class="pa">${[...pea].map(p=>`<li>${esc(p)}</li>`).join("")}</ul></div>`:"")+
  pli("reeq","Rééquilibrer avec tes versements",rows.some(r=>r.t>0)?"où placer le prochain versement":"indique une cible en % sur tes lignes",reequilibrer(rows,tot,m))+
  pli("cal","Calendrier des dividendes et résultats",nc?`${nc} date${nc>1?"s":""} dans les 100 prochains jours`:"aucune date proche",cal)+
  `<h3 class="sh">Perspectives dans ${n} an${n>1?"s":""}</h3>`+analysePf(L,tot,m,n,`<small>Départ <b>${eur(tot)}</b> + versements <b>${eur(m*12*n)}</b> (${eur(m)} par mois, répartis comme aujourd’hui)${inc.length?` · ${inc.length} code${inc.length>1?"s":""} inconnu${inc.length>1?"s":""} ignoré${inc.length>1?"s":""}`:""}</small>`,"mp")}
/* Répartit un versement M : d'abord vers les lignes sous leur cible, le reste selon la cible (sans rien vendre) */
function reequilibrer(rows,tot,m){const T=rows.reduce((a,r)=>a+r.t,0),titre="";
 if(!T)return titre+`<p><small>Indique une cible en % sur tes lignes (par exemple 70 % ETF monde, 20 % émergents, 10 % obligations) : l’appli te dit où placer chaque versement pour t’en rapprocher, sans rien vendre.</small></p>`;
 const repart=(v,M)=>{const t2=v.reduce((a,b)=>a+b,0)+M,need=rows.map((r,k)=>Math.max(0,r.t/T*t2-v[k])),S=need.reduce((a,b)=>a+b,0);return rows.map((r,k)=>S>M?need[k]*M/S:need[k]+(M-S)*r.t/T)};
 const al=m>0?repart(rows.map(r=>r.v),m):null;let mois=null;
 if(m>0){let v=rows.map(r=>r.v);for(let k=0;k<=240;k++){const S=v.reduce((a,b)=>a+b,0);if(S&&Math.max(...rows.map((r,j)=>Math.abs(v[j]/S-r.t/T)))<.02){mois=k;break}const a=repart(v,m);v=v.map((x,j)=>x+a[j])}}
 return titre+(Math.abs(T-100)>.5?`<p><small>Tes cibles font ${num(T,0)} % au total : elles sont ramenées à 100 %.</small></p>`:"")+
 `<div class="rt rq"><small>Ligne</small><small>Actuel</small><small>Cible</small><small>Ce mois</small></div>${rows.map((r,k)=>`<div class="rt rq"><span>${esc(r.f.x?r.f.x[0]:r.f.r.Actif)}</span><span>${num(r.v/tot*100,0)} %</span><span>${num(r.t/T*100,0)} %</span><span>${al?eur(al[k]):"–"}</span></div>`).join("")}
 <p><small>${m>0?`Répartition de ton prochain versement de ${eur(m)} pour te rapprocher de ta cible sans rien vendre. ${mois===0?"Tu es déjà à moins de 2 points de ta cible sur chaque ligne.":mois!=null?`Si les cours ne bougeaient pas, l’écart passerait sous 2 points par ligne en environ ${mois} mois.`:"Avec les seuls versements, il faudrait plus de 20 ans : vendre une partie de la ligne trop grosse irait plus vite (attention à l’impôt hors PEA)."}`:"Indique un versement par mois pour voir comment le répartir."}</small></p>`}
$("#mpl").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;mpSup=false;
 if(b.dataset.mpn!=null){OUV.add("mpr");MP.pfs.push({nom:"Portefeuille "+(MP.pfs.length+1),env:"cto",m:100,n:10,l:[{c:"",q:""}]});MP.i=MP.pfs.length-1}else MP.i=+b.dataset.mp;mpSauver();rendreMP();$("#mpnom").focus()});
$("#mpcap").addEventListener("click",()=>$("#mpfile").click());
$("#mpfile").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];e.target.value="";if(f&&SAMPLE)lireCapture(f)});
$("#mpimp").addEventListener("input",e=>{const t=e.target,l=IMP&&IMP[+t.dataset.ii];if(!l)return;
 if(t.dataset.ik==="on")l.on=t.checked;else if(t.dataset.ik==="q")l.q=lireNb(t.value);
 else if(t.dataset.ik==="s")$("#ratl").innerHTML=listeRat(t.value)});
$("#mpimp").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
 if(b.dataset.rat!=null){const i=+b.dataset.rat;IMP.sel=IMP.sel===i?null:i;afficherImport();return}
 if(b.dataset.pick){const l=IMP[IMP.sel];l.c=b.dataset.pick;if(l.q||l.v)l.on=true;IMP.sel=null;afficherImport();return}
 if(b.id==="impno"){IMP=null;afficherImport()}else if(b.id==="impnew")importer(true);else if(b.id==="impadd")importer(false)});
$("#mpe").addEventListener("input",e=>{const t=e.target,pf=MP.pfs[MP.i];
 if(t.id==="mpnom"){pf.nom=t.value;const b=$(`#mpl [data-mp="${MP.i}"]`);if(b)b.textContent=t.value||"Sans nom"}
 else if(t.id==="mpm")pf.m=t.value;else if(t.id==="mpenv")pf.env=t.value;else if(t.id==="mpn")pf.n=t.value;if(/^mp(m|n|env)$/.test(t.id)&&$("#mprs"))$("#mprs").textContent=mprRes(pf);
 else if(t.dataset.k){const l=pf.l[+t.dataset.i];if(!l)return;l[t.dataset.k]=t.dataset.k==="c"?t.value.trim().toUpperCase():t.value;if(t.dataset.k==="u"){mpSauver();return rendreMP()}}
 mpSauver();calcMP()});
$("#mpe").addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;const pf=MP.pfs[MP.i];
 if(t.id==="mpadd"){pf.l.push({c:"",q:""});mpSup=false;mpSauver();rendreMP();$("#mc"+(pf.l.length-1)).focus();return}
 if(t.dataset.mx!=null){pf.l.splice(+t.dataset.mx,1);if(!pf.l.length)pf.l.push({c:"",q:""});mpSup=false;mpSauver();rendreMP();return}
 if(t.id==="mpdel"){if(!mpSup){mpSup=true;rendreMP();$("#mpdel").focus();return}MP.pfs.splice(MP.i,1);MP.i=Math.max(0,MP.i-1);mpSup=false;mpSauver();rendreMP()}});
const ligneRisque=(r,w,x)=>({r,w,x,s:+r[K.vol]||0,c:Math.max(-1,Math.min(1,r[K.co]??.5)),e:(+r[K.est]||0)-(x&&x[2]!=null?x[2]:0)});
function calcPf(){
 const tw=lignes.reduce((s,l)=>s+Math.max(0,+l.w||0),0);
 if(mode==="eur")$("#s1").value=Math.round(tw*100)/100;
 if(!demo)try{localStorage.setItem("rv-pf",JSON.stringify({lignes,mode,P:$("#s1").value,m:$("#s2").value,n:$("#s3").value}))}catch(e){}
 const P=Math.max(0,+$("#s1").value||0),m=Math.max(0,+$("#s2").value||0),n=Math.max(1,Math.min(50,+$("#s3").value||1));
 $("#tot").textContent=mode==="eur"?`Valeur actuelle : ${eur(tw)}`:`Total des parts : ${num(tw,0)} %`;
 const agg=new Map();lignes.forEach(l=>{const w=Math.max(0,+l.w||0),k=l.t+"|"+(l.e||"");if(w&&parT(l.t))agg.set(k,{l,w:((agg.get(k)||{}).w||0)+w/tw})});
 if(!agg.size){$("#so").innerHTML=`<small>Ajoute au moins un actif avec ${mode==="eur"?"un montant supérieur à 0 €":"une part supérieure à 0 %"}.</small>`;return}
 /* rendement estimé de l'actif suivi, moins les frais annuels de l'ETF choisi */
 const L=[...agg.values()].map(({l,w})=>ligneRisque(parT(l.t),w,etfChoisi(l)));
 $("#so").innerHTML=analysePf(L,P,m,n,`<small>${mode==="eur"?`Valeur actuelle <b>${eur(P)}</b> + versements sur ${n} an${n>1?"s":""} <b>${eur(m*12*n)}</b> (répartis comme ton portefeuille actuel)`:`Total versé en ${n} an${n>1?"s":""} : <b>${eur(P+m*12*n)}</b>`}</small>`,"pf")}
/* scénarios, diversification et risque d'une liste L = [{r,w,x,s,c,e}] (simulateur et « Mes portefeuilles ») */
function analysePf(L,P,m,n,entete,cle){BT[cle]={L,P,m};queueMicrotask(()=>passe(cle));
 /* Modèle à un facteur : risque commun (lié au marché mondial) + risque propre à chaque actif */
 const A=L.reduce((s,x)=>s+x.w*x.c*x.s,0),idio=L.reduce((s,x)=>s+(x.w*x.s)**2*(1-x.c**2),0);
 const sp=Math.sqrt(A*A+idio),seul=L.reduce((s,x)=>s+x.w*x.s,0),est=L.reduce((s,x)=>s+x.w*x.e,0);
 const mg=sp/Math.sqrt(n),bas=est-mg,haut=est+mg;
 const fv=x=>{const a=Math.pow(1+x/100,n),i=Math.pow(1+x/100,1/12)-1;return P*a+(i?m*(Math.pow(1+i,12*n)-1)/i:m*12*n)};
 const niv=sp<8?"Faible":sp<15?"Modéré":sp<25?"Élevé":"Très élevé";
 const parts=L.map(x=>({x,p:sp?x.w*(x.c*x.s*A+x.w*x.s*x.s*(1-x.c**2))/(sp*sp):x.w})).sort((a,b)=>b.p-a.p);
 const k=(t,v,big)=>`<div class="k${big?" big":""}"><small>${t}</small><b>${eur(fv(v))}</b><small>${sg(v)} %/an</small></div>`;
 return `${entete}
 <div class="g3" style="margin-top:6px">${k("Pessimiste",bas)}${k("Normal",est,1)}${k("Optimiste",haut)}</div>
 ${diversif(L,cle)}
 ${pli("rq-"+cle,"Risque du portefeuille",`${num(sp)} % de volatilité · ${niv}`,`<dl style="padding:0">${R(`Risque du portefeuille (${G("volatilite","volatilité")})`,`<b>${num(sp)} %</b> · ${niv}`)}${R("Sans l’effet de diversification",`${num(seul)} %`)}${R("Risque réduit par la diversification",`${num(seul?100*(1-sp/seul):0,0)} %`)}${R("Pire baisse passée (moyenne des actifs)",`${num(L.reduce((s,x)=>s+x.w*(+x.r[K.dd]||0),0))} %`)}</dl>
 <h3>Part du risque par actif</h3><div class="rt"><small>Actif</small><small>Part</small><small>Risque</small></div>${parts.map(({x,p})=>`<div class="rt"><span>${x.x?`${esc(x.x[0])}<br><small>${esc(x.r.Actif)}</small>`:esc(x.r.Actif)}<div class="rb" style="width:${Math.max(2,Math.min(100,p*100))}%"></div></span><span>${num(x.w*100,0)} %</span><span>${num(p*100,0)} %</span></div>`).join("")}
 <small>Pire baisse : moyenne pondérée des pires baisses passées de chaque actif, à titre indicatif.${L.some(y=>y.x)?" Pour chaque ETF choisi, le rendement estimé est celui de l’indice suivi, moins les frais annuels de l’ETF.":""}</small>`)}
 ${pli("bt-"+cle,"Et sur les 10 dernières années ?","avec les vrais cours et tes versements",`<div id="bt-${cle}"></div>`,` data-bt="${cle}"`)}`}
/* Simulation sur le passé : vrais cours de fin de mois (jusqu'à 10 ans), portefeuille remis à ses proportions chaque mois */
const BT={};
function passe(cle){const a=BT[cle],el=$("#bt-"+cle);if(!a||!el)return;const T="",d=el.closest("details");if(d&&!d.open)return;
 if(histEtat!=="ok"){el.innerHTML=T+`<small>${histEtat==="ko"?"Historique indisponible pour le moment.":"Chargement de l’historique…"}</small>`;chargerHist();return}
 const S=a.L.map(x=>({x,s:HIST[x.r.Ticker]?serie(HIST[x.r.Ticker],"m"):[]})),ok=S.filter(o=>o.s.length>=13),sans=S.filter(o=>o.s.length<13);
 if(!ok.length){el.innerHTML=T+`<small>Pas assez d’historique pour ces actifs.</small>`;return}
 const n=Math.min(...ok.map(o=>o.s.length)),W=ok.reduce((t,o)=>t+o.x.w,0),ser=ok.map(o=>o.s.slice(-n));
 const court=n<Math.max(...ok.map(o=>o.s.length))?ok.find(o=>o.s.length===n).x.r.Actif:"";
 let ix=100,V=a.P,vs=a.P;const t0=ser[0][0][0],pv=[[t0,V]],pt=[[t0,vs]],pi=[[t0,100]];
 for(let k=1;k<n;k++){const r=ok.reduce((t,o,j)=>t+o.x.w/W*(ser[j][k][1]/ser[j][k-1][1]-1),0),t=ser[0][k][0];ix*=1+r;V=V*(1+r)+a.m;vs+=a.m;pv.push([t,V]);pt.push([t,vs]);pi.push([t,ix])}
 let pic=0,ip=0,dd=0,da=0,db=0;pi.forEach(([,x],k)=>{if(x>pic){pic=x;ip=k}if(x/pic-1<dd){dd=x/pic-1;da=ip;db=k}});
 let rec=null;for(let k=db;k<n;k++)if(pi[k][1]>=pi[da][1]){rec=k-da;break}
 const ans=(n-1)/12,cagr=(Math.pow(ix/100,1/ans)-1)*100,mo={month:"long",year:"numeric"},argent=a.P>0||a.m>0;
 el.innerHTML=T+(argent?`<div class="fig"><svg id="g-${cle}" role="img" aria-label="Valeur passée du portefeuille et total versé"></svg></div><div class="lg"><span><i style="background:var(--ac)"></i>Valeur du portefeuille</span><span><i style="background:var(--mut)"></i>Total versé</span></div>`:"")+
 `<p>De ${esc(dateFr(t0,mo))} à ${esc(dateFr(pi[n-1][0],mo))} (${num(ans,ans<3?1:0)} ans)${argent?`, ${eur(a.P)} au départ${a.m?` puis ${eur(a.m)} par mois`:""} seraient devenus <b>${eur(V)}</b> pour ${eur(vs)} versés (<span class="${V>=vs?"up":"dn"}">${V>=vs?"+":"−"}${eur(Math.abs(V-vs))}</span>)`:""}. Rythme moyen du portefeuille : <b>${sg(cagr)} %/an</b>.</p>
 <p>${dd<0?`${G("pire-baisse","Pire baisse")} : <b class="dn">${num(dd*100,0)} %</b>, de ${esc(dateFr(pi[da][0],mo))} à ${esc(dateFr(pi[db][0],mo))}. ${rec!=null?`Retour au niveau d’avant après environ ${rec} mois.`:"Le niveau d’avant n’a pas encore été retrouvé."}`:"Aucune baisse d’une fin de mois à l’autre sur la période."}</p>
 <p><small>Cours de fin de mois, portefeuille remis à ses proportions chaque mois. Chaque actif dans sa devise de cotation : sans l’effet de change, les frais ni les impôts.${court?` Période limitée par l’actif qui a l’historique le plus court (${esc(court)}).`:""}${sans.length?` Pas assez d’historique, donc ignoré${sans.length>1?"s":""} : ${esc(sans.map(o=>o.x.r.Actif).join(", "))}.`:""} Le passé ne dit pas ce qui arrivera.</small></p>`;
 if(argent)tracer($("#g-"+cle),[{p:pv,c:"var(--ac)"},{p:pt,c:"var(--mut)",d:1}],t=>dateFr(t,{year:"numeric"}),kEur)}
function initPf(){
 let s=null;try{s=JSON.parse(localStorage.getItem("rv-pf")||"null")}catch(e){}
 /* relit toujours la sauvegarde : les lignes vues en mode démo peuvent être incomplètes */
 if(s){["s1","s2","s3"].forEach((id,i)=>{const v=[s.P,s.m,s.n][i];if(v!=null&&v!=="")$("#"+id).value=v});lignes=Array.isArray(s.lignes)?s.lignes:[];mode=s.mode==="eur"?"eur":"pct"}
 choisirMode(mode,false);
 lignes=lignes.filter(l=>l&&parT(l.t)).map(l=>({t:String(l.t),w:Math.max(0,+l.w||0),...(typeof l.e==="string"?{e:l.e}:{})}));
 if(!lignes.length&&data.length)lignes=[{t:data[0].Ticker,w:100}];
 dessinerLignes()}
function init(){
 const g=groupe;
 $("#gr").innerHTML='<option value="">Toutes catégories</option><option value="__fav">★ Mes favoris</option>'+cats().map(x=>`<option>${esc(x)}</option>`).join("");
 $("#gr").value=[...$("#gr").options].some(o=>o.value===g)?g:"";groupe=$("#gr").value;
 majSrc();outsiders();afficherEvo();carte();remplirGo();render();initPf();route()}
/* Point du jour (radar/jour) : 0 à 3 lignes très courtes, seulement les grosses actualités */
function afficherJour(d){const e=$("#jour");if(!e)return;const ok=d&&typeof d.date==="string"&&Array.isArray(d.lignes)&&d.date.slice(0,10)>=hier();$("#jourw").hidden=!ok;
 if(!ok){e.innerHTML="";return}
 const L=d.lignes.filter(x=>typeof x==="string"&&x.trim()).slice(0,3);
 e.innerHTML=`<small>${esc(jolie(d.date.slice(0,10)))}</small>`+(L.length?`<ul class="pj">${L.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:"<p>Rien de majeur aujourd’hui.</p>")}
function afficherAvis(d){
 const ok=d&&typeof d.titre==="string"&&Array.isArray(d.paragraphes);avisDate=ok?String(d.date||"").slice(0,10):"";etat();
 if(!ok){$("#avis").innerHTML="<small>Le premier point de la semaine sera publié lundi matin.</small>";return}
 const surv=Array.isArray(d.a_surveiller)?d.a_surveiller.filter(x=>x&&typeof x==="object"):[];
 $("#avis").innerHTML=`<h3>${esc(d.titre)}</h3><small>Semaine du ${esc(d.date?jolie(String(d.date).slice(0,10)):"")}</small>`+
 d.paragraphes.map(p=>`<p>${esc(p)}</p>`).join("")+
 (surv.length?`<h3>Thèmes à surveiller</h3><ul class="ol sv">${surv.map(x=>`<li><span class="nm"><b>${esc(x.theme)}</b><span>${esc(x.raison)}</span><small>Risque : ${esc(x.risque)}</small></span></li>`).join("")}</ul>`:"")+
 `<p><small>Rédigé par Claude (IA) à partir de l’actualité et des données de l’appli. Il peut se tromper. Ce n’est pas une recommandation d’acheter ou de vendre.</small></p>`}
/* ---- ETF accessibles en France par domaine : [nom, ISIN, frais %/an, encours M€, PEA 1 oui / 0 non / null à vérifier]
   Sources : justETF (frais et encours, situations d'octobre à décembre 2026), listes PEA pea.fr et francetransactions.com. À revérifier chaque trimestre. */
const ETF_MAJ="4 décembre 2026";
const ETF_DOM={
 monde:{t:"MSCI World (grandes entreprises des pays développés)",e:[["Amundi PEA Monde (MSCI World)","FR001400U5Q4",.20,2032,1],["iShares MSCI World Swap PEA","IE0002XZSHO1",.20,2499,1],["Amundi MSCI World Swap (CW8)","LU1681043599",.38,7008,1],["iShares Core MSCI World","IE00B4L5Y983",.20,130934,0],["Xtrackers MSCI World 1C","IE00BJ0KDQ92",.12,22290,0],["SPDR MSCI World","IE00BFY0GT14",.12,19245,0],["UBS Core MSCI World","IE00BD4TXV59",.06,12650,0],["Invesco MSCI World","IE00B60SX394",.05,9972,0]]},
 sp500:{t:"S&P 500 (500 grandes entreprises américaines)",e:[["Amundi PEA S&P 500","FR0011871128",.12,1267,1],["iShares S&P 500 Swap PEA","IE000DQLYVB9",.10,57,1],["BNP Paribas Easy S&P 500 (ESE)","FR0011550185",.14,4045,1],["iShares Core S&P 500 (Acc)","IE00B5BMR087",.07,139790,0],["Invesco S&P 500 (Acc)","IE00B3YCGJ38",.05,38504,0],["Vanguard S&P 500 (Acc)","IE00BFMXXD54",.07,33475,0],["SPDR S&P 500 (Acc)","IE000XZSV718",.03,17542,0]]},
 nasdaq:{t:"Nasdaq 100 (100 grandes valeurs tech américaines)",e:[["Amundi PEA Nasdaq-100","FR0011871110",.30,1266,1],["iShares Nasdaq 100 (Acc)","IE00B53SZB19",.30,25356,0],["Amundi Core Nasdaq-100 Swap","LU1829221024",.22,6365,0],["Xtrackers Nasdaq 100 1C","IE00BMFKG444",.20,2539,0],["BNP Paribas Easy II Nasdaq 100","IE000QDFFK00",.14,2474,0]]},
 emergents:{t:"Marchés émergents (MSCI Emerging Markets)",e:[["Amundi PEA MSCI Emerging Markets","FR0013412020",.30,null,1],["Xtrackers MSCI Emerging Markets 1C","IE00BTJRMP35",.18,11998,0],["iShares MSCI EM (Acc)","IE00B4L5YC18",.18,9050,0],["UBS Core MSCI EM","LU0950674175",.15,7837,0],["Amundi Core MSCI EM Swap (Acc)","LU2573967036",.14,5204,0]]},
 europe:{t:"Actions européennes",e:[["Amundi Euro Stoxx 50 (C50)","LU1681047236",.09,4202,1],["iShares Core MSCI EMU (CEMU)","IE00B53QG562",.12,6013,1],["BNP Paribas Easy Stoxx Europe 600 (ETZ)","FR0011550193",.19,1101,1],["Amundi Core Stoxx Europe 600","LU0908500753",.07,21534,null],["Xtrackers Stoxx Europe 600 1C","LU0328475792",.20,4212,null]]},
 france:{t:"Actions françaises (CAC 40)",e:[["Amundi CAC 40 (distribuant)","FR0007052782",.25,null,1],["Amundi CAC 40 (capitalisant)","FR0013380607",.25,null,1]]},
 japon:{t:"Actions japonaises",e:[["Amundi PEA Japon TOPIX","FR0013411980",.20,null,1],["Xtrackers MSCI Japan 1C","LU0274209740",.12,5860,0],["Amundi Core MSCI Japan","LU1781541252",.12,5180,0],["iShares MSCI Japan (Acc)","IE00B53QDK08",.12,1574,0]]},
 inde:{t:"Actions indiennes (MSCI India)",e:[["UBS MSCI India SF","IE000N70F6V6",.15,179,0],["Amundi MSCI India Swap","FR0010361683",.85,825,null],["Amundi MSCI India Swap II","LU1681043086",.80,145,null]]},
 petitesus:{t:"Petites entreprises américaines (Russell 2000)",e:[["Amundi Russell 2000 (RS2K)","LU1681038672",.35,715,1],["SPDR Russell 2000 US Small Cap","IE00BJ38QD84",.30,4446,0],["Xtrackers Russell 2000 1C","IE00BJZ2DD79",.30,2307,0],["Invesco Russell 2000","IE00B60SX402",.25,289,0]]},
 obligations:{t:"Obligations mondiales de qualité, couvertes en euros",e:[["Vanguard Global Aggregate Bond EUR Hedged (Acc)","IE00BG47KH54",.08,2414,0],["iShares Core Global Aggregate Bond EUR Hedged (Acc)","IE00BDBRDM35",.10,2792,0],["SPDR Global Aggregate Bond EUR Hedged (Dist)","IE00BF1QPL78",.10,637,0]]},
 or:{t:"Or physique (ETC, pas un ETF)",e:[["iShares Physical Gold ETC","IE00B4ND3602",.12,31206,0],["Invesco Physical Gold ETC","IE00B579F325",.12,23367,0],["Amundi Physical Gold ETC","FR0013416716",.12,9564,0]]},
 immobilier:{t:"Immobilier coté des pays développés",e:[["HSBC FTSE EPRA NAREIT Developed","IE00B5L01S80",.24,2357,0],["iShares Developed Markets Property Yield","IE00B1FZS350",.59,812,0],["VanEck Global Real Estate","NL0009690239",.25,472,0]]},
 semi:{t:"Semi-conducteurs",e:[["VanEck Semiconductor","IE00BMC38736",.35,7492,0],["iShares MSCI Global Semiconductors (Acc)","IE000I8KRLL9",.35,5334,0],["Amundi MSCI Semiconductors","LU1900066033",.35,1886,0]]},
 ia:{t:"Intelligence artificielle et robotique",e:[["Xtrackers Artificial Intelligence & Big Data 1C","IE00BGV5VN51",.35,7770,0],["L&G Artificial Intelligence","IE00BK5BCD43",.49,1730,0],["iShares AI Infrastructure (Acc)","IE000X59ZHE2",.35,1316,0],["Amundi MSCI Robotics & AI","LU1861132840",.40,1158,0],["WisdomTree Artificial Intelligence","IE00BDVPNG13",.40,1122,0]]},
 sante:{t:"Santé mondiale",e:[["Xtrackers MSCI World Health Care 1C","IE00BM67HK77",.25,4039,0],["Amundi MSCI World Health Care","LU0533033238",.30,949,null],["iShares MSCI World Health Care Sector Advanced","IE00BJ5JNZ06",.18,835,0]]},
 energiespropres:{t:"Énergies propres",e:[["iShares Global Clean Energy Transition","IE00B1XNHC34",.65,2391,0],["Amundi MSCI New Energy","FR0010524777",.60,834,null],["L&G Clean Energy","IE00BK5BCH80",.49,445,0]]},
 defense:{t:"Défense et aéronautique",e:[["VanEck Defense","IE000YYE6WK5",.55,5658,0],["WisdomTree Europe Defence","IE0002Y8CX98",.40,4187,null],["HANetf Future of Defence","IE000OJ5TQP4",.49,2849,0],["iShares Global Aerospace & Defence (Acc)","IE000U9ODG19",.35,1527,0],["Amundi Stoxx Europe Defense","LU3038520774",.35,546,null]]},
 allemagne:{t:"Actions allemandes (DAX)",e:[["iShares Core DAX (DE)","DE0005933931",.16,8501,null],["Xtrackers DAX 1C","LU0274211480",.09,6905,null],["Amundi ETF DAX (DR)","FR0010655712",.10,1387,1]]},
 royaumeuni:{t:"Actions britanniques (FTSE 100)",e:[["iShares Core FTSE 100 (Dist)","IE0005042456",.07,19459,0],["Vanguard FTSE 100 (Dist)","IE00B810Q511",.09,5522,0],["Amundi Core FTSE 100 Swap (Acc)","LU1650492173",.14,765,null]]},
 suisse:{t:"Actions suisses",e:[["iShares Core SPI (CH)","CH0237935652",.10,6705,0],["UBS SMI (CHF dis)","CH0017142719",.20,4200,0],["Amundi MSCI Switzerland (EUR C)","LU1681044720",.25,220,null]]},
 italie:{t:"Actions italiennes (FTSE MIB)",e:[["Amundi FTSE MIB (Dist)","FR0010010827",.35,673,1],["iShares FTSE MIB (Acc)","IE00B53L4X51",.33,420,null],["Xtrackers FTSE MIB 1D","LU0274212538",.30,97,null]]},
 espagne:{t:"Actions espagnoles (IBEX 35)",e:[["Amundi IBEX 35 (Acc)","FR0010655746",.30,524,1],["Amundi IBEX 35 (Dist)","FR0010251744",.30,424,1],["Xtrackers Spanish Equity 1C","LU0592216393",.30,226,null]]},
 canada:{t:"Actions canadiennes (MSCI Canada)",e:[["iShares MSCI Canada (Acc)","IE00B52SF786",.48,2107,0],["UBS MSCI Canada (CAD dis)","LU0446734872",.33,798,0],["HSBC MSCI Canada","IE00B51B7Z02",.35,124,0]]},
 australie:{t:"Actions australiennes",e:[["iShares MSCI Australia","IE00B5377D42",.50,591,0],["UBS MSCI Australia (AUD acc)","IE00BD4TY451",.40,279,0],["Amundi Australia S&P/ASX 200 (Dist)","LU0496786905",.40,70,null]]},
 chine:{t:"Actions chinoises",e:[["iShares MSCI China (Acc)","IE00BJ5JPG56",.28,2156,0],["Xtrackers CSI 300 Swap 1C (actions A)","LU0779800910",.50,1686,null],["Franklin FTSE China","IE00BHZRR147",.19,1249,0],["Amundi MSCI China (Acc)","LU1841731745",.29,522,null]]},
 taiwan:{t:"Actions taïwanaises",e:[["iShares MSCI Taiwan","IE00B0M63623",.74,1424,0],["Franklin FTSE Taiwan","IE000CM02H85",.19,1133,0],["Xtrackers MSCI Taiwan 1C","LU0292109187",.65,388,0]]},
 coree:{t:"Actions sud-coréennes",e:[["Franklin FTSE Korea","IE00BHZRR030",.09,3964,0],["iShares MSCI Korea (Dist)","IE00B0M63391",.65,937,0],["Amundi MSCI Korea (Acc)","LU1900066975",.45,926,null]]},
 bresil:{t:"Actions brésiliennes",e:[["iShares MSCI Brazil (DE) (Acc)","DE000A0Q4R85",.31,4892,0],["Amundi MSCI Brazil (Acc)","LU1900066207",.65,484,null],["Xtrackers MSCI Brazil 1C","LU0292109344",.25,344,0]]},
 mexique:{t:"Actions mexicaines (seulement 2 ETF dédiés en Europe)",e:[["Xtrackers MSCI Mexico 1C","LU0476289466",.65,281,0],["iShares MSCI Mexico Capped (Acc)","IE00B5WHFQ43",.65,105,0],["Amundi MSCI EM Latin America (EUR C) · Amérique latine, Mexique ≈ 26 %","LU1681045024",.20,1090,null]]},
 afriquesud:{t:"Actions sud-africaines (1 seul ETF dédié en Europe)",e:[["iShares MSCI South Africa","IE00B52XQP83",.65,206,0],["Amundi Pan Africa (Acc) · Afrique entière","LU1287022708",.85,99,null],["Xtrackers MSCI EFM Africa Top 50 Capped Swap 1C · Afrique entière","LU0592217524",.65,74,null]]},
 arabie:{t:"Actions saoudiennes",e:[["iShares MSCI Saudi Arabia Capped (Acc)","IE00BYYR0489",.60,428,0],["Invesco MSCI Saudi Arabia","IE00BFWMQ331",.50,38,null],["Franklin FTSE Saudi Arabia","IE000C7DDDX4",.39,5,0]]},
 value:{t:"Actions « value » (USA, et versions monde)",e:[["iShares Edge MSCI USA Value Factor (Acc)","IE00BD1F4M44",.20,3128,0],["UBS MSCI USA Value (Dist)","IE00B78JSG98",.20,774,0],["iShares Edge MSCI World Value Factor · monde","IE00BP3QZB59",.25,6509,0],["Xtrackers MSCI World Value 1C · monde","IE00BL25JM42",.25,4005,0]]},
 equipondere:{t:"S&P 500 à poids égal",e:[["Xtrackers S&P 500 Equal Weight 1C","IE00BLNMYC90",.15,11766,0],["iShares S&P 500 Equal Weight (Acc)","IE000MLMNYS0",.15,4841,0],["Invesco S&P 500 Equal Weight (Acc)","IE00BNGJJT35",.20,1150,0],["Invesco S&P 500 Equal Weight Swap (Acc)","IE0000TZZ2B2",.20,918,null]]},
 minvol:{t:"Actions à faible volatilité (aucun ETF USA seul n’est référencé : versions monde)",e:[["iShares Edge MSCI World Minimum Volatility (Acc) · monde","IE00B8FHGS14",.30,2631,0],["Xtrackers MSCI World Minimum Volatility 1C · monde","IE00BL25JN58",.25,1560,0]]},
 treso13:{t:"Obligations d’État américaines 1 à 3 ans",e:[["iShares USD Treasury Bond 1-3yr (Acc)","IE00BYXPSP02",.07,7121,0],["iShares USD Treasury Bond 1-3yr (Dist)","IE00B14X4S71",.07,2505,0],["Invesco US Treasury Bond 1-3 Year (Acc)","IE00BF2FNH52",.06,521,0],["Amundi US Treasury Bond 1-3Y (Acc)","LU1407887089",.06,195,0]]},
 tresolong:{t:"Obligations d’État américaines longues (10 ans et plus)",e:[["iShares USD Treasury Bond 20+yr (Acc)","IE00BFM6TC58",.07,3526,0],["iShares USD Treasury Bond 20+yr (Dist)","IE00BSKRJZ44",.07,1158,0],["Amundi US Treasury Bond Long Dated (Dist)","LU1407890620",null,248,0],["SPDR Bloomberg 10+ Year U.S. Treasury Bond (Dist)","IE00BYSZ5V04",null,125,0]]},
 tips:{t:"Obligations américaines indexées sur l’inflation (TIPS)",e:[["iShares USD TIPS (Acc)","IE00B1FZSC47",.10,3561,0],["Amundi US TIPS (Dist)","LU1452600270",.09,505,0],["SPDR Bloomberg U.S. TIPS (Dist)","IE00BZ0G8977",.05,242,0]]},
 hy:{t:"Obligations d’entreprises à haut rendement (USD)",e:[["iShares USD High Yield Corporate Bond (Acc)","IE00BYXYYL56",.50,2780,0],["iShares USD High Yield Corporate Bond (Dist)","IE00B4PY7Y77",.50,2003,0],["Xtrackers USD High Yield Corporate Bond 1D","IE00BDR5HM97",.20,468,0],["Xtrackers USD High Yield Corporate Bond 1C","IE00BDR5HN05",.20,297,0]]},
 embonds:{t:"Obligations des pays émergents (USD)",e:[["iShares J.P. Morgan USD EM Bond (Dist)","IE00B2NPKV68",.45,3312,0],["iShares J.P. Morgan USD EM Bond (Acc)","IE00BYXYYK40",.45,2149,0]]},
 bitcoin:{t:"Bitcoin (ETP, pas des ETF : produits plus risqués)",e:[["CoinShares Physical Bitcoin","GB00BLD4ZL17",.15,1213,0],["iShares Bitcoin ETP","XS2940466316",.15,1132,0],["WisdomTree Physical Bitcoin","GB00BJYDH287",.15,1108,0]]},
 petrole:{t:"Pétrole (ETC sur contrats à terme, pas des ETF)",e:[["WisdomTree Brent Crude Oil","JE00B78CGV99",.49,854,0],["WisdomTree WTI Crude Oil","GB00B15KXV33",.49,495,0],["WisdomTree WTI Crude Oil · couvert en euros","JE00B44F1611",.49,33,0]]},
 gaz:{t:"Gaz naturel (ETC sur contrats à terme)",e:[["WisdomTree Natural Gas","JE00BN7KB334",.49,128,0],["WisdomTree European Natural Gas","XS2872233403",.49,86,0],["WisdomTree Natural Gas · couvert en euros","JE00B6XF0923",.49,6,0]]},
 argent:{t:"Argent physique (ETC)",e:[["iShares Physical Silver ETC","IE00B4NCWG09",.20,2268,0],["WisdomTree Physical Silver","JE00B1VS3333",.49,1864,0],["Invesco Physical Silver","IE00B43VDT70",.19,792,0]]},
 platine:{t:"Platine physique (ETC)",e:[["WisdomTree Physical Platinum","JE00B1VS2W53",.49,390,0],["iShares Physical Platinum ETC","IE00B4LHWP62",.20,245,0],["Invesco Physical Platinum","IE00B40QP990",.19,55,0]]},
 palladium:{t:"Palladium physique (ETC, 2 seulement)",e:[["WisdomTree Physical Palladium","JE00B1VS3002",.49,125,0],["Invesco Physical Palladium","IE00B4LJS984",.19,21,0]]},
 cuivre:{t:"Cuivre (ETC)",e:[["WisdomTree Copper","GB00B15KXQ89",.49,1430,0],["WisdomTree Industrial Metals · panier de métaux","GB00B15KYG56",.49,1032,0],["WisdomTree Copper · couvert en euros","JE00B4PDKD43",.49,113,0]]},
 lithium:{t:"Lithium et batteries",e:[["WisdomTree Battery Solutions (Acc)","IE00BKLF1R75",.40,96,0],["Global X Lithium & Battery Tech (Acc)","IE00BLCHJN13",.60,64,0],["iShares Lithium & Battery Producers (Acc)","IE000WDG5795",.55,28,0]]},
 ble:{t:"Blé (ETC sur contrats à terme)",e:[["WisdomTree Wheat","JE00BN7KB664",.49,196,0],["WisdomTree Grains · céréales","GB00B15KYL00",.49,89,0],["WisdomTree Wheat · couvert en euros","JE00B78NNK09",.49,5,0]]},
 mais:{t:"Maïs (ETC sur contrats à terme)",e:[["WisdomTree Corn","JE00BN7KB441",.49,161,0],["WisdomTree Grains · céréales","GB00B15KYL00",.49,89,0],["WisdomTree Agriculture · panier agricole","GB00B15KYH63",.49,567,0]]},
 soja:{t:"Soja",e:[["WisdomTree Soybeans (ETC)","GB00B15KY542",.49,null,0],["WisdomTree Grains · céréales dont soja","GB00B15KYL00",.49,89,0],["WisdomTree Agriculture · panier agricole, soja ≈ 19 %","GB00B15KYH63",.49,567,0]]},
 agriculture:{t:"Agriculture diversifiée (ETC)",e:[["WisdomTree Agriculture","GB00B15KYH63",.49,567,0],["WisdomTree Grains","GB00B15KYL00",.49,89,0],["WisdomTree Agriculture · couvert en euros","JE00B78NPY84",.49,13,0]]},
 matieres:{t:"Matières premières diversifiées",e:[["Invesco Bloomberg Commodity (Acc)","IE00BD6FTQ80",.19,4049,0],["iShares Diversified Commodity Swap","IE00BDFL4P12",.19,2160,0],["iShares Bloomberg Roll Select Commodity Swap","IE00BZ1NCS44",.28,1649,0]]},
 techus:{t:"Technologie américaine",e:[["iShares S&P 500 Information Technology Sector (Acc)","IE00B3WJKG14",.15,16447,0],["SPDR S&P U.S. Technology Select Sector","IE00BWBXM948",.15,87,0],["Xtrackers MSCI USA Information Technology 1D","IE00BGQYRS42",.12,55,0]]},
 finus:{t:"Finance américaine",e:[["iShares S&P 500 Financials Sector (Acc)","IE00B4JNQZ49",.15,2124,0],["Xtrackers MSCI USA Financials 1D","IE00BCHWNT26",.12,1075,0],["SPDR S&P U.S. Financials Select Sector","IE00BWBXM500",.15,665,0]]},
 energus:{t:"Énergie américaine (pétrole et gaz)",e:[["iShares S&P 500 Energy Sector (Acc)","IE00B42NKQ00",.15,1608,0],["SPDR S&P U.S. Energy Select Sector","IE00BWBXM492",.15,774,0],["Xtrackers MSCI USA Energy 1D","IE00BCHWNS19",.12,120,0]]},
 indus:{t:"Industrie américaine",e:[["SPDR S&P U.S. Industrials Select Sector","IE00BWBXM724",.15,891,0],["iShares S&P 500 Industrials Sector","IE00B4LN9N13",.15,657,0],["Xtrackers MSCI USA Industrials 1D","IE00BCHWNV48",.12,316,0]]},
 consodiscus:{t:"Consommation discrétionnaire américaine",e:[["Xtrackers MSCI USA Consumer Discretionary 1D","IE00BGQYRR35",.12,2941,0],["iShares S&P 500 Consumer Discretionary Sector (Acc)","IE00B4MCHD36",.15,732,0],["SPDR S&P U.S. Consumer Discretionary Select Sector","IE00BWBXM278",.15,127,0]]},
 commus:{t:"Communication et médias américains",e:[["Xtrackers MSCI USA Communication Services 1D","IE00BNC1G707",.12,445,0],["SPDR S&P U.S. Communication Services Select Sector","IE00BFWFPX50",.15,300,0],["Xtrackers MSCI World Communication Services 1C · monde","IE00BM67HR47",.25,423,0]]},
 materus:{t:"Matériaux américains",e:[["iShares S&P 500 Materials Sector (Acc)","IE00B4MKCJ84",.15,178,0],["SPDR S&P U.S. Materials Select Sector","IE00BWBXM831",.15,53,0],["Xtrackers MSCI World Materials 1C · monde","IE00BM67HS53",.25,702,0]]},
 utilus:{t:"Services publics américains",e:[["iShares S&P 500 Utilities Sector (Acc)","IE00B4KBBD01",.15,1029,0],["SPDR S&P U.S. Utilities Select Sector","IE00BWBXMB69",.15,188,0],["Xtrackers MSCI World Utilities 1C · monde","IE00BM67HQ30",.25,821,0]]},
 consobaseus:{t:"Consommation de base américaine",e:[["iShares S&P 500 Consumer Staples Sector","IE00B40B8R38",.15,2631,0],["SPDR S&P U.S. Consumer Staples Select Sector","IE00BWBXM385",.15,347,0],["Xtrackers MSCI USA Consumer Staples 1D","IE00BGQYRQ28",.12,115,0]]},
 dividus:{t:"Dividendes américains",e:[["SPDR S&P U.S. Dividend Aristocrats (Dist)","IE00B6YX5D40",.35,3744,0],["Fidelity US Quality Income (Inc)","IE00BYXVGX24",.25,1294,0],["iShares MSCI USA Quality Dividend Advanced (Dist)","IE00BKM4H312",.35,782,0],["iShares Dow Jones US Select Dividend (DE)","DE000A0D8Q49",.31,408,0]]},
 logiciels:{t:"Logiciels et cloud",e:[["First Trust Cloud Computing (Acc)","IE00BFD2H405",.60,347,0],["WisdomTree Cloud Computing (Acc)","IE00BJGWQN72",.40,329,0],["Xtrackers MSCI World Information Technology 1C · tech mondiale","IE00BM67HT60",.25,5931,0]]},
 cyber:{t:"Cybersécurité",e:[["L&G Cyber Security","IE00BYPLS672",.69,4321,0],["iShares Digital Security (Acc)","IE00BG0J4C88",.40,2157,0],["First Trust Nasdaq Cybersecurity (Acc)","IE00BF16M727",.60,1843,0],["WisdomTree Cybersecurity (Acc)","IE00BLPK3577",.45,751,0]]},
 reseau:{t:"Réseaux électriques et infrastructures",e:[["First Trust Nasdaq Clean Edge Smart Grid Infrastructure (Acc)","IE000J80JTL1",.63,2337,0],["iShares Global Infrastructure (Dist) · infrastructures","IE00B1FZS467",.65,2440,0],["iShares Smart City Infrastructure (Acc)","IE00BKTLJC87",.40,353,0]]},
 uranium:{t:"Uranium et nucléaire",e:[["VanEck Uranium and Nuclear Technologies","IE000M7V94E1",.55,1520,0],["Global X Uranium (Acc)","IE000NDWFGA5",.65,461,0],["HANetf Sprott Uranium Miners (Acc)","IE0005YK6564",.85,289,0],["WisdomTree Uranium and Nuclear Energy (Acc)","IE0003BJ2JS4",.45,214,0]]},
 minescuivre:{t:"Mines de cuivre",e:[["Global X Copper Miners (Acc)","IE0003Z9E2Y3",.55,906,0],["VanEck S&P Global Mining · mines diversifiées","IE00BDFBTQ78",.50,1989,0],["WisdomTree Copper · cuivre (ETC)","GB00B15KXQ89",.49,1430,0]]},
 minesor:{t:"Mines d’or",e:[["VanEck Gold Miners","IE00BQQP9F84",.53,3854,0],["iShares Gold Producers","IE00B6R52036",.55,3836,0],["VanEck Junior Gold Miners","IE00BQQP9G91",.55,1123,0]]},
 terresrares:{t:"Terres rares et métaux stratégiques",e:[["VanEck Rare Earth and Strategic Metals","IE0002PG6CA6",.59,770,0],["WisdomTree Strategic Metals and Rare Earths Miners (Acc)","IE000KHX9DX6",.50,582,0],["WisdomTree Energy Transition Metals (ETC)","XS2425848053",.45,301,0]]},
 biotech:{t:"Biotechnologies",e:[["iShares Nasdaq US Biotechnology","IE00BYXG2H39",.35,1439,0],["Invesco Nasdaq Biotech","IE00BQ70R696",.40,652,0],["Global X Genomics & Biotechnology","IE00BM8R0N95",.50,128,0]]}};
const DOM_DE={"IWDA.AS":"monde","CW8.PA":"monde",SPY:"sp500","PSP5.PA":"sp500",QQQ:"nasdaq","PUST.PA":"nasdaq",EEM:"emergents","PAEEM.PA":"emergents",VGK:"europe","MEUD.PA":"europe","C50.PA":"europe",EWQ:"france","CAC.PA":"france",EWJ:"japon",INDA:"inde",IWM:"petitesus",AGG:"obligations",IEF:"obligations",LQD:"obligations",GLD:"or",VNQ:"immobilier",SMH:"semi",AIQ:"ia",XLV:"sante",ICLN:"energiespropres",ITA:"defense",
 EWG:"allemagne",EWU:"royaumeuni",EWL:"suisse",EWI:"italie",EWP:"espagne",EWC:"canada",EWA:"australie",MCHI:"chine",EWT:"taiwan",EWY:"coree",EWZ:"bresil",EWW:"mexique",EZA:"afriquesud",KSA:"arabie",
 VTV:"value",RSP:"equipondere",USMV:"minvol",SHY:"treso13",TLT:"tresolong",TIP:"tips",HYG:"hy",EMB:"embonds",IBIT:"bitcoin",
 USO:"petrole",UNG:"gaz",SLV:"argent",PPLT:"platine",PALL:"palladium",CPER:"cuivre",LIT:"lithium",WEAT:"ble",CORN:"mais",SOYB:"soja",DBA:"agriculture",DBC:"matieres",
 XLK:"techus",XLF:"finus",XLE:"energus",XLI:"indus",XLY:"consodiscus",XLC:"commus",XLB:"materus",XLU:"utilus",XLP:"consobaseus",SCHD:"dividus",
 IGV:"logiciels",CIBR:"cyber",GRID:"reseau",URA:"uranium",COPX:"minescuivre",GDX:"minesor",REMX:"terresrares",XBI:"biotech"};
/* Classement : PEA d'abord si demandé, puis frais, puis encours (gros fonds = plus liquides) */
function etfTries(dom,pea){const d=ETF_DOM[dom];if(!d)return[];return d.e.slice().sort((a,b)=>(pea?(b[4]===1)-(a[4]===1):0)||(a[2]??9)-(b[2]??9)||(b[3]||0)-(a[3]||0))}
const frais=v=>v==null?"frais à vérifier":num(v,2)+" %/an";
/* Règle : chaque ETF affiché est accompagné de 3 ETF accessibles en France (ISIN + PEA), PEA d'abord */
function troisEtf(t){const l=etfTries(DOM_DE[t],true).slice(0,3);if(!l.length)return"";
 return `<div class="eq"><small><b>${l.length} équivalent${l.length>1?"s":""} accessible${l.length>1?"s":""} en France</b> · ${esc(ETF_DOM[DOM_DE[t]].t)}</small><ul>${l.map(x=>`<li>${esc(x[0])}<br><small>ISIN ${esc(x[1])} · ${frais(x[2])} · PEA : ${peaTxt(x[4])}</small></li>`).join("")}</ul></div>`}
const peaTxt=v=>v===1?"Oui":v===0?"Non":"À vérifier";
const enc=v=>v==null?"–":v>=1000?num(v/1000,1)+" Md€":num(v,0)+" M€";
function etfSection(r){const dom=DOM_DE[r.Ticker];if(!dom)return"";const d=ETF_DOM[dom],l=etfTries(dom,false);
 const moins=l[0],gros=d.e.slice().sort((a,b)=>(b[3]||0)-(a[3]||0))[0],pea=etfTries(dom,true).find(x=>x[4]===1);
 const e=Math.max(0,(+r[K.est]||6)/100),cout=(f1,f2)=>10000*(Math.pow(1+e-f1/100,20)-Math.pow(1+e-f2/100,20));
 const avecFrais=d.e.filter(x=>x[2]!=null),cher=avecFrais.reduce((m,x)=>x[2]>m[2]?x:m,avecFrais[0]);
 return `<h3>ETF équivalents accessibles en France</h3>
 <p><small>${r.Ticker.includes(".")?`${esc(r.Actif)} est déjà un ETF européen. Voici les autres ETF européens (UCITS) sur le même domaine`:`${esc(r.Actif)} est suivi ici avec un ETF américain (${esc(r.Ticker)}), en général non achetable par un particulier en France. Voici les ETF européens (UCITS) sur le même domaine`} : <b>${esc(d.t)}</b>.</small></p>
 <div class="scroll"><table class="tb"><thead><tr><th>ETF</th><th>Frais/an</th><th>Encours</th><th>PEA</th></tr></thead><tbody>${l.map(x=>`<tr><td>${esc(x[0])}<br><small>${esc(x[1])}${x===moins?" · le moins cher":""}${x===gros?" · le plus gros":""}${x===pea?" · PEA le moins cher":""}</small></td><td>${x[2]==null?"–":num(x[2],2)+" %"}</td><td>${enc(x[3])}</td><td>${peaTxt(x[4])}</td></tr>`).join("")}</tbody></table></div>
 <p><small>${cher&&moins[2]!=null&&cher[2]>moins[2]?`Pourquoi les frais comptent : sur 10 000 € placés 20 ans au rythme normal estimé, ${num(cher[2],2)} % de frais au lieu de ${num(moins[2],2)} % coûtent environ <b>${eur(cout(moins[2],cher[2]))}</b>. `:""}Un gros encours rend l’ETF plus facile à acheter et vendre. ${pea?"Le PEA permet une fiscalité réduite après 5 ans, mais seulement avec les ETF éligibles.":"Aucun ETF éligible au PEA n’est connu sur ce domaine."} Les ETC (or, argent, pétrole…) et ETP (bitcoin) ne sont pas des ETF : ce sont des titres de dette adossés à la matière première. « Frais à vérifier » : frais non relevés. Liste non exhaustive, données du ${ETF_MAJ} (justETF) : vérifie chez ton courtier avant d’acheter. Ce comparatif n’est pas une recommandation.</small></p>`}

/* ---- Page détaillée d'un actif (adresse #actif-xxx) ---- */
const slug=t=>"actif-"+String(t).toLowerCase().replace(/[^a-z0-9]+/g,"-");
let HIST=null,histEtat="",det=null,plage="1 an",cmp=null;const PJ={v:1000,m:100,n:10,x:null};
const PL={"1 mois":["j",22],"3 mois":["s",13],"6 mois":["s",26],"1 an":["s",52],"5 ans":["m",60],"10 ans":["m",120]};
/* Historique : 3 morceaux republiés à tour de rôle (historique-1..3.json) ; l'ancien historique.json sert de secours */
async function chargerHist(){if(histEtat)return;histEtat="charge";
 const lire=async f=>{const r=await fetch(f);if(!r.ok)throw 0;return(await r.json()).actifs||[]};
 const res=await Promise.allSettled(["historique.json","historique-1.json","historique-2.json","historique-3.json"].map(lire));
 HIST={};res.forEach(x=>{if(x.status==="fulfilled")x.value.forEach(a=>{if(a&&typeof a.t==="string")HIST[a.t]=a})});
 histEtat=Object.keys(HIST).length?"ok":"ko";
 if(det)tracerHist();if(det&&PJ.auto&&$("#px")){const a=risqueActuel(det);if(a){PJ.x=Math.min(90,Math.round(a.b20*100));$("#px").value=PJ.x}projection()}Object.keys(BT).forEach(passe);carte();etat()}
/* Décode l'historique : cours = dernier × exp(v/1000), ou v/100 pour le mensuel */
function serie(h,k){const d0=h&&h[k],L=+h?.dernier;if(!d0||!Array.isArray(d0.v)||!L)return[];let c=0;const d={...d0,v:d0.v.map(x=>c+=+x||0)},n=d.v.length,J=864e5;/* valeurs stockées en écarts successifs */
 if(k==="j"){let t=Date.parse(d.debut+"T00:00:00Z");return d.v.map((v,i)=>{if(i)t+=(+d.ecarts[i-1]||1)*J;return[t,L*Math.exp(v/1000)]})}
 if(k==="s"){const f=Date.parse(d.fin+"T00:00:00Z");return d.v.map((v,i)=>[f-(n-1-i)*7*J,L*Math.exp(v/100)])}
 const[y,m]=String(d.fin).split("-").map(Number);return d.v.map((v,i)=>[Math.min(Date.UTC(y,m-1-(n-1-i),28),Date.now()),L*Math.exp(v/100)])}
function tracer(svg,series,fx,fy){const W=svg.clientWidth||600,H=svg.clientHeight||280,m={l:W<520?52:64,r:10,t:10,b:26};
 const all=series.flatMap(s=>s.p);if(all.length<2){svg.innerHTML="";return}
 let x0=Math.min(...all.map(p=>p[0])),x1=Math.max(...all.map(p=>p[0])),y0=Math.min(...all.map(p=>p[1])),y1=Math.max(...all.map(p=>p[1]));
 if(x1===x0)x1=x0+1;const pd=(y1-y0)*.08||Math.abs(y1)*.05||1,pos=y0>=0;y0-=pd;y1+=pd;if(pos&&y0<0)y0=0;
 const X=x=>m.l+(x-x0)/(x1-x0)*(W-m.l-m.r),Y=y=>H-m.b-(y-y0)/(y1-y0)*(H-m.t-m.b);let g="";
 for(let i=0;i<=3;i++){const v=y0+(y1-y0)*i/3;g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${m.l-6}" y="${Y(v)+4}" text-anchor="end" class="tx">${esc(fy(v))}</text>`}
 const nx=W<520?2:4;for(let i=0;i<=nx;i++){const v=x0+(x1-x0)*i/nx;g+=`<text x="${X(v)}" y="${H-6}" text-anchor="${i?i===nx?"end":"middle":"start"}" class="tx">${esc(fx(v))}</text>`}
 svg.innerHTML=g+series.map(s=>`<polyline fill="none" style="stroke:${s.c}" stroke-width="2.2" stroke-linejoin="round"${s.d?' stroke-dasharray="6 4"':""} points="${s.p.map(p=>X(p[0]).toFixed(1)+","+Y(p[1]).toFixed(1)).join(" ")}"/>`).join("")}
const prix=v=>num(v,v<10?2:v<1000?1:0),kEur=v=>Math.abs(v)>=1e6?num(v/1e6,1)+" M€":Math.abs(v)>=1e4?num(v/1e3,0)+" k€":eur(v);
const dateFr=(t,o)=>new Date(t).toLocaleDateString("fr-FR",o);
function tracerHist(){const r=det;if(!r)return;const info=$("#hinfo");
 if(histEtat!=="ok"||!HIST[r.Ticker]){$("#gh").innerHTML="";info.textContent=histEtat==="ko"||histEtat==="ok"?"Historique pas encore disponible pour cet actif.":"Chargement de l’historique…";return}
 const[k,n]=PL[plage],[fx]=conv(r),p=serie(HIST[r.Ticker],k).slice(-n).map(([t,y])=>[t,y*fx]),dc=+r[K.dc]*fx,g=genere?Date.parse(genere+"T00:00:00Z"):0;
 if(dc&&g&&p.length&&g>p[p.length-1][0]+864e5)p.push([g,dc]);
 const court=k==="m"&&n>60?{year:"numeric"}:k==="m"?{month:"short",year:"2-digit"}:{day:"numeric",month:"short"};
 const cr=cmp&&cmp!==r.Ticker?parT(cmp):null,hq=cr&&HIST[cmp]?serie(HIST[cmp],k).slice(-n):[],b100=a=>a.map(([t,y])=>[t,y/a[0][1]*100]);
 if(hq.length>1)tracer($("#gh"),[{p:b100(p),c:"var(--ac)"},{p:b100(hq),c:"var(--wa)"}],t=>dateFr(t,court),y=>num(y,0));else tracer($("#gh"),[{p,c:"var(--ac)"}],t=>dateFr(t,court),prix);
 $("#cmplg").innerHTML=cr?hq.length>1?`<span><i style="background:var(--ac)"></i>${esc(r.Actif)}</span><span><i style="background:var(--wa)"></i>${esc(cr.Actif)}</span><small>Base 100 au début de la période, chacun dans sa devise de cotation.</small>`:`<small>Pas encore d’historique pour ${esc(cr.Actif)}.</small>`:"";
 const v=p.length>1?(p[p.length-1][1]/p[0][1]-1)*100:null,v2=hq.length>1?(hq[hq.length-1][1]/hq[0][1]-1)*100:null;
 const fd=k==="m"?{month:"long",year:"numeric"}:{day:"numeric",month:"short",year:"numeric"};
 info.innerHTML=v==null?"":`Sur ${esc(plage)} : <b class="${v>=0?"up":"dn"}">${sg(v)} %</b> (${k==="m"?"de":"du"} ${esc(dateFr(p[0][0],fd))} ${k==="m"?"à":"au"} ${esc(dateFr(p[p.length-1][0],fd))})${v2!=null?` · ${esc(cr.Actif)} : <b class="${v2>=0?"up":"dn"}">${sg(v2)} %</b>`:""}`;
 const m=serie(HIST[r.Ticker],"m");if(m.length>12){let pic=0,ip=0,dd=0,a=0,b=0;m.forEach(([,x],i)=>{if(x>pic){pic=x;ip=i}if(x/pic-1<dd){dd=x/pic-1;a=ip;b=i}});
  let rec=null;for(let i=b;i<m.length;i++)if(m[i][1]>=m[a][1]){rec=i-a;break}
  $("#hdd").textContent=dd<0?`Plus forte chute (fins de mois, ${Math.round(m.length/12)} dernières années) : ${num(dd*100,0)} %, de ${dateFr(m[a][0],{month:"long",year:"numeric"})} à ${dateFr(m[b][0],{month:"long",year:"numeric"})}. ${rec!=null?`Retour au sommet après environ ${rec} mois.`:"Le sommet d’avant n’a pas encore été retrouvé."}`:""}}
/* Baisse plausible sur 12 mois avec le risque actuel : loi log-normale, volatilité = moitié long terme + moitié actuelle
   (indice de volatilité du marché comparé à sa moyenne d'un an s'il existe, sinon variations des ~22 dernières séances).
   shortcut: la loi normale sous-estime les krachs extrêmes (2008, 2020), remplacer par une loi à queues épaisses si besoin */
function risqueActuel(r){const sl=(+r[K.vol]||0)/100,e=Math.max(-.9,(+r[K.est]||0)/100);if(!sl)return null;
 let f=null,src="";const iv=(ivDe(r.Ticker)||[])[0];
 if(iv&&+iv[1]&&+iv[2]){f=+iv[1]/+iv[2];src=`l’indice ${iv[0]} (${num(iv[1],1)} contre ${num(iv[2],1)} en moyenne sur un an)`}
 else{const j=HIST&&HIST[r.Ticker]?serie(HIST[r.Ticker],"j"):[];if(j.length>10){const x=j.slice(1).map((q,i)=>Math.log(q[1]/j[i][1])),m=x.reduce((a,b)=>a+b,0)/x.length,sd=Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/(x.length-1)*252);f=sd/sl;src=`les variations du dernier mois (${num(sd*100,0)} %/an)`}}
 const s=sl*(.5+.5*Math.min(1.5,Math.max(.75,f??1))),q=z=>Math.max(0,1-Math.exp(Math.log(1+e)-z*s));/* médiane = estimation prudente ; écart actuel/passé borné pour éviter les extrêmes d'un seul mois */
 return{b20:q(1.645),b100:q(2.326),s,src}}
function projection(){const r=det;if(!r)return;
 PJ.v=Math.max(0,+$("#pv").value||0);PJ.m=Math.max(0,+$("#pm").value||0);PJ.n=Math.max(1,Math.min(40,Math.round(+$("#pn").value||10)));PJ.x=Math.max(0,Math.min(90,+$("#px").value||0));
 const V=PJ.v,M=PJ.m,n=PJ.n,X=PJ.x/100,e=(+r[K.est]||0)/100,s=(+r[K.vol]||0)/100,an=new Date().getFullYear();
 $("#pxl").textContent=`Baisse simulée la 1re année : −${num(PJ.x,0)} %`;
 const ra=risqueActuel(r),opt=[ra&&["Risque actuel (1 an sur 20)",ra.b20],ra&&["Crise (1 sur 100)",ra.b100],["Pire baisse passée",Math.abs(+r[K.dd]||0)/100]].filter(Boolean);
 $("#pxb").innerHTML=opt.map(([t,v])=>{const x=Math.min(90,Math.round(v*100));return`<button type="button" data-bx="${x}"${x===PJ.x?' class="on"':""}>${t} : −${x} %</button>`}).join("");
 /* valeur après k ans au rythme t : apport initial capitalisé + versements mensuels capitalisés chaque mois */
 const fv=(k,t,v0=V)=>{if(!k)return v0;const g=Math.max(.01,1+t),i=Math.pow(g,1/12)-1;return v0*Math.pow(g,k)+(i?M*(Math.pow(1+i,12*k)-1)/i:M*12*k)};
 const S=fn=>Array.from({length:n+1},(_,k)=>[an+k,fn(k)]),verse=k=>V+12*M*k;
 /* fourchette qui s'élargit avec le temps : estimation ± volatilité/√années */
 const hi=S(k=>fv(k,e+(k?s/Math.sqrt(k):0))),ce=S(k=>fv(k,e)),lo=S(k=>fv(k,e-(k?s/Math.sqrt(k):0))),vs=S(verse);
 /* baisse : tout ce qui est placé à la fin de la 1re année perd X %, puis rythme normal avec les versements */
 const c1=verse(1)*(1-X),crk=k=>k?(k===1?c1:fv(k-1,e,c1)):V,cr=S(crk);
 tracer($("#gp"),[{p:hi,c:"var(--ok)"},{p:ce,c:"var(--ac)"},{p:lo,c:"var(--wa)"},{p:cr,c:"var(--ko)",d:1},{p:vs,c:"var(--mut)",d:1}],t=>String(Math.round(t)),kEur);
 let ret=null;if(X>0)for(let k=1;k<=60;k++)if(crk(k)>=verse(k)){ret=k;break}
 const L=a=>a[a.length-1][1],T=verse(n);
 $("#pres").innerHTML=`<p style="margin:.6rem 0 .3rem"><small>Total versé en ${n} an${n>1?"s":""} : <b>${eur(T)}</b>${M?` (${eur(V)} au départ + ${eur(M)} par mois)`:""}</small></p>
 <div class="g3">${[["Optimiste",L(hi),e+s/Math.sqrt(n)],["Normal",L(ce),e],["Pessimiste",L(lo),e-s/Math.sqrt(n)]].map(([t,v,x])=>`<div class="k${t==="Normal"?" big":""}"><small>${t} dans ${n} an${n>1?"s":""}</small><b>${eur(v)}</b><small>${sg(x*100)} %/an · ${v>=T?"gain":"perte"} ${eur(Math.abs(v-T))}</small></div>`).join("")}</div>
 <p>Avec une baisse de ${num(PJ.x,0)} % la première année puis le rythme normal : <b>${eur(L(cr))}</b> dans ${n} an${n>1?"s":""}. ${X>0?ret!=null?`Il faudrait environ <b>${ret} an${ret>1?"s":""}</b> pour que la valeur dépasse de nouveau le total versé${M?" (les versements mensuels aident à rattraper la baisse, car ils achètent moins cher)":""}.`:"Avec une estimation centrale aussi faible, la valeur pourrait ne pas retrouver le total versé avant longtemps.":""}</p>
 ${ra?`<p><small>Risque actuel : volatilité retenue ${num(ra.s*100,0)} %/an, moitié celle des années passées (${num(r[K.vol],0)} %), moitié ${ra.src?esc(ra.src):"la même faute de données récentes"}. En moyenne une année sur 20, la baisse sur 12 mois pourrait dépasser −${num(ra.b20*100,0)} %, et une année sur 100 −${num(ra.b100*100,0)} %. Estimation statistique : les vrais krachs peuvent aller plus loin.</small></p>`:""}
 <p><small>Si la pire baisse des 10 dernières années (${num(r[K.dd],0)} %) arrivait d’un coup, un apport de ${eur(V)} deviendrait ${eur(V*(1+(+r[K.dd]||0)/100))}. Montants avant frais, impôts et effet de change. Ce sont des simulations « et si… », pas des prévisions : personne ne sait si ni quand une baisse arrivera.</small></p>`}
function afficherDetail(r){det=r;chargerHist();const w=W[profil],[fc,cur]=conv(r),vf=verif[r.Ticker];
 if(PJ.x==null||PJ.t!==r.Ticker){const a=risqueActuel(r);PJ.x=Math.min(90,Math.round(a?a.b20*100:Math.abs(+r[K.dd]||30)));PJ.t=r.Ticker;PJ.auto=true}
 const D=(l,v,x)=>`<div class="dt"><span>${l}</span><b>${v}</b><small>${x}</small></div>`;
 const parts=[["Rendement/risque",w.rr,gv(r,K.rr)],["Rentabilité",w.re,gv(r,K.re)],["Sécurité (100 − risque)",w.se,100-gv(r,K.ri)],["Popularité",w.po,gv(r,K.po)]];
 $("#detail").innerHTML=`<div class="dhd"><a class="lk" href="#classement" style="background:transparent;padding-left:0">‹ Classement</a><p>${etoile(r.Ticker)}</p></div>
 <h2>${esc(r.Actif)}</h2>
 <p class="sub">${esc(r.Ticker)} · ${esc(r.Groupe)} · risque <b>${esc(r[K.niv])}</b>${r[K.dc]!=null?` · dernier cours <b>${esc(prix(+r[K.dc]*fc))} ${esc(cur)}</b>`:""}${genere?` · données du ${esc(jolie(genere))}`:""}</p>
 ${vf?`<p class="box"><small>Contrôle web : ${ctrl(vf)}</small></p>`:""}
 <div class="g3" style="margin:12px 0">${kk("Score",num(sc(r),0)+" / 100","profil "+({prudent:"prudent",equilibre:"équilibré",dynamique:"dynamique"})[profil])}${kk("Risque",esc(r[K.niv]||"–"),"volatilité "+num(r[K.vol],0)+" %")}${kk("Sur 12 mois",`<span class="${+r[K.p12]>=0?"up":"dn"}">${sg(r[K.p12])} %</span>`,"3 ans : "+sg(r[K.p3a])+" %/an")}</div>
 <div class="box"><h3>Évolution du cours</h3>
 <div class="bar" role="group" aria-label="Période du graphique">${Object.keys(PL).map(k=>`<button data-pl="${k}"${k===plage?' class="on"':""}>${k}</button>`).join("")}</div>
 <div class="fig"><svg id="gh" role="img" aria-label="Graphique du cours"></svg></div><div class="lg" id="cmplg"></div><small id="hinfo"></small><p><small id="hdd"></small></p>
 <div class="cmp"><label for="cmpi">Comparer avec un autre actif</label><input id="cmpi" list="cmpl" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code ou nom, ex. CW8.PA" value="${cmp&&cmp!==r.Ticker?esc(cmp):""}"><datalist id="cmpl">${data.filter(x=>x!==r).map(x=>`<option value="${esc(x.Ticker)}">${esc(x.Actif)}</option>`).join("")}</datalist></div><div id="cmpo"></div></div>
 ${pli("pj","Projection et simulation de baisse","combien pourrait valoir un placement, même après une chute",`<div class="g3"><div><label for="pv">Apport initial (€)</label><input id="pv" type="number" min="0" inputmode="decimal" value="${esc(PJ.v)}"></div><div><label for="pm">Par mois (€)</label><input id="pm" type="number" min="0" inputmode="decimal" value="${esc(PJ.m)}"></div><div><label for="pn">Années</label><input id="pn" type="number" min="1" max="40" inputmode="numeric" value="${esc(PJ.n)}"></div></div>
 <div style="margin-top:8px"><label for="px" id="pxl">Baisse simulée</label><input id="px" type="range" min="0" max="90" step="1" value="${esc(PJ.x)}"><div class="bar" id="pxb" role="group" aria-label="Choisir la baisse simulée"></div></div>
 <div class="fig"><svg id="gp" role="img" aria-label="Projection optimiste, normale, pessimiste et avec baisse"></svg></div>
 <div class="lg"><span><i style="background:var(--ok)"></i>Optimiste</span><span><i style="background:var(--ac)"></i>Normal</span><span><i style="background:var(--wa)"></i>Pessimiste</span><span><i style="background:var(--ko)"></i>Avec la baisse simulée</span><span><i style="background:var(--mut)"></i>Total versé</span></div>
 <div id="pres"></div>`)}
 ${pli("iv","Indicateurs de volatilité","ce que les marchés d’options prévoient sur 30 jours",ivLong(r.Ticker)+`<p><small>Ces indices mesurent l’ampleur des variations que les marchés d’options prévoient pour les 30 prochains jours. Plus ils montent, plus les investisseurs s’attendent à des mouvements forts, souvent à la baisse. Ils ne disent pas dans quel sens le marché va bouger.</small></p>`)}
 ${DOM_DE[r.Ticker]?`<div class="box">${etfSection(r)}</div>`:""}
 ${ficheEntreprise(r)}
 ${pli("all","Toutes les données et leur explication","scores, rendements, volatilité, pire baisse",`${D("Score affiché (profil "+({prudent:"prudent",equilibre:"équilibré",dynamique:"dynamique"})[profil]+")",num(sc(r),0)+" / 100",parts.map(([l,p,v])=>`${l} ${num(v,0)} × ${num(p*100,0)} %`).join(" + ")+". Classement relatif entre les actifs de l’appli, pas une probabilité de gain.")}
 ${D(G("estimation","Estimation prudente"),num(r[K.est])+" %/an","Mélange d’un rendement de référence (7 % pour les actions, 4 % pour l’or, les matières premières et les obligations d’État) et du rendement passé plafonné à 20 %. Plus l’historique est long, plus il compte.")}
 ${D("Scénarios sur 10 ans",num(r[K.bas])+" à "+num(r[K.haut])+" %/an","Estimation ± volatilité/√10. Soit "+eur(r[K.c1])+" · "+eur(r[K.c2])+" · "+eur(r[K.c3])+" pour 10 000 € placés.")}
 ${D("Rendement moyen depuis le début",num(r[K.cg])+" %/an","Croissance annuelle moyenne depuis "+esc(r[K.dep]||"le début des données")+", dividendes réinvestis.")}
 ${D("Performance annualisée 3 ans",num(r[K.p3a])+" %/an","Rythme moyen par an sur les 3 dernières années.")}
 ${D("Performance 12 mois · 6 mois · 1 semaine",num(r[K.p12])+" · "+num(r[K.p6])+" · "+num(r[K.p1s])+" %","Variations récentes. Elles comptent dans la rentabilité (12 mois) et les outsiders (1 semaine).")}
 ${D(G("volatilite","Volatilité"),num(r[K.vol])+" %","Ampleur habituelle des variations sur un an. Avec "+num(r[K.vol],0)+" %, une année à ±"+num(r[K.vol],0)+" % autour de la moyenne est courante.")}
 ${D(G("pire-baisse","Pire baisse (10 ans)"),num(r[K.dd])+" %","Plus forte chute d’un sommet à un creux sur les 10 dernières années.")}
 ${D(G("correlation","Lien avec le marché mondial"),num(r[K.co],2),"1 = bouge comme le MSCI World, 0 = sans lien. Sert au calcul du risque dans le simulateur de portefeuille.")}
 ${D("Score rentabilité",num(r[K.re],0)+" / 100","Estimation prudente 40 %, rendement depuis le début 20 %, 3 ans 20 %, 12 mois 20 %, comparés aux autres actifs.")}
 ${D("Score risque",num(r[K.ri],0)+" / 100 · "+esc(r[K.niv]),"Volatilité et pire baisse, plus 5 points pour un thème ou une matière première, 10 pour une action seule. 100 = très risqué.")}
 ${D("Score rendement/risque",num(r[K.rr],0)+" / 100","Ce que l’actif rapporte pour chaque point de volatilité, comparé aux autres.")}
 ${D("Score popularité",num(r[K.po],0)+" / 100","Volume échangé et taille. Populaire ne veut pas dire bon.")}
 ${r[K.ap]!=null?D("Actualités 7 jours (info)",esc(r[K.ap])+" positives · "+esc(r[K.an])+" négatives","Titres d’articles classés par mots-clés anglais. Information seulement, hors score."):""}`)}
 <p><small>Montants avant frais, impôts et effet de change.</small></p>`;
 $("#detail").querySelectorAll("[data-pl]").forEach(b=>b.onclick=()=>{plage=b.dataset.pl;$("#detail").querySelectorAll("[data-pl]").forEach(x=>x.classList.toggle("on",x===b));tracerHist()});
 ["#pv","#pm","#pn","#px"].forEach(id=>$(id).oninput=projection);
 $("#px").addEventListener("input",()=>PJ.auto=false);
 $("#pxb").onclick=e=>{const b=e.target.closest("[data-bx]");if(!b)return;$("#px").value=b.dataset.bx;PJ.auto=false;projection()};
 $("#cmpi").oninput=e=>{const v=e.target.value.trim().toUpperCase(),x=data.find(y=>y.Ticker.toUpperCase()===v||y.Actif.toUpperCase()===v);if(x&&x!==det)cmp=x.Ticker;else if(!v)cmp=null;else return;tracerHist();comparer()};
 tracerHist();projection();comparer()}
function comparer(){const r=det,o=$("#cmpo");if(!r||!o)return;const c=cmp&&cmp!==r.Ticker?parT(cmp):null;if(!c){o.innerHTML="";return}
 const L=[["Score (ton profil)",x=>num(sc(x),0)+" / 100"],["Niveau de risque",x=>esc(x[K.niv]||"–")],[G("estimation","Estimation prudente"),x=>num(x[K.est])+" %/an"],[G("volatilite","Volatilité"),x=>num(x[K.vol])+" %"],[G("pire-baisse","Pire baisse (10 ans)"),x=>num(x[K.dd])+" %"],["Performance 12 mois",x=>sg(x[K.p12])+" %"],["Performance 3 ans",x=>sg(x[K.p3a])+" %/an"],["Rendement moyen depuis le début",x=>num(x[K.cg])+" %/an"],[G("correlation","Lien avec le marché mondial"),x=>num(x[K.co],2)]];
 o.innerHTML=`<div class="box"><div class="rt ct"><small>Comparaison</small><small>${esc(r.Actif)}</small><small>${esc(c.Actif)}</small></div>${L.map(([l,f])=>`<div class="rt ct"><span>${l}</span><span>${f(r)}</span><span>${f(c)}</span></div>`).join("")}
 <p><small>Comparaison éducative : de meilleurs chiffres passés ne disent pas lequel fera mieux demain.</small></p><a class="lk" href="#${slug(c.Ticker)}">Ouvrir la fiche de ${esc(c.Actif)}</a></div>`}
/* Onglets : l'adresse (#accueil, #classement…) choisit l'onglet ; #actif-<ticker> ouvre la page détaillée */
const ONGLETS=["accueil","classement","mes-portefeuilles","portefeuille","simulateur","aide"];let onglet="accueil",posCl=0;
function route(){const h=decodeURIComponent(location.hash.slice(1)),r=h.startsWith("actif-")?data.find(x=>slug(x.Ticker)===h):null;
 if(!r)onglet=ONGLETS.includes(h)?h:h==="simu"?"simulateur":onglet;
 $("#accueil").hidden=!!r;$("#detail").hidden=!r;
 ONGLETS.forEach(o=>{$("#t-"+o).hidden=o!==onglet});
 document.querySelectorAll(".tabs a").forEach(a=>{const on=!r&&a.dataset.t===onglet;a.classList.toggle("on",on);if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
 document.querySelector("main").dataset.vue=r?"detail":onglet;
 if(r){if(det!==r)afficherDetail(r)}else{det=null;if(onglet==="mes-portefeuilles")rendreMP();if(onglet==="aide"){chargerHist();etat()}}}
const ro=new ResizeObserver(()=>{if(det){tracerHist();projection()}});ro.observe($("#detail"));
window.addEventListener("hashchange",()=>{const avant=det?"detail":onglet;if(avant==="classement")posCl=scrollY;route();const apres=det?"detail":onglet;
 if(avant!==apres)window.scrollTo(0,avant==="detail"&&apres==="classement"?posCl:0)});
/* ---- Générateur de portefeuille-type : règles simples et transparentes ---- */
const GQ={h:"moyen",r:"equilibre",d:"equilibree",t:""};
const ROLE={"CW8.PA":"Cœur : actions de 1 500 grandes entreprises dans le monde","IWDA.AS":"Cœur : actions de 1 500 grandes entreprises dans le monde","EEM":"Actions des pays émergents (Chine, Inde, Brésil…)","IWM":"Petites entreprises américaines","VNQ":"Immobilier (sociétés qui louent des bâtiments)","AGG":"Amortisseur : obligations (prêts à des États et entreprises)","GLD":"Amortisseur : or, souvent stable quand les actions chutent","DBC":"Matières premières (pétrole, métaux, agriculture)","AIQ":"Thème choisi : IA et technologie","GRID":"Thème choisi : réseaux électriques","XLV":"Thème choisi : santé","ICLN":"Thème choisi : énergies propres"};
function genererPf(){
 const actMax={prudent:30,equilibre:60,dynamique:85}[GQ.r],cap={court:20,moyen:60,long:100}[GQ.h],act=Math.min(actMax,cap),def=100-act;
 const p={},add=(t,w)=>{if(w>0)p[t]=(p[t]||0)+w},monde=$("#pea").checked?"CW8.PA":"IWDA.AS";
 const or=Math.min(def,{simple:0,equilibree:5,large:8}[GQ.d]),mp=GQ.d==="large"?Math.min(def-or,4):0;
 add("GLD",or);add("DBC",mp);add("AGG",def-or-mp);
 const th=GQ.t&&act?Math.round(act*(GQ.r==="dynamique"?.12:.06)):0;
 Object.entries({simple:{[monde]:1},equilibree:{[monde]:.8,EEM:.1,IWM:.1},large:{[monde]:.7,EEM:.12,IWM:.1,VNQ:.08}}[GQ.d]).forEach(([t,f])=>add(t,(act-th)*f));
 if(th)add(GQ.t,th);
 /* garde les actifs présents dans les données, ramène à 100 % en nombres entiers */
 const e=Object.entries(p).filter(([t])=>parT(t)),tot=e.reduce((s,[,w])=>s+w,0);if(!tot)return null;
 const x=e.map(([t,w])=>({t,w:w*100/tot,f:Math.floor(w*100/tot)}));let reste=100-x.reduce((s,y)=>s+y.f,0);
 x.slice().sort((a,b)=>(b.w-b.f)-(a.w-a.f)).forEach(y=>{if(reste>0){y.f++;reste--}});
 return{lignes:x.filter(y=>y.f>0).sort((a,b)=>b.f-a.f).map(y=>({t:y.t,w:y.f})),act,def,actMax,cap,th}}
function afficherGen(){const g=genererPf();if(!g){$("#gres").innerHTML="<p><small>Les données réelles ne sont pas encore chargées.</small></p>";return}
 const ans={court:2,moyen:5,long:10}[GQ.h];choisirMode("pct",false);lignes=g.lignes;$("#s3").value=ans;dessinerLignes();
 const raisons=[`Tu acceptes un risque ${({prudent:"faible",equilibre:"moyen",dynamique:"élevé"})[GQ.r]} : jusqu’à ${g.actMax} % en actions. Les actions rapportent le plus sur le long terme, mais peuvent perdre 30 à 50 % lors d’une crise.`,
  g.cap<g.actMax?`Ton horizon est ${GQ.h==="court"?"court":"moyen"} : la part d’actions est limitée à ${g.cap} %, car une forte baisse n’aurait peut-être pas le temps de se rattraper.`:GQ.h==="long"?`Ton horizon laisse le temps de traverser les baisses : pas de limite supplémentaire.`:`Ton horizon autorise jusqu’à ${g.cap} % en actions : c’est ton niveau de risque qui fixe la part.`,
  `${g.def} % vont dans des placements plus calmes (obligations${GQ.d!=="simple"?", or":""}${GQ.d==="large"?", matières premières":""}) pour amortir les chutes.`,
  GQ.d==="simple"?"Diversification simple : un ETF monde suffit déjà à répartir ton argent sur environ 1 500 entreprises.":"Diversification plus large : on ajoute des marchés qui ne bougent pas toujours comme les grandes entreprises mondiales, pour réduire le risque.",
  g.th?`Ton thème reçoit ${g.th} % : une petite part, car un seul thème peut chuter fortement.`:"",
  "Pas d’action individuelle : chaque ligne est un ETF qui détient des dizaines ou des centaines d’entreprises.","Sous chaque ligne : 3 équivalents accessibles en France (code ISIN et éligibilité PEA), du moins cher au plus cher"+($("#pea").checked?", en privilégiant les ETF éligibles au PEA quand il y en a. Les obligations et l’or n’existent pas en version PEA.":".")+" Le détail est dans la page de chaque actif (bouton Développer)."].filter(Boolean);
 $("#gres").innerHTML=`<h3>Ton portefeuille-type</h3>${lignes.map(l=>{const r=parT(l.t);return`<div class="rt" style="grid-template-columns:minmax(0,1fr) 3rem"><span><b>${esc(r.Actif)}</b><br><small>${esc(ROLE[l.t]||r.Groupe)}</small>${etfTries(DOM_DE[l.t],$("#pea").checked).slice(0,3).map(x=>`<br><small>En France : ${esc(x[0])} · ISIN ${esc(x[1])} · ${frais(x[2])} · PEA : ${peaTxt(x[4])}</small>`).join("")}<div class="rb" style="width:${l.w}%"></div></span><span><b>${l.w} %</b></span></div>`}).join("")}
 ${diversif(lignes.map(l=>({r:parT(l.t),w:l.w/100,x:etfChoisi(l)})))}
 <h3>Pourquoi cette répartition</h3><ul>${raisons.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>
 <p><small>Le simulateur (onglet Simuler) est rempli avec ce portefeuille, avec pour chaque ligne le premier ETF proposé ci-dessus et ${ans} ans : change le montant de départ, le versement mensuel les parts ou l’ETF choisi pour voir les scénarios pessimiste, normal et optimiste. Portefeuille-type construit avec des règles générales : il ne tient pas compte de ta situation (épargne de précaution, dettes, impôts). Avant d’investir, garde de l’argent disponible pour les imprévus et renseigne-toi.</small></p>
 <p><a class="lk" href="#simulateur">Voir les scénarios</a></p>`}
document.querySelectorAll("#gen [data-q]").forEach(g=>g.addEventListener("click",e=>{const b=e.target.closest("button[data-v]");if(!b)return;GQ[g.dataset.q]=b.dataset.v;g.querySelectorAll("button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)})}));
document.querySelectorAll("#gen [data-q] button").forEach(b=>b.setAttribute("aria-pressed",b.classList.contains("on")));
$("#gbtn").onclick=()=>{afficherGen();$("#gres").scrollIntoView({behavior:"smooth",block:"start"})};
function majPanneau(){$("#ld").hidden=!(canW||!DB);$("#rz").hidden=!!DB}
/* Applique une liste d'actifs (depuis la base partagée, un fichier ou la mémoire locale) */
/* Garde la source la plus récente (fichier publié, base partagée ou mémoire locale) */
const plusRecent=(a,gen)=>demo||!genere||String(gen)>String(genere)||(String(gen)===String(genere)&&a.length>=data.length);
function appliquer(a,gen,vol){data=a.map(norm);genere=gen;VOL=Array.isArray(vol)?vol:null;demo=false;init()}
function lire(txt){
 const j=JSON.parse(txt),a=Array.isArray(j)?j:versObjets(j);
 if(!Array.isArray(a)||!a.length||a[0][K.rr]===undefined)throw 0;
 return {a,gen:(!Array.isArray(j)&&j.genere_le)||aujourdhui(),vol:Array.isArray(j)?null:j.vol}}
async function charger(txt){
 const m=$("#ms");m.textContent="";
 let p;try{p=lire(txt)}catch(e){m.textContent="Fichier non reconnu : utilise classement_marches.json ou appli.json créé par le script.";return}
 if(DB&&canW){
  if(txt.length>240000){m.textContent="Fichier trop gros pour la base partagée.";return}
  try{await DB.doc("radar/latest").set({genere_le:p.gen,charge_le:new Date().toISOString(),actifs:p.a,...(p.vol?{vol:p.vol}:{})});m.textContent="Données publiées. Tout le monde voit la mise à jour."}
  catch(e){m.textContent="Publication impossible ("+(e&&e.code||"erreur")+"). Réessaie plus tard."}
  return}
 appliquer(p.a,p.gen,p.vol);
 try{localStorage.setItem("rv-data",txt)}catch(e){}
 m.textContent="Données chargées sur cet appareil."}
function demarrerLocal(){
 let t=null;try{t=localStorage.getItem("rv-data")}catch(e){}
 if(t){try{const p=lire(t);return appliquer(p.a,p.gen,p.vol)}catch(e){}}
 data=DEMO.map(norm);demo=true;genere=null;init()}
async function demarrerBase(){
 try{
  const c=window.claude;if(!c||!c.use)return;
  const u=await c.use("user");
  try{canW=!!(u&&await u.canEdit())}catch(e){canW=false}
  DB=await c.use("db");
  if(!DB){canW=false;return majPanneau()}
  majPanneau();mpBase(c);
  loadTimer=setTimeout(()=>{dbMsg="Les données partagées ne répondent pas encore, elles peuvent être périmées.";majSrc()},10000);
  DB.doc("radar/latest").onSnapshot(s=>{
   if(!s.metadata.fromCache){clearTimeout(loadTimer);dbMsg=""}
   const d=s.exists?s.data():null,a=d?versObjets(d):null;
   if(Array.isArray(a)&&a.length&&plusRecent(a,d.genere_le))appliquer(a,d.genere_le,d.vol);
   else if(demo)majSrc()
  },e=>{clearTimeout(loadTimer);dbMsg="Données partagées indisponibles.";majSrc()});
  DB.doc("radar/jour").onSnapshot(s=>afficherJour(s.exists?s.data():null),()=>{});
  DB.doc("radar/avis").onSnapshot(s=>afficherAvis(s.exists?s.data():null),()=>{});
  DB.doc("radar/verif").onSnapshot(s=>{const d=s.exists?s.data():null;verif={};verifDate="";
   if(d&&Array.isArray(d.items)){verifDate=String(d.date||"").slice(0,10);d.items.forEach(i=>{if(i&&typeof i.ticker==="string"&&LV[i.statut])verif[i.ticker]=i})}
   majSrc();outsiders();afficherEvo();render()},()=>{});
 }catch(e){DB=null;canW=false;majPanneau()}}
document.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{profil=b.dataset.p;page=0;document.querySelectorAll("[data-p]").forEach(x=>x.classList.toggle("on",x===b));$("#hint").textContent=HINT[profil];afficherEvo();render();if(det)afficherDetail(det)});
$("#gr").onchange=e=>{groupe=e.target.value;page=0;render()};
$("#q").oninput=()=>{page=0;render()};
$("#fpea").onchange=()=>{page=0;render()};
$("#mo").value=monnaie;$("#mo").onchange=e=>{monnaie=e.target.value;try{localStorage.setItem("rv-mo",monnaie)}catch(x){}render();if(det)afficherDetail(det)};
$("#pg").onclick=e=>{const b=e.target.closest("[data-pg]");if(!b||b.disabled)return;page=+b.dataset.pg;render();$("#pgi").scrollIntoView({behavior:"smooth",block:"start"})};
$("#pf").addEventListener("input",e=>{const i=+e.target.dataset.i,k=e.target.dataset.k;if(!lignes[i])return;
 if(k==="t"){lignes[i].t=e.target.value;delete lignes[i].e;dessinerLignes();$("#a"+i).focus();return}
 if(k==="e"){lignes[i].e=e.target.value;$("#ei"+i).innerHTML=infoEtf(etfChoisi(lignes[i]))}else lignes[i].w=e.target.value;calcPf()});
$("#pf").addEventListener("click",e=>{const b=e.target.closest("[data-x]");if(!b)return;lignes.splice(+b.dataset.x,1);dessinerLignes()});
$("#add").onclick=()=>{const libre=data.find(r=>!lignes.some(l=>l.t===r.Ticker));if(libre){lignes.push({t:libre.Ticker,w:0});dessinerLignes();$("#w"+(lignes.length-1)).focus()}};
["#s1","#s2","#s3"].forEach(s=>$(s).oninput=calcPf);
document.querySelectorAll("#md button").forEach(b=>b.onclick=()=>{choisirMode(b.dataset.m,true);dessinerLignes()});
$("#fi").onchange=e=>{const f=e.target.files[0];if(f)f.text().then(charger)};
$("#pb").onclick=()=>charger($("#pt").value);
$("#rz").onclick=()=>{try{localStorage.removeItem("rv-data")}catch(e){}demarrerLocal()};
async function demarrerFichier(){try{const x=await fetch("appli.json",{cache:"no-store"});if(!x.ok)return;const p=lire(await x.text());if(plusRecent(p.a,p.gen))appliquer(p.a,p.gen,p.vol)}catch(e){}}
/* ---- Glossaire (info-bulles « mot souligné en pointillés »), quiz et état des données ---- */
$("#glol").innerHTML=Object.values(GLOS).sort((a,b)=>a[0].localeCompare(b[0],"fr")).map(([t,d])=>`<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join("");
document.addEventListener("click",e=>{const b=e.target.closest(".gt");if(!b)return;e.preventDefault();const g=GLOS[b.dataset.g];if(!g)return;$("#gpt").textContent=g[0];$("#gpd").textContent=g[1];$("#gpop").showModal()});
$("#gpx").onclick=()=>$("#gpop").close();
$("#gpop").addEventListener("click",e=>{if(e.target===e.currentTarget)$("#gpop").close()});
$("#gpa").onclick=()=>{$("#gpop").close();$("#glo").open=true;setTimeout(()=>$("#glo").scrollIntoView({block:"start"}),50)};
let QZ={i:0,s:0,r:null};
function quiz(){const o=$("#quiz"),Q=QUIZ[QZ.i];
 if(!Q){o.innerHTML=`<p><b>Score : ${QZ.s} / ${QUIZ.length}</b></p><p><small>${QZ.s>=QUIZ.length-2?"Bravo, tu maîtrises les bases.":"Relis le glossaire puis retente : chaque notion aide à éviter des erreurs coûteuses."}</small></p><button class="pri" id="qzr">Recommencer</button>`;$("#qzr").onclick=()=>{QZ={i:0,s:0,r:null};quiz();$("#quiz [data-k]").focus()};return}
 o.innerHTML=`<p><small>Question ${QZ.i+1} sur ${QUIZ.length}</small></p><p><b>${esc(Q[0])}</b></p><div class="qz">${Q[1].map((t,k)=>`<button data-k="${k}"${QZ.r!=null?" disabled":""} class="${QZ.r!=null&&k===Q[2]?"bon":QZ.r===k?"faux":""}">${esc(t)}</button>`).join("")}</div>`+
  (QZ.r!=null?`<p><b class="${QZ.r===Q[2]?"up":"dn"}">${QZ.r===Q[2]?"Bonne réponse.":"Pas tout à fait."}</b> ${esc(Q[3])}</p><button class="pri" id="qzn">${QZ.i+1<QUIZ.length?"Question suivante":"Voir mon score"}</button>`:"");
 o.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{QZ.r=+b.dataset.k;if(QZ.r===Q[2])QZ.s++;quiz();$("#qzn").focus()});
 const nx=$("#qzn");if(nx)nx.onclick=()=>{QZ.i++;QZ.r=null;quiz();const f=$("#quiz [data-k]");if(f)f.focus()}}
quiz();
majPanneau();demarrerLocal();demarrerFichier();demarrerBase();chargerCours();chargerMens();
}
