"""Test hors ligne de mensuel.ligne (fiches Yahoo simulées)."""
from mensuel import COLS, ligne

L = dict(zip(COLS, ligne({
    "currentPrice": 600, "dividendRate": 13, "trailingPE": 25.123, "exDividendDate": 1767225600,
    "earningsTimestamp": 1769904000, "revenueGrowth": -0.021, "profitMargins": 0.153,
    "recommendationKey": "buy", "recommendationMean": 2.1, "numberOfAnalystOpinions": 27,
    "targetMeanPrice": 680.5, "targetLowPrice": 520, "targetHighPrice": 820, "currency": "EUR"})))
assert L["per"] == 25.1 and L["rdt"] == 2.17 and L["exdiv"] == "2026-01-01" and L["res"] == "2026-02-01", L
assert L["crois"] == -2.1 and L["marge"] == 15.3 and L["reco"] == "buy" and L["nb"] == 27 and L["obj"] == 680.5, L

# cours en pence : rendement repris de Yahoo, pas recalculé avec un dividende peut-être en livres
assert dict(zip(COLS, ligne({"currentPrice": 2500, "dividendRate": 0.7, "trailingAnnualDividendYield": 0.028, "currency": "GBp"})))["rdt"] == 2.8
assert dict(zip(COLS, ligne({"currentPrice": 2500, "trailingAnnualDividendYield": 0.0004, "currency": "GBp"})))["rdt"] == 4.0
# valeurs absentes, aberrantes ou textes : None, jamais d'erreur
v = ligne({"trailingPE": "Infinity", "dividendRate": 9, "currentPrice": 10, "numberOfAnalystOpinions": 0, "recommendationKey": "none"})
assert v == [None] * len(COLS), v
assert ligne({}) == [None] * len(COLS)
print("test_mensuel OK")
