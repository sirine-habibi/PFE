import os
import csv
import shutil

BASE = "datasets/Student-engagement-dataset"
DEST = "datasets/Student-engagement-clean"
RAPPORT = "datasets/conflits_engagement_a_exclure.csv"

with open(RAPPORT, encoding="utf-8-sig", newline="") as f:
    exclus = {row["chemin_relatif"] for row in csv.DictReader(f)}

copies = 0
ignorees = 0

for racine, _, fichiers in os.walk(BASE):
    for nom in fichiers:
        if not nom.lower().endswith(".jpg"):
            continue

        source = os.path.join(racine, nom)
        relatif = os.path.relpath(source, BASE)

        if relatif in exclus:
            ignorees += 1
            continue

        destination = os.path.join(DEST, relatif)
        os.makedirs(os.path.dirname(destination), exist_ok=True)
        shutil.copy2(source, destination)
        copies += 1

print("Images copiées :", copies)
print("Images exclues :", ignorees)
print("Dossier créé :", DEST)
