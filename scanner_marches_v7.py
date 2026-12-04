# Scanner de marchés long terme - version 7 (environ 80 actifs + export pour l'appli Radar Invest)
# Pour chaque marché, ETF ou action, calcule :
#   - un score de rentabilité, un score de risque, un score rendement/risque,
#   - un score de popularité (volume et taille) et un score d'actualités (information seulement),
#   - un SCORE TOTAL (sans les actualités) qui permet un classement global.
#
# ATTENTION : ce sont des scores calculés avec une méthode simple et transparente
# (voir l'onglet "Méthode" du fichier Excel). Ce ne sont PAS des prévisions fiables,
# ni un conseil en investissement.
#
# Dans Google Colab, si besoin, lance d'abord dans une cellule : !pip install yfinance

import datetime
import json
import re

import numpy as np
import pandas as pd
import yfinance as yf

# ---------------------------------------------------------------------------
# 1) L'univers à analyser (tu peux ajouter/retirer des lignes : "TICKER": "Nom")
# ---------------------------------------------------------------------------
GROUPES = {
    "Marchés de base": {
        "URTH": "MSCI World (iShares, en USD)",
        "IWDA.AS": "MSCI World (iShares UCITS, en EUR)",
        "CW8.PA": "MSCI World (Amundi, éligible PEA)",
        "VT": "Actions du monde entier (Vanguard)",
        "SPY": "Actions USA (S&P 500)",
        "VTI": "Actions USA (marché total)",
        "QQQ": "Tech USA (Nasdaq 100)",
        "IWM": "Petites capitalisations USA",
        "GLD": "Or",
        "TLT": "Obligations USA long terme",
    },
    "Pays et régions": {
        "VGK": "Actions Europe",
        "VEA": "Pays développés hors USA",
        "EWQ": "Actions France",
        "EWG": "Actions Allemagne",
        "EWU": "Actions Royaume-Uni",
        "EWJ": "Actions Japon",
        "INDA": "Actions Inde",
        "MCHI": "Actions Chine",
        "EWT": "Actions Taïwan",
        "EWY": "Actions Corée du Sud",
        "EWZ": "Actions Brésil",
        "EEM": "Marchés émergents",
    },
    "Obligations et diversifiants": {
        "AGG": "Obligations USA (marché global)",
        "IEF": "Obligations d'État USA 7-10 ans",
        "LQD": "Obligations d'entreprises (bonne qualité)",
        "HYG": "Obligations d'entreprises à haut rendement",
        "VNQ": "Immobilier coté USA",
        "IBIT": "Bitcoin (ETF iShares)",
    },
    "Matières premières": {
        "USO": "Pétrole WTI",
        "BNO": "Pétrole Brent",
        "UNG": "Gaz naturel",
        "WEAT": "Blé",
        "CORN": "Maïs",
        "SOYB": "Soja",
        "DBA": "Agriculture diversifiée",
        "CPER": "Cuivre",
        "SLV": "Argent (métal)",
        "PPLT": "Platine",
        "DBC": "Matières premières diversifiées",
    },
    "Secteurs et dividendes": {
        "XLK": "Technologie USA",
        "XLV": "Santé USA",
        "XLF": "Finance USA",
        "XLE": "Énergie USA",
        "XLU": "Services publics USA (électricité, eau)",
        "XLP": "Consommation de base USA",
        "SCHD": "Dividendes de qualité USA",
    },
    "ETF thématiques croissance": {
        "SMH": "Semi-conducteurs (IA)",
        "AIQ": "Intelligence artificielle et tech",
        "BOTZ": "Robotique et intelligence artificielle",
        "IGV": "Logiciels",
        "CIBR": "Cybersécurité",
        "GRID": "Infrastructures électriques",
        "URA": "Uranium et nucléaire",
        "ICLN": "Énergies propres",
        "COPX": "Mines de cuivre",
        "REMX": "Terres rares et métaux critiques",
        "XBI": "Biotechnologies",
        "ITA": "Défense et aéronautique USA",
    },
    "Actions individuelles": {
        "NVDA": "Nvidia (puces IA)",
        "AMD": "AMD (puces IA)",
        "TSM": "TSMC (fabricant de puces)",
        "ASML": "ASML (machines pour puces)",
        "AVGO": "Broadcom (puces et réseaux IA)",
        "MSFT": "Microsoft (cloud et IA)",
        "GOOGL": "Alphabet (Google)",
        "AMZN": "Amazon (e-commerce et cloud)",
        "META": "Meta (Facebook, Instagram)",
        "ORCL": "Oracle (cloud et data centers)",
        "PLTR": "Palantir (logiciels d'IA)",
        "AAPL": "Apple",
        "TSLA": "Tesla (voitures électriques, robots)",
        "BRK-B": "Berkshire Hathaway (holding diversifiée)",
        "VRT": "Vertiv (énergie des data centers)",
        "CEG": "Constellation Energy (nucléaire, électricité)",
        "CRWD": "CrowdStrike (cybersécurité)",
        "PANW": "Palo Alto Networks (cybersécurité)",
        "LLY": "Eli Lilly (traitements obésité)",
        "NVO": "Novo Nordisk (traitements obésité)",
    },
}

