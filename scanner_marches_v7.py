# Scanner de marchés long terme - version 7 (environ 580 actifs, dont 500 actions + export pour l'appli Radar Invest)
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
        "IWDA.AS": "MSCI World (iShares UCITS, en EUR)",
        "CW8.PA": "MSCI World (Amundi, éligible PEA)",
        "SPY": "Actions USA (S&P 500)",
        "QQQ": "Tech USA (Nasdaq 100)",
        "PSP5.PA": "S&P 500 (Amundi, éligible PEA, en EUR)",
        "PUST.PA": "Nasdaq 100 (Amundi, éligible PEA, en EUR)",
        "IWM": "Petites capitalisations USA",
        "GLD": "Or",
        "TLT": "Obligations USA long terme",
    },
    "Pays et régions": {
        "VGK": "Actions Europe",
        "MEUD.PA": "Europe Stoxx 600 (Amundi, éligible PEA, en EUR)",
        "C50.PA": "Zone euro Euro Stoxx 50 (Amundi, éligible PEA)",
        "CAC.PA": "France CAC 40 (Amundi, éligible PEA)",
        "EWQ": "Actions France",
        "EWG": "Actions Allemagne",
        "EWU": "Actions Royaume-Uni",
        "EWL": "Actions Suisse",
        "EWI": "Actions Italie",
        "EWP": "Actions Espagne",
        "EWC": "Actions Canada",
        "EWJ": "Actions Japon",
        "EWA": "Actions Australie",
        "INDA": "Actions Inde",
        "MCHI": "Actions Chine",
        "EWT": "Actions Taïwan",
        "EWY": "Actions Corée du Sud",
        "EWZ": "Actions Brésil",
        "EWW": "Actions Mexique",
        "EZA": "Actions Afrique du Sud",
        "KSA": "Actions Arabie saoudite",
        "EEM": "Marchés émergents",
        "PAEEM.PA": "Émergents (Amundi, éligible PEA, en EUR)",
    },
    "Styles et facteurs": {
        "VTV": "Actions USA « value » (décotées)",
        "RSP": "S&P 500 à poids égal",
        "USMV": "Actions USA à faible volatilité",
    },
    "Obligations et diversifiants": {
        "AGG": "Obligations USA (marché global)",
        "SHY": "Obligations d'État USA 1-3 ans",
        "IEF": "Obligations d'État USA 7-10 ans",
        "TIP": "Obligations indexées sur l'inflation",
        "LQD": "Obligations d'entreprises (bonne qualité)",
        "HYG": "Obligations d'entreprises à haut rendement",
        "EMB": "Obligations des pays émergents",
        "VNQ": "Immobilier coté USA",
        "IBIT": "Bitcoin (ETF iShares)",
    },
    "Matières premières": {
        "USO": "Pétrole WTI",
        "UNG": "Gaz naturel",
        "SLV": "Argent (métal)",
        "PPLT": "Platine",
        "PALL": "Palladium",
        "CPER": "Cuivre",
        "LIT": "Lithium et batteries",
        "WEAT": "Blé",
        "CORN": "Maïs",
        "SOYB": "Soja",
        "DBA": "Agriculture diversifiée",
        "DBC": "Matières premières diversifiées",
    },
    "Secteurs et dividendes": {
        "XLK": "Technologie USA",
        "XLV": "Santé USA",
        "XLF": "Finance USA",
        "XLE": "Énergie USA",
        "XLI": "Industrie USA",
        "XLY": "Consommation discrétionnaire USA",
        "XLC": "Communication et médias USA",
        "XLB": "Matériaux USA",
        "XLU": "Services publics USA (électricité, eau)",
        "XLP": "Consommation de base USA",
        "SCHD": "Dividendes de qualité USA",
    },
    "ETF thématiques croissance": {
        "SMH": "Semi-conducteurs (IA)",
        "AIQ": "Intelligence artificielle et tech",
        "IGV": "Logiciels",
        "CIBR": "Cybersécurité",
        "GRID": "Infrastructures électriques",
        "URA": "Uranium et nucléaire",
        "ICLN": "Énergies propres",
        "COPX": "Mines de cuivre",
        "GDX": "Mines d'or",
        "REMX": "Terres rares et métaux critiques",
        "XBI": "Biotechnologies",
        "ITA": "Défense et aéronautique USA",
    },
    "Actions Amérique du Nord": {
        "NVDA": "Nvidia (puces IA)",
        "MSFT": "Microsoft (cloud et IA)",
        "AAPL": "Apple",
        "GOOGL": "Alphabet (Google)",
        "AMZN": "Amazon (e-commerce et cloud)",
        "META": "Meta (Facebook, Instagram)",
        "AVGO": "Broadcom (puces et réseaux IA)",
        "TSLA": "Tesla (voitures électriques, robots)",
        "BRK-B": "Berkshire Hathaway (holding diversifiée)",
        "JPM": "JPMorgan Chase (banque)",
        "LLY": "Eli Lilly (traitements obésité)",
        "V": "Visa (paiements)",
        "MA": "Mastercard (paiements)",
        "WMT": "Walmart (grande distribution)",
        "ORCL": "Oracle (cloud et data centers)",
        "XOM": "ExxonMobil (pétrole)",
        "UNH": "UnitedHealth (assurance santé)",
        "COST": "Costco (grande distribution)",
        "NFLX": "Netflix (streaming)",
        "JNJ": "Johnson & Johnson (santé)",
        "PG": "Procter & Gamble (produits du quotidien)",
        "HD": "Home Depot (bricolage)",
        "BAC": "Bank of America (banque)",
        "ABBV": "AbbVie (médicaments)",
        "KO": "Coca-Cola",
        "AMD": "AMD (puces IA)",
        "PLTR": "Palantir (logiciels d'IA)",
        "CRM": "Salesforce (logiciels)",
        "CSCO": "Cisco (réseaux)",
        "CVX": "Chevron (pétrole)",
        "MRK": "Merck & Co (médicaments)",
        "PEP": "PepsiCo",
        "ADBE": "Adobe (logiciels)",
        "MCD": "McDonald's",
        "IBM": "IBM (informatique et IA)",
        "GE": "GE Aerospace (moteurs d'avion)",
        "TMO": "Thermo Fisher (équipements scientifiques)",
        "ABT": "Abbott (santé)",
        "INTU": "Intuit (logiciels financiers)",
        "QCOM": "Qualcomm (puces mobiles)",
        "TXN": "Texas Instruments (puces)",
        "CAT": "Caterpillar (engins)",
        "NOW": "ServiceNow (logiciels)",
        "GS": "Goldman Sachs (banque d'affaires)",
        "MS": "Morgan Stanley (banque d'affaires)",
        "AXP": "American Express (paiements)",
        "DIS": "Disney (divertissement)",
        "AMGN": "Amgen (biotechnologies)",
        "ISRG": "Intuitive Surgical (robots chirurgicaux)",
        "UBER": "Uber (mobilité)",
        "BKNG": "Booking (voyages en ligne)",
        "RTX": "RTX (défense et aéronautique)",
        "HON": "Honeywell (industrie)",
        "LIN": "Linde (gaz industriels)",
        "NEE": "NextEra Energy (électricité renouvelable)",
        "PFE": "Pfizer (médicaments)",
        "SPGI": "S&P Global (données financières)",
        "LMT": "Lockheed Martin (défense)",
        "MU": "Micron (mémoire pour l'IA)",
        "ANET": "Arista Networks (réseaux de data centers)",
        "VRT": "Vertiv (énergie des data centers)",
        "CEG": "Constellation Energy (nucléaire, électricité)",
        "CRWD": "CrowdStrike (cybersécurité)",
        "PANW": "Palo Alto Networks (cybersécurité)",
        "SHOP": "Shopify (Canada, e-commerce)",
        "RY": "Royal Bank of Canada (banque)",
        "TD": "Toronto-Dominion (banque, Canada)",
        "ENB": "Enbridge (pipelines, Canada)",
        "CNQ": "Canadian Natural Resources (pétrole)",
            "WFC": "Wells Fargo (banque)",
        "C": "Citigroup (banque)",
        "SCHW": "Charles Schwab (courtage)",
        "BLK": "BlackRock (gestion d'actifs, iShares)",
        "PGR": "Progressive (assurance auto)",
        "CB": "Chubb (assurance)",
        "AJG": "Arthur J. Gallagher (courtage d'assurance)",
        "ICE": "Intercontinental Exchange (Bourses)",
        "CME": "CME Group (Bourse de produits dérivés)",
        "BX": "Blackstone (capital-investissement)",
        "KKR": "KKR (capital-investissement)",
        "PNC": "PNC Financial (banque)",
        "USB": "U.S. Bancorp (banque)",
        "COF": "Capital One (banque et cartes)",
        "AON": "Aon (courtage d'assurance)",
        "MCO": "Moody's (notation financière)",
        "MET": "MetLife (assurance vie)",
        "AIG": "AIG (assurance)",
        "PYPL": "PayPal (paiements en ligne)",
        "AMP": "Ameriprise (gestion de patrimoine)",
        "ACN": "Accenture (conseil et informatique)",
        "AMAT": "Applied Materials (machines à puces)",
        "LRCX": "Lam Research (machines à puces)",
        "KLAC": "KLA (contrôle des puces)",
        "ADI": "Analog Devices (puces analogiques)",
        "INTC": "Intel (processeurs)",
        "MRVL": "Marvell (puces réseau et IA)",
        "SNPS": "Synopsys (logiciels de conception de puces)",
        "CDNS": "Cadence (logiciels de conception de puces)",
        "APH": "Amphenol (connecteurs électroniques)",
        "DELL": "Dell (ordinateurs et serveurs)",
        "MSI": "Motorola Solutions (radios de sécurité)",
        "ADSK": "Autodesk (logiciels de conception)",
        "WDAY": "Workday (logiciels RH)",
        "FTNT": "Fortinet (cybersécurité)",
        "APP": "AppLovin (publicité mobile)",
        "TEL": "TE Connectivity (capteurs et connecteurs)",
        "NXPI": "NXP Semiconductors (puces auto)",
        "MCHP": "Microchip (microcontrôleurs)",
        "ON": "ON Semiconductor (puces de puissance)",
        "ROP": "Roper Technologies (logiciels de niche)",
        "TMUS": "T-Mobile US (télécoms)",
        "VZ": "Verizon (télécoms)",
        "T": "AT&T (télécoms)",
        "CMCSA": "Comcast (câble et médias)",
        "CHTR": "Charter (câble et internet)",
        "TTWO": "Take-Two (jeux vidéo, GTA)",
        "LOW": "Lowe's (bricolage)",
        "NKE": "Nike (sport)",
        "SBUX": "Starbucks (cafés)",
        "TJX": "TJX (vêtements à prix réduits)",
        "CMG": "Chipotle (restauration rapide)",
        "ORLY": "O'Reilly (pièces auto)",
        "AZO": "AutoZone (pièces auto)",
        "MAR": "Marriott (hôtels)",
        "HLT": "Hilton (hôtels)",
        "ABNB": "Airbnb (locations)",
        "GM": "General Motors (automobile)",
        "F": "Ford (automobile)",
        "LULU": "Lululemon (vêtements de sport)",
        "DHI": "D.R. Horton (construction de maisons)",
        "PM": "Philip Morris (tabac)",
        "MO": "Altria (tabac)",
        "MDLZ": "Mondelez (biscuits, chocolat)",
        "CL": "Colgate-Palmolive (hygiène)",
        "MNST": "Monster Beverage (boissons énergisantes)",
        "TGT": "Target (grande distribution)",
        "KR": "Kroger (supermarchés)",
        "EL": "Estée Lauder (cosmétiques)",
        "DHR": "Danaher (outils de laboratoire)",
        "SYK": "Stryker (matériel médical)",
        "BSX": "Boston Scientific (matériel médical)",
        "MDT": "Medtronic (matériel médical)",
        "GILD": "Gilead (médicaments antiviraux)",
        "VRTX": "Vertex (médicaments)",
        "REGN": "Regeneron (biotechnologie)",
        "BMY": "Bristol-Myers Squibb (médicaments)",
        "CVS": "CVS Health (pharmacies et assurance santé)",
        "CI": "Cigna (assurance santé)",
        "ELV": "Elevance (assurance santé)",
        "HCA": "HCA (hôpitaux)",
        "MCK": "McKesson (distribution de médicaments)",
        "COR": "Cencora (distribution de médicaments)",
        "EW": "Edwards Lifesciences (valves cardiaques)",
        "UNP": "Union Pacific (chemins de fer)",
        "UPS": "UPS (livraison de colis)",
        "DE": "Deere (machines agricoles)",
        "BA": "Boeing (avions)",
        "ETN": "Eaton (équipements électriques)",
        "GD": "General Dynamics (défense)",
        "NOC": "Northrop Grumman (défense)",
        "LHX": "L3Harris (défense)",
        "MMM": "3M (industrie diversifiée)",
        "ITW": "Illinois Tool Works (industrie)",
        "EMR": "Emerson (automatisation)",
        "PH": "Parker-Hannifin (composants industriels)",
        "CSX": "CSX (chemins de fer)",
        "NSC": "Norfolk Southern (chemins de fer)",
        "FDX": "FedEx (livraison)",
        "WM": "Waste Management (déchets)",
        "RSG": "Republic Services (déchets)",
        "CTAS": "Cintas (services aux entreprises)",
        "GWW": "W.W. Grainger (fournitures industrielles)",
        "JCI": "Johnson Controls (bâtiments intelligents)",
        "TT": "Trane Technologies (climatisation)",
        "PWR": "Quanta Services (réseaux électriques)",
        "DAL": "Delta Air Lines (aérien)",
        "AXON": "Axon (équipements de police)",
        "HWM": "Howmet Aerospace (pièces d'avion)",
        "TDG": "TransDigm (pièces d'avion)",
        "GEV": "GE Vernova (turbines et réseaux)",
        "COP": "ConocoPhillips (pétrole)",
        "EOG": "EOG Resources (pétrole et gaz)",
        "SLB": "SLB (services pétroliers)",
        "MPC": "Marathon Petroleum (raffinage)",
        "PSX": "Phillips 66 (raffinage)",
        "VLO": "Valero (raffinage)",
        "OXY": "Occidental (pétrole)",
        "WMB": "Williams (gazoducs)",
        "KMI": "Kinder Morgan (gazoducs)",
        "OKE": "ONEOK (gazoducs)",
        "HAL": "Halliburton (services pétroliers)",
        "SHW": "Sherwin-Williams (peinture)",
        "APD": "Air Products (gaz industriels)",
        "ECL": "Ecolab (hygiène industrielle)",
        "FCX": "Freeport-McMoRan (cuivre)",
        "NEM": "Newmont (mines d'or)",
        "NUE": "Nucor (acier)",
        "DOW": "Dow (chimie)",
        "VMC": "Vulcan Materials (granulats)",
        "MLM": "Martin Marietta (granulats)",
        "DUK": "Duke Energy (électricité)",
        "SO": "Southern Company (électricité)",
        "D": "Dominion Energy (électricité)",
        "AEP": "American Electric Power (électricité)",
        "EXC": "Exelon (électricité)",
        "SRE": "Sempra (gaz et électricité)",
        "XEL": "Xcel Energy (électricité)",
        "VST": "Vistra (électricité)",
        "PLD": "Prologis (entrepôts)",
        "AMT": "American Tower (antennes télécoms)",
        "EQIX": "Equinix (centres de données)",
        "WELL": "Welltower (résidences seniors)",
        "SPG": "Simon Property (centres commerciaux)",
        "O": "Realty Income (immobilier commercial)",
        "DLR": "Digital Realty (centres de données)",
        "BN": "Brookfield (gestion d'actifs, Canada)",
        "CP": "Canadian Pacific Kansas City (chemins de fer)",
        "CNI": "Canadian National (chemins de fer)",
        "BMO": "Bank of Montreal (banque, Canada)",
        "TRI": "Thomson Reuters (information, Canada)",
        "SU": "Suncor (pétrole, Canada)",
    },
    "Actions Europe": {
        "ASML.AS": "ASML (Pays-Bas, machines pour puces)",
        "NVO": "Novo Nordisk (Danemark, traitements obésité, cotation US)",
        "SAP.DE": "SAP (Allemagne, logiciels)",
        "MC.PA": "LVMH (France, luxe)",
        "RMS.PA": "Hermès (France, luxe)",
        "OR.PA": "L'Oréal (France, cosmétiques)",
        "TTE.PA": "TotalEnergies (France, énergie)",
        "SAN.PA": "Sanofi (France, médicaments)",
        "AIR.PA": "Airbus (France, aéronautique)",
        "SU.PA": "Schneider Electric (France, électricité)",
        "AI.PA": "Air Liquide (France, gaz industriels)",
        "CS.PA": "AXA (France, assurance)",
        "SAF.PA": "Safran (France, moteurs d'avion)",
        "BNP.PA": "BNP Paribas (France, banque)",
        "EL.PA": "EssilorLuxottica (France, optique)",
        "DG.PA": "Vinci (France, construction et autoroutes)",
        "BN.PA": "Danone (France, alimentation)",
        "RI.PA": "Pernod Ricard (France, spiritueux)",
        "ORA.PA": "Orange (France, télécoms)",
        "ENGI.PA": "Engie (France, énergie)",
        "HO.PA": "Thales (France, défense et électronique)",
        "SGO.PA": "Saint-Gobain (France, matériaux)",
        "DSY.PA": "Dassault Systèmes (France, logiciels)",
        "LR.PA": "Legrand (France, matériel électrique)",
        "CAP.PA": "Capgemini (France, informatique)",
        "ML.PA": "Michelin (France, pneus)",
        "GLE.PA": "Société Générale (France, banque)",
        "SIE.DE": "Siemens (Allemagne, industrie)",
        "ALV.DE": "Allianz (Allemagne, assurance)",
        "DTE.DE": "Deutsche Telekom (Allemagne)",
        "RHM.DE": "Rheinmetall (Allemagne, défense)",
        "MBG.DE": "Mercedes-Benz (Allemagne)",
        "NESN.SW": "Nestlé (Suisse, alimentation)",
        "RHHBY": "Roche (Suisse, médicaments, cotation US)",
        "NOVN.SW": "Novartis (Suisse, médicaments)",
        "UBSG.SW": "UBS (Suisse, banque)",
        "ABBN.SW": "ABB (Suisse, électrification)",
        "AZN.L": "AstraZeneca (Royaume-Uni, médicaments)",
        "SHEL.L": "Shell (Royaume-Uni, énergie)",
        "HSBA.L": "HSBC (Royaume-Uni, banque)",
        "ULVR.L": "Unilever (Royaume-Uni, produits du quotidien)",
        "RR.L": "Rolls-Royce (Royaume-Uni, moteurs)",
        "INGA.AS": "ING (Pays-Bas, banque)",
        "ITX.MC": "Inditex (Espagne, Zara)",
        "SAN.MC": "Santander (Espagne, banque)",
        "IBE.MC": "Iberdrola (Espagne, électricité)",
        "RACE.MI": "Ferrari (Italie)",
        "ENEL.MI": "Enel (Italie, électricité)",
        "UCG.MI": "UniCredit (Italie, banque)",
        "ATCO-A.ST": "Atlas Copco (Suède, industrie)",
        "SPOT": "Spotify (Suède, streaming musical)",
            "KER.PA": "Kering (luxe, Gucci)",
        "STLAP.PA": "Stellantis (automobile)",
        "PUB.PA": "Publicis (publicité)",
        "VIE.PA": "Veolia (eau et déchets)",
        "ACA.PA": "Crédit Agricole (banque)",
        "AC.PA": "Accor (hôtels)",
        "URW.PA": "Unibail-Rodamco-Westfield (centres commerciaux)",
        "STMPA.PA": "STMicroelectronics (puces)",
        "ERF.PA": "Eurofins (analyses de laboratoire)",
        "EN.PA": "Bouygues (BTP et télécoms)",
        "TEP.PA": "Teleperformance (centres d'appels)",
        "ALO.PA": "Alstom (trains)",
        "SW.PA": "Sodexo (restauration collective)",
        "BVI.PA": "Bureau Veritas (contrôle et certification)",
        "RNO.PA": "Renault (automobile)",
        "ENX.PA": "Euronext (Bourses européennes)",
        "EDEN.PA": "Edenred (titres-restaurant)",
        "FGR.PA": "Eiffage (BTP et autoroutes)",
        "ADP.PA": "Aéroports de Paris (aéroports)",
        "CA.PA": "Carrefour (supermarchés)",
        "AMUN.PA": "Amundi (gestion d'actifs)",
        "MT.AS": "ArcelorMittal (acier)",
        "BAS.DE": "BASF (chimie)",
        "BAYN.DE": "Bayer (pharmacie et agriculture)",
        "BMW.DE": "BMW (automobile)",
        "VOW3.DE": "Volkswagen (automobile)",
        "MUV2.DE": "Munich Re (réassurance)",
        "DBK.DE": "Deutsche Bank (banque)",
        "DB1.DE": "Deutsche Börse (Bourse)",
        "IFX.DE": "Infineon (puces)",
        "ADS.DE": "Adidas (sport)",
        "DHL.DE": "DHL Group (logistique)",
        "EOAN.DE": "E.ON (réseaux électriques)",
        "RWE.DE": "RWE (électricité)",
        "HEN3.DE": "Henkel (colles et lessives)",
        "MRK.DE": "Merck KGaA (chimie et santé)",
        "HNR1.DE": "Hannover Re (réassurance)",
        "ENR.DE": "Siemens Energy (turbines et éolien)",
        "MTX.DE": "MTU Aero Engines (moteurs d'avion)",
        "SHL.DE": "Siemens Healthineers (imagerie médicale)",
        "ADYEN.AS": "Adyen (paiements)",
        "PRX.AS": "Prosus (participations tech, Tencent)",
        "WKL.AS": "Wolters Kluwer (information professionnelle)",
        "AD.AS": "Ahold Delhaize (supermarchés)",
        "HEIA.AS": "Heineken (bière)",
        "PHIA.AS": "Philips (matériel médical)",
        "ASM.AS": "ASM International (machines à puces)",
        "ISP.MI": "Intesa Sanpaolo (banque)",
        "G.MI": "Generali (assurance)",
        "ENI.MI": "Eni (pétrole et gaz)",
        "PRY.MI": "Prysmian (câbles électriques)",
        "MONC.MI": "Moncler (luxe)",
        "LDO.MI": "Leonardo (défense)",
        "TRN.MI": "Terna (réseau électrique)",
        "SRG.MI": "Snam (réseau de gaz)",
        "PST.MI": "Poste Italiane (poste et finance)",
        "BBVA.MC": "BBVA (banque)",
        "CABK.MC": "CaixaBank (banque)",
        "AMS.MC": "Amadeus (réservation de voyages)",
        "FER.MC": "Ferrovial (autoroutes et aéroports)",
        "AENA.MC": "Aena (aéroports)",
        "TEF.MC": "Telefónica (télécoms)",
        "REP.MC": "Repsol (pétrole)",
        "CLNX.MC": "Cellnex (antennes télécoms)",
        "DSV.CO": "DSV (logistique, Danemark)",
        "VWS.CO": "Vestas (éoliennes, Danemark)",
        "ORSTED.CO": "Ørsted (éolien en mer, Danemark)",
        "CARL-B.CO": "Carlsberg (bière, Danemark)",
        "MAERSK-B.CO": "Maersk (transport maritime, Danemark)",
        "VOLV-B.ST": "Volvo (camions, Suède)",
        "INVE-B.ST": "Investor AB (holding, Suède)",
        "ERIC-B.ST": "Ericsson (réseaux télécoms, Suède)",
        "ASSA-B.ST": "Assa Abloy (serrures, Suède)",
        "HM-B.ST": "H&M (vêtements, Suède)",
        "EQT.ST": "EQT (capital-investissement, Suède)",
        "SAAB-B.ST": "Saab (défense, Suède)",
        "NOKIA.HE": "Nokia (réseaux télécoms, Finlande)",
        "NESTE.HE": "Neste (carburants renouvelables, Finlande)",
        "SAMPO.HE": "Sampo (assurance, Finlande)",
        "EQNR.OL": "Equinor (pétrole et gaz, Norvège)",
        "ABI.BR": "AB InBev (bière, Belgique)",
        "UCB.BR": "UCB (médicaments, Belgique)",
        "CRH": "CRH (matériaux de construction, Irlande)",
        "RYA.IR": "Ryanair (aérien, Irlande)",
        "EDP.LS": "EDP (électricité, Portugal)",
        "GALP.LS": "Galp (pétrole, Portugal)",
        "BP.L": "BP (pétrole, Royaume-Uni)",
        "GSK.L": "GSK (médicaments, Royaume-Uni)",
        "LSEG.L": "London Stock Exchange Group (Bourse et données)",
        "REL.L": "RELX (information professionnelle)",
        "BATS.L": "British American Tobacco (tabac)",
        "DGE.L": "Diageo (spiritueux)",
        "BARC.L": "Barclays (banque)",
        "GLEN.L": "Glencore (mines et négoce)",
        "BA.L": "BAE Systems (défense)",
        "AAL.L": "Anglo American (mines)",
        "ARM": "Arm Holdings (conception de puces, Royaume-Uni)",
        "ZURN.SW": "Zurich Insurance (assurance, Suisse)",
        "CFR.SW": "Richemont (luxe, Cartier)",
        "LONN.SW": "Lonza (production pharmaceutique)",
        "SIKA.SW": "Sika (chimie du bâtiment)",
        "HOLN.SW": "Holcim (ciment)",
        "ALC": "Alcon (ophtalmologie, Suisse)",
        "SREN.SW": "Swiss Re (réassurance)",
    },
    "Actions Asie": {
        "TSM": "TSMC (Taïwan, fabricant de puces)",
        "2317.TW": "Foxconn (Taïwan, assemblage électronique)",
        "2454.TW": "MediaTek (Taïwan, puces)",
        "005930.KS": "Samsung Electronics (Corée du Sud)",
        "000660.KS": "SK Hynix (Corée du Sud, mémoire)",
        "7203.T": "Toyota (Japon, automobile)",
        "6758.T": "Sony (Japon, électronique et jeux)",
        "8306.T": "Mitsubishi UFJ (Japon, banque)",
        "6861.T": "Keyence (Japon, capteurs)",
        "8035.T": "Tokyo Electron (Japon, machines pour puces)",
        "6501.T": "Hitachi (Japon, industrie)",
        "9983.T": "Fast Retailing (Japon, Uniqlo)",
        "7974.T": "Nintendo (Japon, jeux vidéo)",
        "9984.T": "SoftBank Group (Japon, investissements tech)",
        "7011.T": "Mitsubishi Heavy Industries (Japon, industrie et défense)",
        "0700.HK": "Tencent (Chine, internet et jeux)",
        "9988.HK": "Alibaba (Chine, e-commerce et cloud)",
        "1810.HK": "Xiaomi (Chine, smartphones)",
        "3690.HK": "Meituan (Chine, livraison)",
        "1211.HK": "BYD (Chine, voitures électriques)",
        "300750.SZ": "CATL (Chine, batteries)",
        "600519.SS": "Kweichow Moutai (Chine, spiritueux)",
        "1398.HK": "ICBC (Chine, banque)",
        "0941.HK": "China Mobile (Chine, télécoms)",
        "PDD": "PDD Holdings (Chine, Temu)",
        "RELIANCE.NS": "Reliance Industries (Inde, conglomérat)",
        "HDFCBANK.NS": "HDFC Bank (Inde, banque)",
        "TCS.NS": "Tata Consultancy Services (Inde, informatique)",
        "INFY.NS": "Infosys (Inde, informatique)",
        "ICICIBANK.NS": "ICICI Bank (Inde, banque)",
        "BHARTIARTL.NS": "Bharti Airtel (Inde, télécoms)",
        "D05.SI": "DBS (Singapour, banque)",
            "8058.T": "Mitsubishi Corporation (négoce, Japon)",
        "8001.T": "Itochu (négoce, Japon)",
        "8031.T": "Mitsui & Co (négoce, Japon)",
        "6098.T": "Recruit (emploi en ligne, Indeed)",
        "4063.T": "Shin-Etsu Chemical (silicium)",
        "9432.T": "NTT (télécoms, Japon)",
        "9433.T": "KDDI (télécoms, Japon)",
        "8316.T": "Sumitomo Mitsui Financial (banque)",
        "8411.T": "Mizuho (banque)",
        "4502.T": "Takeda (médicaments)",
        "4568.T": "Daiichi Sankyo (médicaments)",
        "6367.T": "Daikin (climatisation)",
        "6902.T": "Denso (pièces auto)",
        "7267.T": "Honda (automobile)",
        "6981.T": "Murata (composants électroniques)",
        "6273.T": "SMC (automatisation)",
        "4519.T": "Chugai Pharmaceutical (médicaments)",
        "8766.T": "Tokio Marine (assurance)",
        "6954.T": "Fanuc (robots industriels)",
        "7741.T": "HOYA (optique et verre)",
        "6503.T": "Mitsubishi Electric (électronique industrielle)",
        "4661.T": "Oriental Land (Disneyland Tokyo)",
        "2914.T": "Japan Tobacco (tabac)",
        "6146.T": "Disco (machines à puces)",
        "6857.T": "Advantest (test de puces)",
        "0939.HK": "China Construction Bank (banque)",
        "3988.HK": "Bank of China (banque)",
        "1299.HK": "AIA (assurance, Asie)",
        "0388.HK": "Hong Kong Exchanges (Bourse)",
        "2318.HK": "Ping An (assurance, Chine)",
        "0883.HK": "CNOOC (pétrole en mer, Chine)",
        "0857.HK": "PetroChina (pétrole, Chine)",
        "9618.HK": "JD.com (commerce en ligne, Chine)",
        "9999.HK": "NetEase (jeux vidéo, Chine)",
        "9888.HK": "Baidu (moteur de recherche et IA, Chine)",
        "2020.HK": "Anta Sports (sport, Chine)",
        "0016.HK": "Sun Hung Kai Properties (immobilier, Hong Kong)",
        "2269.HK": "WuXi Biologics (production biotech, Chine)",
        "1088.HK": "China Shenhua (charbon, Chine)",
        "3968.HK": "China Merchants Bank (banque)",
        "BAJFINANCE.NS": "Bajaj Finance (crédit, Inde)",
        "LT.NS": "Larsen & Toubro (BTP et ingénierie, Inde)",
        "HINDUNILVR.NS": "Hindustan Unilever (produits de consommation, Inde)",
        "ITC.NS": "ITC (tabac et consommation, Inde)",
        "SBIN.NS": "State Bank of India (banque)",
        "KOTAKBANK.NS": "Kotak Mahindra Bank (banque, Inde)",
        "SUNPHARMA.NS": "Sun Pharma (médicaments génériques, Inde)",
        "MARUTI.NS": "Maruti Suzuki (automobile, Inde)",
        "HCLTECH.NS": "HCL Technologies (services informatiques, Inde)",
        "M&M.NS": "Mahindra & Mahindra (automobile et tracteurs, Inde)",
        "2308.TW": "Delta Electronics (alimentations électriques, Taïwan)",
        "2382.TW": "Quanta Computer (serveurs IA, Taïwan)",
        "2881.TW": "Fubon Financial (finance, Taïwan)",
        "2412.TW": "Chunghwa Telecom (télécoms, Taïwan)",
        "3711.TW": "ASE Technology (assemblage de puces, Taïwan)",
        "005380.KS": "Hyundai Motor (automobile, Corée)",
        "035420.KS": "Naver (internet, Corée)",
        "207940.KS": "Samsung Biologics (production biotech, Corée)",
        "105560.KS": "KB Financial (banque, Corée)",
        "O39.SI": "OCBC (banque, Singapour)",
        "U11.SI": "UOB (banque, Singapour)",
        "BBCA.JK": "Bank Central Asia (banque, Indonésie)",
        "BBRI.JK": "Bank Rakyat Indonesia (banque, Indonésie)",
    },
    "Actions Océanie": {
        "BHP.AX": "BHP (Australie, mines)",
        "CBA.AX": "Commonwealth Bank (Australie, banque)",
        "CSL.AX": "CSL (Australie, biotechnologies)",
        "NAB.AX": "National Australia Bank",
        "WES.AX": "Wesfarmers (Australie, distribution)",
        "RIO.AX": "Rio Tinto (Australie, mines)",
            "WBC.AX": "Westpac (banque, Australie)",
        "ANZ.AX": "ANZ (banque, Australie)",
        "MQG.AX": "Macquarie (banque d'affaires, Australie)",
        "GMG.AX": "Goodman Group (entrepôts, Australie)",
        "WDS.AX": "Woodside (gaz, Australie)",
    },
    "Actions Amérique latine": {
        "MELI": "MercadoLibre (Argentine, e-commerce)",
        "NU": "Nubank (Brésil, banque en ligne)",
        "VALE": "Vale (Brésil, mines)",
        "PBR": "Petrobras (Brésil, pétrole)",
        "ITUB": "Itaú Unibanco (Brésil, banque)",
        "WALMEX.MX": "Walmart de México (Mexique)",
        "SQM": "SQM (Chili, lithium)",
            "ABEV": "Ambev (bière, Brésil)",
        "WEGE3.SA": "WEG (moteurs électriques, Brésil)",
        "BAP": "Credicorp (banque, Pérou)",
        "GFNORTEO.MX": "Banorte (banque, Mexique)",
        "AMXB.MX": "América Movil (télécoms, Mexique)",
    },
    "Actions Afrique et Moyen-Orient": {
        "2222.SR": "Saudi Aramco (Arabie saoudite, pétrole)",
        "1120.SR": "Al Rajhi Bank (Arabie saoudite)",
        "NPN.JO": "Naspers (Afrique du Sud, investissements tech)",
        "FSR.JO": "FirstRand (Afrique du Sud, banque)",
        "CHKP": "Check Point (Israël, cybersécurité)",
        "TEVA": "Teva (Israël, médicaments génériques)",
            "2010.SR": "SABIC (chimie, Arabie saoudite)",
        "7010.SR": "STC (télécoms, Arabie saoudite)",
        "MTN.JO": "MTN Group (télécoms, Afrique)",
        "SBK.JO": "Standard Bank (banque, Afrique du Sud)",
    },
}

