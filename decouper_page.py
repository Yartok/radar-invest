"""Découpe la page de l'appli en 3 fichiers : site/index.html (balisage, petit), site/style.css et site/app.js.
Les tâches planifiées doivent republier index.html à chaque publication : il doit rester petit."""
import re, sys
src = open(sys.argv[1], encoding="utf-8").read()
css = re.search(r"<style>(.*?)</style>", src, re.S)
js = re.search(r"<script>(.*?)</script>", src, re.S)
assert css and js and src.count("<style>") == 1 and src.count("<script>") == 1
page = src.replace(css.group(0), '<link rel="stylesheet" href="style.css">').replace(js.group(0), '<script src="app.js"></script>')
import os; os.makedirs("site", exist_ok=True)
open("site/index.html", "w", encoding="utf-8").write(page)
open("site/style.css", "w", encoding="utf-8").write(css.group(1).strip() + "\n")
open("site/app.js", "w", encoding="utf-8").write(js.group(1).strip() + "\n")
print(len(page), len(css.group(1)), len(js.group(1)))