UNIVERS = {}
for groupe, actifs in GROUPES.items():
    for ticker, nom in actifs.items():
        UNIVERS[ticker] = (nom, groupe)

# Rendement long terme "normal" supposé (% par an) : point de départ de l'estimation.
RENDEMENT_REFERENCE = {"GLD": 4.0, "SLV": 4.0, "DBC": 4.0, "TLT": 4.0, "IEF": 4.0,
                       "AGG": 4.0, "LQD": 4.5, "HYG": 5.0,
                       "USO": 4.0, "BNO": 4.0, "UNG": 4.0, "WEAT": 4.0, "CORN": 4.0,
                       "SOYB": 4.0, "DBA": 4.0, "CPER": 4.0, "PPLT": 4.0}
RENDEMENT_REFERENCE_DEFAUT = 7.0

# Points de risque ajoutés pour le manque de diversification
# (une seule entreprise ou un seul thème = risque plus concentré).
AJUSTEMENT_RISQUE = {
    "Marchés de base": 0,
    "Pays et régions": 0,
    "Obligations et diversifiants": 0,
    "Matières premières": 5,
    "Secteurs et dividendes": 0,
    "ETF thématiques croissance": 5,
    "Actions individuelles": 10,
}

# Indices de volatilité (« indices de la peur ») et les actifs qu'ils mesurent directement.
# Un indice qui n'est plus publié par Yahoo est ignoré sans erreur.
INDICES_VOLATILITE = {
    "^VIX": ("VIX", ["SPY", "VTI", "URTH", "IWDA.AS", "CW8.PA", "VT"]),
    "^VXN": ("VXN", ["QQQ"]),
    "^RVX": ("RVX", ["IWM"]),
    "^V2TX": ("VSTOXX", ["VGK", "EWG", "EWQ"]),
    "^VXEEM": ("VXEEM", ["EEM"]),
    "^VXEWZ": ("VXEWZ", ["EWZ"]),
    "^VXFXI": ("VXFXI", ["MCHI"]),
    "^INDIAVIX": ("India VIX", ["INDA"]),
    "^GVZ": ("GVZ", ["GLD"]),
    "^VXSLV": ("VXSLV", ["SLV"]),
    "^OVX": ("OVX", ["USO", "BNO"]),
    "^MOVE": ("MOVE", ["TLT", "IEF", "AGG", "LQD"]),
    "^VXTLT": ("VXTLT", ["TLT"]),
    "^VXAPL": ("VXAPL", ["AAPL"]),
    "^VXAZN": ("VXAZN", ["AMZN"]),
    "^VXGOG": ("VXGOG", ["GOOGL"]),
}

# Poids du SCORE TOTAL (la somme fait 1.0). Modifie-les selon ce qui compte pour toi.
# Les actualités ne font PAS partie du score total (colonnes d'information seulement).
POIDS_TOTAL = {
    "rendement_risque": 0.30,   # rentabilité obtenue par unité de risque
    "rentabilite": 0.30,        # rendements passés et estimation prudente
    "securite": 0.30,           # 100 - score de risque
    "popularite": 0.10,         # liquidité et taille
}

