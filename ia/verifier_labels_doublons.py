
from pathlib import Path
import csv
import pandas as pd

BASE = Path(
    r"C:\Users\sirin\Desktop\PFE\ia\datasets\emotions_clean"
)

CSV_LABELS = BASE / "labels.csv"
CSV_DOUBLONS = BASE / "doublons_a_traiter.csv"

labels = pd.read_csv(CSV_LABELS)
doublons = pd.read_csv(CSV_DOUBLONS, sep=";")

# Associer chaque chemin relatif à son label CSV
labels["pth"] = labels["pth"].astype(str).str.replace("\\", "/", regex=False)
labels_par_chemin = dict(zip(labels["pth"], labels["label"]))

def trouver_label(chemin):
    chemin = str(chemin).replace("\\", "/")
    return labels_par_chemin.get(chemin)

nb_comparables = 0
nb_differents = 0
exemples = []

for _, ligne in doublons.iterrows():
    label_train = trouver_label(ligne["image_train"])
    label_test = trouver_label(ligne["image_test"])

    if label_train is None or label_test is None:
        continue

    nb_comparables += 1

    if label_train != label_test:
        nb_differents += 1

        if len(exemples) < 10:
            exemples.append(
                (ligne["image_train"], label_train,
                 ligne["image_test"], label_test)
            )

print("Paires avec deux labels disponibles :", nb_comparables)
print("Paires avec des labels différents :", nb_differents)

print("\nExemples de labels différents :")
for train_path, label_train, test_path, label_test in exemples:
    print(f"TRAIN : {train_path} -> {label_train}")
    print(f"TEST  : {test_path} -> {label_test}")
    print()

print("Aucun fichier modifié.")
