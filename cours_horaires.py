"""Relève le dernier cours de chaque actif (retard Yahoo d'environ 15 min) et écrit data/cours.json.
Lancé chaque heure en semaine par GitHub Actions ; l'appli s'en sert pour « Mes avoirs »."""
import datetime, json, math, os
import yfinance as yf
import scanner_marches_v7 as sc

def releve(tickers):
    brut = yf.download(tickers, period="5d", interval="1d", auto_adjust=False, progress=False, threads=False)
    close = brut["Close"]
    cours = {}
    for t in tickers:
        if t not in close:
            continue
        s = close[t].dropna()
        if len(s) and math.isfinite(float(s.iloc[-1])) and float(s.iloc[-1]) > 0:
            cours[t] = [float(f"{float(s.iloc[-1]):.6g}"), s.index[-1].strftime("%Y-%m-%d")]
    return cours

if __name__ == "__main__":
    tickers = list(sc.UNIVERS)
    cours = releve(tickers)
    print(f"{len(cours)} cours relevés sur {len(tickers)}")
    assert len(cours) > 0.9 * len(tickers), "trop de cours manquants"
    os.makedirs("data", exist_ok=True)
    maj = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    with open("data/cours.json", "w", encoding="utf-8") as f:
        # une ligne par actif, pour pouvoir être relu par morceaux
        f.write('{"maj":"%s","cours":{\n%s\n}}\n' % (maj, ",\n".join(f"{json.dumps(t)}:{json.dumps(v)}" for t, v in cours.items())))