# Actualités : on regarde les articles des JOURS_ACTUALITES derniers jours et on classe
# chacun en positif / négatif / neutre du point de vue d'un investisseur (mots-clés anglais).
JOURS_ACTUALITES = 7

MOTS_POSITIFS = ["surge", "soar", "rally", "jump", "climb", "rise", "rising", "gain",
                 "beat", "upgrade", "record", "growth", "strong", "boom", "recovery",
                 "profit", "outperform", "bullish", "raise", "expand", "approval",
                 "breakthrough", "partnership", "win"]
MOTS_NEGATIFS = ["fall", "drop", "plunge", "slump", "crash", "decline", "loss", "lose",
                 "miss", "downgrade", "weak", "recession", "fear", "lawsuit", "probe",
                 "investigation", "recall", "layoff", "warn", "bearish", "selloff",
                 "sell-off", "tumble", "slide", "tariff", "ban", "crisis", "bankruptcy",
                 "fraud", "concern", "war"]


# ---------------------------------------------------------------------------
# 2) Données
# ---------------------------------------------------------------------------
def telecharger_donnees():
    # threads=False : en parallèle, le cache de yfinance peut se bloquer ("database is locked")
    brut = yf.download(list(UNIVERS), period="max", auto_adjust=True, progress=False, threads=False)
    prix = brut["Close"].ffill().dropna(how="all")
    volumes = brut["Volume"]
    return prix, volumes


def _compter_mots(texte, mots):
    """Nombre de mots-clés présents (mots entiers, avec pluriel/conjugaison simple)."""
    return sum(bool(re.search(r"\b" + re.escape(m) + r"(s|es|ed|ing)?\b", texte)) for m in mots)


def _date_article(article):
    """Date de publication (UTC) de l'article, ou None si introuvable."""
    try:
        if article.get("providerPublishTime"):
            return pd.to_datetime(article["providerPublishTime"], unit="s", utc=True)
        publication = (article.get("content") or {}).get("pubDate")
        if publication:
            return pd.to_datetime(publication, utc=True)
    except Exception:
        pass
    return None


def _texte_article(article):
    contenu = article.get("content") or {}
    morceaux = [article.get("title"), contenu.get("title"),
                contenu.get("summary"), article.get("summary")]
    return " ".join(m for m in morceaux if m).lower()


def lire_actualites(ticker):
    """Classe les articles de la dernière semaine en positifs / négatifs / neutres."""
    resultat = {"total": 0, "positifs": 0, "negatifs": 0, "neutres": 0}
    try:
        articles = yf.Ticker(ticker).news or []
    except Exception:
        return resultat
    limite = pd.Timestamp.now(tz="UTC") - pd.Timedelta(days=JOURS_ACTUALITES)
    for article in articles:
        date = _date_article(article)
        if date is not None and date < limite:
            continue  # trop ancien
        texte = _texte_article(article)
        positifs = _compter_mots(texte, MOTS_POSITIFS)
        negatifs = _compter_mots(texte, MOTS_NEGATIFS)
        resultat["total"] += 1
        if positifs > negatifs:
            resultat["positifs"] += 1
        elif negatifs > positifs:
            resultat["negatifs"] += 1
        else:
            resultat["neutres"] += 1
    return resultat


def lire_taille(ticker):
    """Capitalisation (actions) ou encours (ETF) en dollars, si disponible."""
    try:
        info = yf.Ticker(ticker).info or {}
        taille = info.get("marketCap") or info.get("totalAssets")
        return float(taille) if taille else np.nan
    except Exception:
        return np.nan