# GROUPES décrit la nature de chaque actif (sert au calcul du risque, plus bas).
# CATEGORIES est le rangement affiché dans l'appli : 8 catégories au lieu de 13.
CATEGORIES = {
    "Marchés de base": "ETF monde et grands indices",
    "Styles et facteurs": "ETF monde et grands indices",
    "Pays et régions": "ETF pays et régions",
    "Secteurs et dividendes": "ETF secteurs et thèmes",
    "ETF thématiques croissance": "ETF secteurs et thèmes",
    "Obligations et diversifiants": "Obligations",
    "Matières premières": "Or, matières premières et Bitcoin",
    "Actions Amérique du Nord": "Actions Amériques",
    "Actions Amérique latine": "Actions Amériques",
    "Actions Europe": "Actions Europe, Afrique et Moyen-Orient",
    "Actions Afrique et Moyen-Orient": "Actions Europe, Afrique et Moyen-Orient",
    "Actions Asie": "Actions Asie-Pacifique",
    "Actions Océanie": "Actions Asie-Pacifique",
}
# Exceptions : actifs rangés ailleurs que leur groupe d'origine
CATEGORIE_ACTIF = {
    "GLD": "Or, matières premières et Bitcoin", "IBIT": "Or, matières premières et Bitcoin",
    "TLT": "Obligations", "VNQ": "ETF secteurs et thèmes", "LIT": "ETF secteurs et thèmes",
    "SCHD": "ETF monde et grands indices",
}
NATURE = {}  # ticker -> groupe d'origine (risque)
UNIVERS = {}
for groupe, actifs in GROUPES.items():
    for ticker, nom in actifs.items():
        NATURE[ticker] = groupe
        UNIVERS[ticker] = (nom, CATEGORIE_ACTIF.get(ticker, CATEGORIES[groupe]))

