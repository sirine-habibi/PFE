import os
from collections import defaultdict

BASE = "datasets/NTHU-DDD"
fichiers = defaultdict(list)

for classe in ("drowsy", "notdrowsy"):
    dossier = os.path.join(BASE, classe)

    for nom in os.listdir(dossier):
        if nom.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
            fichiers[nom].append(classe)

conflits = {nom: classes for nom, classes in fichiers.items() if len(classes) > 1}

print("Noms présents dans les deux classes :", len(conflits))
for nom, classes in list(conflits.items())[:20]:
    print(nom, "=>", classes)