# ---------------------------------------------------------------------------
# 3) Indicateurs bruts
# ---------------------------------------------------------------------------
def calculer_indicateurs(prix, volumes):
    lignes = []
    # Rendements hebdomadaires sur 5 ans (hebdo : évite les décalages d'horaires entre bourses)
    hebdo = prix.resample("W-FRI").last().pct_change(fill_method=None).iloc[-260:]
    for t in prix.columns:
        s = prix[t].dropna()
        if t not in UNIVERS or len(s) < 260:
            continue
        nom, groupe = UNIVERS[t]
        rendements = s.pct_change().dropna()

        # Rendement moyen annuel depuis le début des données
        annees = (s.index[-1] - s.index[0]).days / 365.25
        cagr_debut = ((s.iloc[-1] / s.iloc[0]) ** (1 / annees) - 1) * 100

        # Performance annualisée sur 3 ans (ou moins si l'historique est court)
        annees3 = min(3, len(s) / 252)
        n3 = int(252 * annees3)
        cagr_3ans = ((s.iloc[-1] / s.iloc[-n3]) ** (1 / annees3) - 1) * 100

        # Risque : volatilité et pire baisse (sur 10 ans max, pour comparer ce qui est comparable)
        volatilite = rendements.std() * np.sqrt(252) * 100
        s10 = s.iloc[-2520:]
        pire_baisse = (s10 / s10.cummax() - 1).min() * 100  # négatif

        # Estimation prudente du rendement annuel futur (mélange référence + historique)
        reference = RENDEMENT_REFERENCE.get(t, RENDEMENT_REFERENCE_DEFAUT)
        poids_histoire = min(annees / 20, 1) * 0.5
        estimation = poids_histoire * min(cagr_debut, 20) + (1 - poids_histoire) * reference
        marge = volatilite / np.sqrt(10)
        bas, haut = estimation - marge, estimation + marge
        capital = lambda r: 10000 * (1 + r / 100) ** 10

        # Popularité : volume échangé en dollars (3 derniers mois), articles, taille
        try:
            v = volumes[t].dropna().iloc[-63:].mean() * s.iloc[-63:].mean()
        except Exception:
            v = np.nan
        actus = lire_actualites(t)

        lignes.append({
            "Ticker": t,
            "Groupe": groupe,
            "Actif": nom,
            "Données depuis": s.index[0].date(),
            "Dernier cours": s.iloc[-1],
            "Rendement annuel moyen depuis le début %": cagr_debut,
            "Perf 12 mois %": (s.iloc[-1] / s.iloc[-252] - 1) * 100,
            "Perf 6 mois %": (s.iloc[-1] / s.iloc[-126] - 1) * 100,
            "Perf 1 semaine %": (s.iloc[-1] / s.iloc[-6] - 1) * 100,
            # Corrélation avec le marché mondial (URTH) : sert à estimer le risque d'un portefeuille
            "Corrélation monde": hebdo[t].corr(hebdo["URTH"], min_periods=26) if "URTH" in hebdo else np.nan,
            "Perf annuelle 3 ans %": cagr_3ans,
            "Volatilité %": volatilite,
            "Pire baisse (10 ans) %": pire_baisse,
            "Articles 7 jours": actus["total"],
            "Articles positifs": actus["positifs"],
            "Articles négatifs": actus["negatifs"],
            "Articles neutres": actus["neutres"],
            "Estimation prudente %/an": estimation,
            "Scénario bas %/an": bas,
            "Scénario haut %/an": haut,
            "10 000 en 10 ans : bas": capital(bas),
            "10 000 en 10 ans : central": capital(estimation),
            "10 000 en 10 ans : haut": capital(haut),
            "_volume_dollars": v,
            "_nb_articles": actus["total"],
            "_taille": lire_taille(t),
        })
    return pd.DataFrame(lignes).set_index("Ticker")


