"""Données mensuelles des actions suivies : chiffres clés, dividendes, dates de résultats et avis des analystes.

Source : Yahoo Finance via yfinance (fiche .info de chaque action). Lancé le 1er de chaque mois par
.github/workflows/mensuel.yml. Écrit data/mensuel.json :
  {"maj": "AAAA-MM-JJ", "cols": [...], "rows": {
  "MC.PA": [...],
  ...}}
La 1re ligne contient "maj" pour que la tâche de 8 h voie sans tout relire si le fichier a changé.
"""
import datetime as dt
import json
import math
import time

import yfinance as yf

import scanner_marches_v7 as sc

COLS = ["per", "rdt", "exdiv", "paie", "res", "crois", "marge", "reco", "recm", "nb", "obj", "objb", "objh"]
SOUS_UNITES = ("GBp", "GBX", "ZAc", "ILA")  # cours en pence ou en cents


def _n(x, f=1.0, d=1):
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(x) or math.isinf(x) else round(x * f, d)


def _date(ts):
    try:
        return dt.datetime.fromtimestamp(int(ts), dt.timezone.utc).strftime("%Y-%m-%d") if ts else None
    except (TypeError, ValueError, OSError, OverflowError):
        return None


def ligne(i):
    """Transforme la fiche .info de yfinance en une ligne (valeur absente ou douteuse = None)."""
    prix = _n(i.get("currentPrice") or i.get("regularMarketPrice"), 1, 4)
    div = _n(i.get("dividendRate") or i.get("trailingAnnualDividendRate"), 1, 4)
    rdt = div / prix * 100 if div and prix else None
    if i.get("currency") in SOUS_UNITES:  # dividende en livres ou rands, cours en pence ou cents : Yahoo se trompe d'un facteur 100
        rdt = _n(i.get("trailingAnnualDividendYield"), 100, 4)
        rdt = rdt * 100 if rdt is not None and rdt < 0.25 else rdt
    rdt = round(rdt, 2) if rdt is not None and 0 < rdt <= 25 else None
    per = _n(i.get("trailingPE"))
    nb = i.get("numberOfAnalystOpinions")
    reco = i.get("recommendationKey")
    return [
        per if per is not None and 0 < per < 1000 else None,
        rdt,
        _date(i.get("exDividendDate")),
        _date(i.get("dividendDate")),
        _date(i.get("earningsTimestamp") or i.get("earningsTimestampStart")),
        _n(i.get("revenueGrowth"), 100),
        _n(i.get("profitMargins"), 100),
        reco if isinstance(reco, str) and reco != "none" else None,
        _n(i.get("recommendationMean"), 1, 2),
        int(nb) if isinstance(nb, (int, float)) and nb > 0 else None,
        _n(i.get("targetMeanPrice"), 1, 2),
        _n(i.get("targetLowPrice"), 1, 2),
        _n(i.get("targetHighPrice"), 1, 2),
    ]


def main():
    actions = sorted(t for t, (_, cat) in sc.UNIVERS.items() if cat.startswith("Actions"))
    rows, ko = {}, []
    for t in actions:
        try:
            rows[t] = ligne(yf.Ticker(t).info or {})
        except Exception as e:  # une action introuvable ne doit pas bloquer les autres
            ko.append(f"{t} ({type(e).__name__})")
        time.sleep(0.4)  # ménage Yahoo (≈ 500 demandes)
    rows = {t: v for t, v in rows.items() if any(x is not None for x in v)}
    print(f"{len(rows)} actions sur {len(actions)} avec des données ; échecs : {len(ko)}", *ko[:20], sep="\n  ")
    assert len(rows) >= 0.7 * len(actions), "trop peu de données : fichier non écrit"
    with open("data/mensuel.json", "w", encoding="utf-8") as f:
        f.write('{"maj":"%s","cols":%s,"rows":{\n' % (dt.date.today().isoformat(), json.dumps(COLS)))
        f.write(",\n".join(f"{json.dumps(t)}:{json.dumps(v, ensure_ascii=False)}" for t, v in rows.items()))
        f.write("\n}}\n")


if __name__ == "__main__":
    main()
