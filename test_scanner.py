# Test hors ligne : données simulées à la place de Yahoo
import sys, json, os, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, pandas as pd
import scanner_marches_v7 as sc

rng = np.random.default_rng(0)
dates = pd.bdate_range("2012-01-02", "2026-12-03")
tick = list(sc.UNIVERS)
f = rng.normal(0.0003, 0.01, len(dates))
prix = pd.DataFrame({t: 100*np.exp(np.cumsum(f*rng.uniform(0, 1.5) + rng.normal(0, 0.01, len(dates)))) for t in tick}, index=dates)
prix.loc[:"2024-01-10", "IBIT"] = np.nan   # historique court
prix[sc.REFERENCE_MONDE] = prix["SPY"]  # référence monde téléchargée à part, non affichée
vol = pd.DataFrame(rng.uniform(1e5, 1e7, prix.shape), index=dates, columns=prix.columns)
sc.lire_actualites = lambda t: {"total": 2, "positifs": 1, "negatifs": 1, "neutres": 0}
sc.lire_taille = lambda t: (1e9, "USD")

df = sc.calculer_scores(sc.calculer_indicateurs(prix, vol))
assert len(df) == len(tick) == 583, len(df)
assert df["Groupe"].nunique() == 8, sorted(df["Groupe"].unique())  # 8 catégories affichées
assert df.loc["GLD", "Groupe"] == df.loc["SLV", "Groupe"] and df.loc["TLT", "Groupe"] == "Obligations"
assert sc.AJUSTEMENT_RISQUE[sc.NATURE["NVDA"]] == 10 and sc.AJUSTEMENT_RISQUE[sc.NATURE["SMH"]] == 5  # risque inchangé
assert abs(df.loc["SPY", "Corrélation monde"] - 1) < 1e-9 and "URTH" not in df.index
assert df["Corrélation monde"].between(-1, 1).all()
d = tempfile.mkdtemp()
sc.exporter_appli(df, os.path.join(d, "appli.json"))
sc.exporter_json(df, os.path.join(d, "full.json"))
sc.sauvegarder_excel(df, os.path.join(d, "x.xlsx"))
j = json.load(open(os.path.join(d, "appli.json")))
assert j["cols"] == sc.COLONNES_APPLI + ["Veille"] and len(j["rows"]) == 583
# veille : lue dans l'ancien fichier, ou recopiée s'il est déjà du jour
j["genere_le"] = "2000-01-01"
json.dump(j, open(os.path.join(d, "hier.json"), "w"))
v = sc.scores_veille(os.path.join(d, "hier.json"))
assert len(v) == 583 and len(v["SPY"]) == 4
assert sc.scores_veille(os.path.join(d, "absent.json")) == {}
vraie, sc.scores_veille = sc.scores_veille, lambda: v
sc.exporter_appli(df, os.path.join(d, "auj.json"))
sc.scores_veille = vraie
j2 = json.load(open(os.path.join(d, "auj.json")))
assert len(j2["rows"][0][-1]) == 4
# relancé le même jour : la veille est recopiée telle quelle
assert sc.scores_veille(os.path.join(d, "auj.json")) == v
assert all(len(r) == len(j["cols"]) for r in j["rows"])
sc.exporter_historique(prix, os.path.join(d, "historique.json"))
h = json.load(open(os.path.join(d, "historique.json")))
a0 = h["actifs"][0]
assert len(h["actifs"]) == 583 and sum(a0["j"]["v"]) == 0 and len(a0["j"]["ecarts"]) == len(a0["j"]["v"]) - 1
# le décodage redonne les cours : dernier * exp(v/1000)
x = prix[a0["t"]].dropna()
assert abs(a0["dernier"] * np.exp(a0["s"]["v"][0] / 100) / x.resample("W-FRI").last().dropna().iloc[-52] - 1) < 0.006
assert sum(a0["m"]["v"]) == 0
parts = [json.load(open(os.path.join(d, f"historique-{k}.json")))["actifs"] for k in (1, 2, 3)]
assert sum(len(x) for x in parts) == 583 and {a["t"] for x in parts for a in x} == {a["t"] for a in h["actifs"]}  # différences successives : la somme revient au dernier cours
assert j["cols"][-4:-1] == ["Dernier cours", "Devise", "Taux USD"] and isinstance(j["rows"][0][-5], str)
assert j["rows"][0][-2] == 1.0  # devise USD : taux 1
assert open(os.path.join(d, "appli.json")).read().count("\n") >= 583  # une ligne par actif
assert sc.taux_usd(["USD"]) == {"USD": 1.0}
print("historique", os.path.getsize(os.path.join(d, "historique.json")), "octets")
# indices de volatilité : résumé correct, indice absent ou trop court ignoré
idx = pd.bdate_range("2025-01-01", periods=300)
v = sc.resumer_volatilite({"^VIX": pd.Series(np.r_[np.full(299, 20.0), 30.0], index=idx), "^OVX": pd.Series([30.0] * 50)})
assert v == [["VIX", 30.0, 20.0, 100, 10.0, sc.INDICES_VOLATILITE["^VIX"][1]]], v
assert all(t in sc.UNIVERS for _, (_, a) in sc.INDICES_VOLATILITE.items() for t in a)
print("OK", len(open(os.path.join(d, "appli.json")).read()), "car.", j["rows"][0][:4])