# Rendement long terme "normal" supposé (% par an) : point de départ de l'estimation.
RENDEMENT_REFERENCE = {"GLD": 4.0, "TLT": 4.0, "IEF": 4.0, "AGG": 4.0, "SHY": 3.5, "TIP": 4.0,
                       "LQD": 4.5, "HYG": 5.0, "EMB": 5.5}
# Matières premières (hors actions minières comme LIT) : même référence prudente de 4 %.
RENDEMENT_REFERENCE.update({t: 4.0 for t in GROUPES["Matières premières"] if t != "LIT"})
RENDEMENT_REFERENCE_DEFAUT = 7.0

# Points de risque ajoutés pour le manque de diversification
# (une seule entreprise ou un seul thème = risque plus concentré).
AJUSTEMENT_RISQUE = {
    "Marchés de base": 0,
    "Pays et régions": 0,
    "Styles et facteurs": 0,
    "Obligations et diversifiants": 0,
    "Matières premières": 5,
    "Secteurs et dividendes": 0,
    "ETF thématiques croissance": 5,
}
AJUSTEMENT_RISQUE.update({g: 10 for g in GROUPES if g.startswith("Actions ")})

# Indices de volatilité (« indices de la peur ») et les actifs qu'ils mesurent directement.
# Un indice qui n'est plus publié par Yahoo est ignoré sans erreur.
INDICES_VOLATILITE = {
    "^VIX": ("VIX", ["SPY", "PSP5.PA", "IWDA.AS", "CW8.PA"]),
    "^VXN": ("VXN", ["QQQ", "PUST.PA"]),
    "^RVX": ("RVX", ["IWM"]),
    "^V2TX": ("VSTOXX", ["VGK", "EWG", "EWQ"]),
    "^VXEEM": ("VXEEM", ["EEM"]),
    "^VXEWZ": ("VXEWZ", ["EWZ"]),
    "^VXFXI": ("VXFXI", ["MCHI"]),
    "^INDIAVIX": ("India VIX", ["INDA"]),
    "^GVZ": ("GVZ", ["GLD"]),
    "^VXSLV": ("VXSLV", ["SLV"]),
    "^OVX": ("OVX", ["USO"]),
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
REFERENCE_MONDE = "URTH"  # MSCI World : téléchargé pour la corrélation, pas affiché


def telecharger_donnees():
    # threads=False : en parallèle, le cache de yfinance peut se bloquer ("database is locked")
    brut = yf.download(list(UNIVERS) + [REFERENCE_MONDE], period="max", auto_adjust=True, progress=False, threads=False)
    prix = nettoyer_prix(brut["Close"]).ffill().dropna(how="all")
    volumes = brut["Volume"]
    return prix, volumes


SAUT_MAX = np.log(3)  # x3 ou /3 en une séance : erreur de cotation (unité, division non ajustée)
PIC = 0.4  # +49 % / -33 % effacé le lendemain : pic d'un jour, erreur aussi


def nettoyer_prix(prix):
    """Corrige les erreurs fréquentes des historiques Yahoo : cours nuls ou négatifs,
    pics d'un jour, changement d'unité (pence/livres) ou division d'actions non ajustée.
    Le saut suspect est neutralisé et l'historique antérieur est recalé sur le cours actuel."""
    propre = prix.copy()
    for t in prix.columns:
        s = prix[t].dropna()
        s = s[s > 0]
        if len(s) < 2:
            continue
        lr = np.log(s / s.shift(1)).fillna(0.0)
        suivant = lr.shift(-1).fillna(0.0)
        pic = (lr.abs() > PIC) & (suivant.abs() > PIC * 0.75) & (lr * suivant < 0)
        sauts = (lr.abs() > SAUT_MAX) | pic | pic.shift(1, fill_value=False)
        if sauts.any():
            print(f"{t} : {int(sauts.sum())} saut(s) de cours corrigé(s), ex. {lr[sauts].index[0].date()}")
            lr[sauts] = 0.0
        cumul = lr.cumsum()
        propre[t] = (s.iloc[-1] * np.exp(cumul - cumul.iloc[-1])).reindex(prix.index)
    return propre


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
    """Capitalisation (actions) ou encours (ETF), et devise de cotation, si disponibles."""
    try:
        info = yf.Ticker(ticker).info or {}
        taille = info.get("marketCap") or info.get("totalAssets")
        return (float(taille) if taille else np.nan), info.get("currency") or "USD"
    except Exception:
        return np.nan, "USD"


def taux_usd(devises):
    """Valeur en dollars d'une unité de chaque devise (GBp, ZAc, ILA et USX sont des centièmes)."""
    base = {"GBp": "GBP", "ZAc": "ZAR", "ILA": "ILS", "USX": "USD"}
    centiemes = {"GBp", "ZAc", "ILA", "USX"}
    besoins = sorted({base.get(d, d) for d in devises if d} - {"USD"})
    taux = {"USD": 1.0}
    if besoins:
        try:
            fx = yf.download([f"{c}USD=X" for c in besoins], period="10d", auto_adjust=False, progress=False, threads=False)["Close"]
            for c in besoins:
                if f"{c}USD=X" in fx and fx[f"{c}USD=X"].notna().any():
                    taux[c] = float(fx[f"{c}USD=X"].dropna().iloc[-1])
        except Exception:
            pass
    return {d: taux.get(base.get(d, d), np.nan) / (100 if d in centiemes else 1) for d in devises if d}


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
        taille, devise = lire_taille(t)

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
            "Corrélation monde": hebdo[t].corr(hebdo[REFERENCE_MONDE], min_periods=26) if REFERENCE_MONDE in hebdo else np.nan,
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
            "_taille": taille,
            "Devise": devise,
        })
    df = pd.DataFrame(lignes).set_index("Ticker")
    # volume et taille en dollars, pour comparer des actions cotées en yens, euros, livres...
    fx = df["Devise"].map(taux_usd(df["Devise"].unique()))
    df["Taux USD"] = fx  # valeur d'une unité en dollars : l'appli convertit les cours en € ou en $
    df["_volume_dollars"] *= fx
    df["_taille"] *= fx
    return df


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
    ajustement = pd.Series([AJUSTEMENT_RISQUE.get(NATURE.get(t), 0) for t in df.index], index=df.index)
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
    "Perf 6 mois %", "Perf annuelle 3 ans %", "Données depuis", "Dernier cours", "Devise", "Taux USD",
]