# ---------------------------------------------------------------------------
# 4) Scores
# ---------------------------------------------------------------------------
def calculer_scores(df):
    def pct(serie):
        return serie.rank(pct=True) * 100  # classement global entre 0 et 100

    # Score de rentabilité (0-100)
    df["Score rentabilité"] = (
        0.40 * pct(df["Estimation prudente %/an"])
        + 0.20 * pct(df["Rendement annuel moyen depuis le début %"])
        + 0.20 * pct(df["Perf annuelle 3 ans %"])
        + 0.20 * pct(df["Perf 12 mois %"])
    )

    # Score de risque (0-100, 100 = très risqué), échelle absolue
    vol_pts = (df["Volatilité %"] / 60 * 100).clip(0, 100)
    baisse_pts = (-df["Pire baisse (10 ans) %"] / 80 * 100).clip(0, 100)
    ajustement = df["Groupe"].map(AJUSTEMENT_RISQUE).fillna(0)
    df["Score risque"] = (0.5 * vol_pts + 0.5 * baisse_pts + ajustement).clip(0, 100)
    df["Niveau de risque"] = pd.cut(
        df["Score risque"], [-1, 30, 50, 70, 101],
        labels=["Faible", "Modéré", "Élevé", "Très élevé"],
    ).astype(str)

    # Score rendement/risque : rendement obtenu pour chaque point de volatilité
    df["Estimation / risque"] = df["Estimation prudente %/an"] / df["Volatilité %"]
    df["Historique / risque"] = df["Rendement annuel moyen depuis le début %"] / df["Volatilité %"]
    df["Score rendement/risque"] = (
        0.5 * pct(df["Estimation / risque"]) + 0.5 * pct(df["Historique / risque"])
    )

    # Score de popularité : volume échangé et taille (les infos manquantes sont ignorées)
    morceaux = pd.DataFrame({
        "v": pct(df["_volume_dollars"]),
        "t": pct(df["_taille"]),
    })
    poids = pd.Series({"v": 0.6, "t": 0.4})
    numerateur = morceaux.mul(poids).sum(axis=1, skipna=True)
    denominateur = morceaux.notna().mul(poids).sum(axis=1)
    df["Score popularité"] = (numerateur / denominateur).fillna(50)

    # Score d'actualités (INFORMATION SEULEMENT, hors score total) : part d'articles positifs parmi les articles positifs + négatifs
    # de la dernière semaine. On ajoute 1 article positif et 1 négatif fictifs (lissage) pour
    # qu'un seul article ne donne pas 0 % ou 100 % ; sans article classé, le score vaut 50.
    classes = df["Articles positifs"] + df["Articles négatifs"]
    df["Part d'articles positifs %"] = df["Articles positifs"] / classes.replace(0, np.nan) * 100
    df["Score actualités (info)"] = (df["Articles positifs"] + 1) / (classes + 2) * 100

    # SCORE TOTAL
    p = POIDS_TOTAL
    df["SCORE TOTAL /100"] = (
        p["rendement_risque"] * df["Score rendement/risque"]
        + p["rentabilite"] * df["Score rentabilité"]
        + p["securite"] * (100 - df["Score risque"])
        + p["popularite"] * df["Score popularité"]
    )

    df = df.sort_values("SCORE TOTAL /100", ascending=False)
    df.insert(0, "Rang", range(1, len(df) + 1))
    return df.drop(columns=["_volume_dollars", "_nb_articles", "_taille"])


COLONNES_TETE = [
    "Rang", "Groupe", "Actif", "SCORE TOTAL /100", "Score rentabilité", "Score risque",
    "Niveau de risque", "Score rendement/risque", "Score popularité", "Score actualités (info)",
]

METHODE = [
    "COMMENT LIRE CE FICHIER",
    "",
    "SCORE TOTAL /100 : classement global de tous les actifs. Moyenne pondérée de :",
    "  30 % score rendement/risque, 30 % score rentabilité, 30 % sécurité (100 - score risque),",
    "  10 % popularité. Les poids se modifient dans le script (POIDS_TOTAL).",
    "  Les actualités NE comptent PAS dans le score total (colonnes d'information seulement).",
    "",
    "Score rentabilité : estimation prudente (40 %), rendement annuel moyen depuis le début (20 %),",
    "  performance annualisée sur 3 ans (20 %), performance sur 12 mois (20 %).",
    "",
    "Score risque (100 = très risqué) : volatilité (50 %) et pire baisse sur 10 ans (50 %),",
    "  plus 5 points pour un ETF thématique ou une matière première seule, 10 points pour une action seule.",
    "  Niveau : Faible < 30, Modéré < 50, Élevé < 70, Très élevé au-dessus.",
    "",
    "Score rendement/risque : rendement estimé et rendement historique rapportés à la volatilité.",
    "  C'est lui qui répond à la question : quel actif rapporte le plus pour le risque pris ?",
    "",
    "Score popularité : volume échangé en dollars (60 %) et taille de l'actif (40 %).",
    "  Popularité n'est PAS qualité : un actif très populaire peut être déjà très cher.",
    "",
    "Score actualités (information seulement) : chaque article des 7 derniers jours est classé positif, négatif ou",
    "  neutre (mots-clés financiers en anglais). Score = part d'articles positifs parmi les positifs",
    "  et négatifs, avec un lissage (1 article fictif de chaque) pour éviter les extrêmes sur peu",
    "  d'articles. Sans article classé : 50. Peu d'articles disponibles par actif : indice fragile.",
    "",
    "Estimation prudente %/an : mélange d'un rendement de référence (7 % actions, 4 % or,",
    "  argent, matières premières et obligations d'État, 4,5 à 5 % obligations d'entreprises)",
    "  et du rendement historique (plafonné à 20 %). Fourchette = estimation -/+",
    "  (volatilité / racine de 10). La réalité peut sortir de la fourchette.",
    "  Bitcoin (IBIT) : historique très court et référence de 7 % arbitraire, estimation peu fiable.",
    "",
    "Perf 1 semaine % : variation sur 5 séances (sert aux « outsiders » de l'appli).",
    "Corrélation monde : lien entre les variations hebdomadaires de l'actif et du MSCI World (URTH)",
    "  sur 5 ans. 1 = bouge pareil, 0 = sans lien. Sert à estimer le risque d'un portefeuille.",
    "Pétrole, gaz, blé... : ETF sur contrats à terme, qui perdent souvent du rendement en les renouvelant.",
    "",
    "Les scores sont des classements relatifs entre ces actifs, pas des probabilités de gain.",
    "Les actifs cotés en EUR (.AS, .PA) et en USD ne sont pas directement comparables (change).",
    "Le passé ne garantit pas l'avenir. Ceci n'est pas un conseil financier.",
]


