
from pathlib import Path
import shutil

# Dataset original
SOURCE = Path(r"C:\Users\sirin\Desktop\PFE\ia\datasets\archive (3)")

# Nouveau dossier de travail
DEST = Path(r"C:\Users\sirin\Desktop\PFE\ia\datasets\emotions_clean")

if not SOURCE.exists():
    print("ERREUR : dossier source introuvable.")
    raise SystemExit

if DEST.exists():
    print("Le dossier emotions_clean existe déjà.")
    print("Aucune modification effectuée.")
    raise SystemExit

DEST.mkdir(parents=True)

# Copier le fichier des annotations
csv_source = SOURCE / "labels.csv"
if csv_source.exists():
    shutil.copy2(csv_source, DEST / "labels.csv")

# Copier les dossiers Train et Test sans modifier l'original
for split in ("Train", "Test"):
    dossier = SOURCE / split

    if dossier.exists():
        shutil.copytree(dossier, DEST / split)
        print(f"{split} : copie terminée")
    else:
        print(f"ATTENTION : dossier {split} introuvable")

print("\nCopie terminée.")
print("Dossier créé :", DEST)
print("Le dataset original n'a pas été modifié.")