SCORES_VEILLE = ["Score rendement/risque", "Score rentabilité", "Score risque", "Score popularité"]


def scores_veille(ancien="data/appli.json"):
    """Sous-scores de la mise à jour précédente (fichier encore en place avant d'être remplacé),
    pour que l'appli montre qui monte ou descend dans le classement. Relancé le même jour : garde la vraie veille."""
    try:
        j = json.load(open(ancien, encoding="utf-8"))
        c = j["cols"]
        if j.get("genere_le") == datetime.date.today().isoformat():
            k = c.index("Veille")
            return {r[0]: r[k] for r in j["rows"] if r[k]}
        k = [c.index(x) for x in SCORES_VEILLE]
        return {r[0]: [r[i] for i in k] for r in j["rows"]}
    except (OSError, ValueError, KeyError):
        return {}


def exporter_appli(df, chemin, vol=()):
    """Fichier compact copié chaque jour dans la base partagée de l'appli."""
    d = df.reset_index()[COLONNES_APPLI].round(1)
    d["Corrélation monde"] = df["Corrélation monde"].round(2).values
    d["Dernier cours"] = df["Dernier cours"].round(2).values
    d["Taux USD"] = [float(f"{x:.6g}") if pd.notna(x) else None for x in df["Taux USD"]]
    d["Données depuis"] = d["Données depuis"].astype(str)
    v = scores_veille()
    d["Veille"] = [v.get(x) for x in d["Ticker"]]
    t = json.loads(d.to_json(orient="split", index=False))
    lignes = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in t["data"])
    with open(chemin, "w", encoding="utf-8") as f:
        f.write('{"genere_le":"%s","cols":%s,"vol":%s,"rows":[\n%s\n]}\n' % (
            datetime.date.today().isoformat(), json.dumps(t["columns"], ensure_ascii=False),
            json.dumps(list(vol), ensure_ascii=False, separators=(",", ":")), lignes))