def sauvegarder_excel(df, chemin):
    autres = [c for c in df.columns if c not in COLONNES_TETE]
    df = df[COLONNES_TETE + autres]
    with pd.ExcelWriter(chemin, engine="openpyxl") as writer:
        df.round(2).to_excel(writer, sheet_name="Classement", index_label="Ticker")
        pd.DataFrame({"Méthode": METHODE}).to_excel(writer, sheet_name="Méthode", index=False)
        for feuille in writer.sheets.values():
            for colonne in feuille.columns:
                largeur = max(len(str(c.value)) if c.value is not None else 0 for c in colonne)
                feuille.column_dimensions[colonne[0].column_letter].width = min(largeur + 2, 60)
        writer.sheets["Classement"].freeze_panes = "E2"


def exporter_json(df, chemin):
    """Fichier lu par l'appli Radar Invest (bouton "Charger mes données")."""
    d = df.round(2).reset_index()
    if "Données depuis" in d.columns:
        d["Données depuis"] = d["Données depuis"].astype(str)
    enregistrements = json.loads(d.to_json(orient="records"))
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump({"genere_le": datetime.date.today().isoformat(), "actifs": enregistrements},
                  f, ensure_ascii=False)


# Colonnes utiles à l'appli (format compact : noms une fois, puis une ligne de valeurs par actif)
COLONNES_APPLI = [
    "Ticker", "Actif", "Groupe", "Score rentabilité", "Score risque", "Niveau de risque",
    "Score rendement/risque", "Score popularité", "Estimation prudente %/an", "Volatilité %",
    "Pire baisse (10 ans) %", "Rendement annuel moyen depuis le début %", "Perf 12 mois %",
    "Perf 1 semaine %", "Corrélation monde", "Articles positifs", "Articles négatifs",
    "Perf 6 mois %", "Perf annuelle 3 ans %", "Données depuis", "Dernier cours",
]


def exporter_appli(df, chemin, vol=()):
    """Fichier compact copié chaque jour dans la base partagée de l'appli."""
    d = df.reset_index()[COLONNES_APPLI].round(1)
    d["Corrélation monde"] = df["Corrélation monde"].round(2).values
    d["Dernier cours"] = df["Dernier cours"].round(2).values
    d["Données depuis"] = d["Données depuis"].astype(str)
    t = json.loads(d.to_json(orient="split", index=False))
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump({"genere_le": datetime.date.today().isoformat(),
                   "cols": t["columns"], "rows": t["data"], "vol": list(vol)}, f, ensure_ascii=False, separators=(",", ":"))


