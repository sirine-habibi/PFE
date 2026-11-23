
from pathlib import Path
import hashlib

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

train_par_hash = {}

for fichier in train.rglob("*"):
    if fichier.is_file():
        train_par_hash.setdefault(empreinte(fichier), []).append(fichier)

memes_chemins = 0
chemins_differents = 0
exemples_differents = []

for fichier_test in test.rglob("*"):
    if not fichier_test.is_file():
        continue

    h = empreinte(fichier_test)

    if h in train_par_hash:
        for fichier_train in train_par_hash[h]:
            chemin_train = fichier_train.relative_to(train)
            chemin_test = fichier_test.relative_to(test)

            if chemin_train == chemin_test:
                memes_chemins += 1
            else:
                chemins_differents += 1
                if len(exemples_differents) < 10:
                    exemples_differents.append(
                        (str(chemin_train), str(chemin_test))
                    )

print("Paires avec le même chemin :", memes_chemins)
print("Paires avec des chemins différents :", chemins_differents)

print("\nExemples de chemins différents :")
for a, b in exemples_differents:
    print("TRAIN :", a)
    print("TEST  :", b)
    print()

print("Aucun fichier supprimé ou modifié.")