def exporter_historique(prix, chemin):
    """Historique compact pour les graphiques de l'appli (une ligne par actif).
    Valeurs = écart logarithmique au dernier cours (x1000 jours, x100 semaines et mois), arrondi,
    puis stocké en différences successives : la première valeur est le niveau, les suivantes les variations."""
    lignes = []
    for t in UNIVERS:
        if t not in prix:
            continue
        s = prix[t].dropna()
        if len(s) < 260:
            continue
        dernier = s.iloc[-1]
        def code(x, k):
            niv = [int(round(k * np.log(v / dernier))) for v in x]
            return niv[:1] + [b - a for a, b in zip(niv, niv[1:])]
        jours = s.iloc[-22:]
        semaines = s.resample("W-FRI").last().dropna().iloc[-52:]
        mois = s.resample("ME").last().dropna().iloc[-120:]
        ecarts = [int(x) for x in np.diff(jours.index.values).astype("timedelta64[D]").astype(int)]
        lignes.append(json.dumps({
            "t": t, "dernier": round(float(dernier), 4),
            "j": {"debut": str(jours.index[0].date()), "ecarts": ecarts, "v": code(jours, 1000)},
            "s": {"fin": str(semaines.index[-1].date()), "v": code(semaines, 100)},
            "m": {"fin": str(mois.index[-1].date())[:7], "v": code(mois, 100)},
        }, separators=(",", ":")))
    entete = '{"genere_le":"%s","actifs":[\n' % datetime.date.today().isoformat()
    with open(chemin, "w", encoding="utf-8") as f:
        f.write(entete + ",\n".join(lignes) + "\n]}\n")
    # 3 morceaux (un actif sur trois) : la tâche planifiée en publie un par jour, pour relire moins de texte à chaque fois
    base = chemin[:-5]
    for k in range(3):
        with open(f"{base}-{k + 1}.json", "w", encoding="utf-8") as f:
            f.write(entete + ",\n".join(lignes[k::3]) + "\n]}\n")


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