def exporter_historique(prix, chemin):
    """Historique compact pour les graphiques de l'appli (une ligne par actif).
    Chaque valeur = écart logarithmique au dernier cours : x1000 (jours, semaines) ou x100 (mois)."""
    lignes = []
    for t in UNIVERS:
        if t not in prix:
            continue
        s = prix[t].dropna()
        if len(s) < 260:
            continue
        dernier = s.iloc[-1]
        code = lambda x, k: [int(round(k * np.log(v / dernier))) for v in x]
        jours = s.iloc[-22:]
        semaines = s.resample("W-FRI").last().dropna().iloc[-52:]
        mois = s.resample("ME").last().dropna().iloc[-120:]
        ecarts = [int(x) for x in np.diff(jours.index.values).astype("timedelta64[D]").astype(int)]
        lignes.append(json.dumps({
            "t": t, "dernier": round(float(dernier), 4),
            "j": {"debut": str(jours.index[0].date()), "ecarts": ecarts, "v": code(jours, 1000)},
            "s": {"fin": str(semaines.index[-1].date()), "v": code(semaines, 1000)},
            "m": {"fin": str(mois.index[-1].date())[:7], "v": code(mois, 100)},
        }, separators=(",", ":")))
    with open(chemin, "w", encoding="utf-8") as f:
        f.write('{"genere_le":"%s","actifs":[\n%s\n]}\n' % (datetime.date.today().isoformat(), ",\n".join(lignes)))


def resumer_volatilite(series):
    """Pour chaque indice : [nom, dernier, moyenne 1 an, rang dans l'année en %, variation 1 semaine, actifs liés]."""
    sortie = []
    for code, (nom, actifs) in INDICES_VOLATILITE.items():
        s = series.get(code)
        if s is None:
            continue
        s = s.dropna()
        if len(s) < 200:
            continue
        an = s.iloc[-252:]
        dernier = float(s.iloc[-1])
        sortie.append([nom, round(dernier, 1), round(float(an.mean()), 1),
                       int(round((an <= dernier).mean() * 100)),
                       round(dernier - float(s.iloc[-6]), 1), actifs])
    return sortie


def lire_volatilite():
    try:
        brut = yf.download(list(INDICES_VOLATILITE), period="2y", auto_adjust=False, progress=False, threads=False)
        recent = pd.Timestamp.now() - pd.Timedelta(days=10)
        # un indice arrêté garde de vieilles valeurs : on ne garde que ceux mis à jour récemment
        return resumer_volatilite({c: brut["Close"][c] for c in brut["Close"].columns
                                   if brut["Close"][c].last_valid_index() is not None
                                   and brut["Close"][c].last_valid_index() >= recent})
    except Exception:
        return []


if __name__ == "__main__":
    print("Téléchargement des données (peut prendre une à deux minutes)...")
    prix, volumes = telecharger_donnees()
    indicateurs = calculer_indicateurs(prix, volumes)
    ignores = [t for t in UNIVERS if t not in indicateurs.index]
    if ignores:
        print("Actifs ignorés (données introuvables ou moins d'un an d'historique) :", ", ".join(ignores))
    resultat = calculer_scores(indicateurs)
    print(f"{len(resultat)} actifs analysés.")

    pd.set_option("display.width", 250)
    pd.set_option("display.max_columns", 30)
    colonnes = ["Rang", "Actif", "SCORE TOTAL /100", "Score rentabilité", "Score risque",
                "Niveau de risque", "Score rendement/risque", "Score popularité",
                "Estimation prudente %/an"]
    print("\n=== Classement global (score total) ===")
    print(resultat[colonnes].round(1).to_string())

    sauvegarder_excel(resultat, "classement_marches.xlsx")
    print("\nFichier classement_marches.xlsx enregistré (onglets : Classement et Méthode).")
    exporter_json(resultat, "classement_marches.json")
    print("Fichier classement_marches.json enregistré (pour l'appli Radar Invest).")
    vol = lire_volatilite()
    print("Indices de volatilité trouvés :", ", ".join(v[0] for v in vol) or "aucun")
    exporter_appli(resultat, "appli.json", vol)
    exporter_historique(prix, "historique.json")
    try:
        from google.colab import files  # télécharge automatiquement dans Colab
        files.download("classement_marches.xlsx")
        files.download("classement_marches.json")
    except Exception:
        pass
    print("Rappel : scores = classements relatifs, pas des prévisions. Pas un conseil financier.")
