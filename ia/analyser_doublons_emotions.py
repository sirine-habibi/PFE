
from pathlib import Path
import hashlib
import csv

BASE = Path(
    r"C:\Users\sirin\Desktop\PFE\ia\datasets\emotions_clean"
)

def empreinte(fichier):
    h = hashlib.sha256()
    with fichier.open("rb") as f:
        for bloc in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloc)
    return h.hexdigest()

train = BASE / "Train"
test = BASE / "Test"

# Index des images Train par empreinte
index_train = {}

for fichier in train.rglob("*"):
    if fichier.is_file():
        h = empreinte(fichier)
        index_train.setdefault(h, []).append(fichier)

rapport = BASE / "doublons_a_traiter.csv"
nb_paires = 0
hash_communs = 0

with rapport.open("w", newline="", encoding="utf-8-sig") as f:
    writer = csv.writer(f, delimiter=";")
    writer.writerow([
        "empreinte_sha256",
        "image_train",
        "image_test",
        "meme_chemin_relatif"
    ])

    for fichier_test in test.rglob("*"):
        if not fichier_test.is_file():
            continue

        h = empreinte(fichier_test)

        if h not in index_train:
            continue

        hash_communs += 1

        for fichier_train in index_train[h]:
            nb_paires += 1
            chemin_train = fichier_train.relative_to(train)
            chemin_test = fichier_test.relative_to(test)

            writer.writerow([
                h,
                str(chemin_train),
                str(chemin_test),
                chemin_train == chemin_test
            ])

print("Nombre total de paires :", nb_paires)
print("Nombre de fichiers Test concernés :", hash_communs)
print("Rapport créé :", rapport)
print("Aucune image supprimée ou modifiée.")
