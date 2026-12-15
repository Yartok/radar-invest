# Test hors ligne : données simulées à la place de Yahoo
import sys, json, os, tempfile
sys.path.insert(0, "/home/claude/radar-invest")
import numpy as np, pandas as pd
import scanner_marches_v7 as sc

rng = np.random.default_rng(0)
dates = pd.bdate_range("2012-01-02", "2026-12-03")
tick = list(sc.UNIVERS)
f = rng.normal(0.0003, 0.01, len(dates))
prix = pd.DataFrame({t: 100*np.exp(np.cumsum(f*rng.uniform(0, 1.5) + rng.normal(0, 0.01, len(dates)))) for t in tick}, index=dates)
prix.loc[:"2024-01-10", "IBIT"] = np.nan   # historique court
vol = pd.DataFrame(rng.uniform(1e5, 1e7, prix.shape), index=dates, columns=tick)
sc.lire_actualites = lambda t: {"total": 2, "positifs": 1, "negatifs": 1, "neutres": 0}
sc.lire_taille = lambda t: 1e9

df = sc.calculer_scores(sc.calculer_indicateurs(prix, vol))
assert len(df) == 78, len(df)
assert abs(df.loc["URTH", "Corrélation monde"] - 1) < 1e-9
assert df["Corrélation monde"].between(-1, 1).all()
d = tempfile.mkdtemp()
sc.exporter_appli(df, os.path.join(d, "appli.json"))
sc.exporter_json(df, os.path.join(d, "full.json"))
sc.sauvegarder_excel(df, os.path.join(d, "x.xlsx"))
j = json.load(open(os.path.join(d, "appli.json")))
assert j["cols"] == sc.COLONNES_APPLI and len(j["rows"]) == 78
assert all(len(r) == len(j["cols"]) for r in j["rows"])
print("OK", len(open(os.path.join(d, "appli.json")).read()), "car.", j["rows"][0][:4])
json.dump(j, open("/home/claude/tests/appli_test.json", "w"), ensure_ascii=False)
