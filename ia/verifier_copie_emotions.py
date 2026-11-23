
from pathlib import Path

BASE = Path(r"C:\Users\sirin\Desktop\PFE\ia\datasets\emotions_clean")

for split in ["Train", "Test"]:
    dossier = BASE / split

    print(f"\n--- {split} ---")

    if not dossier.exists():
        print("ERREUR : dossier introuvable")
        continue

    total = 0

    for emotion in sorted(dossier.iterdir()):
        if emotion.is_dir():
            nombre = sum(
                1 for fichier in emotion.iterdir()
                if fichier.is_file()
            )
            total += nombre
            print(f"{emotion.name}: {nombre} fichiers")

    print(f"Total {split}: {total} fichiers")

csv = BASE / "labels.csv"
print("\nFichier labels.csv :", "Présent" if csv.exists() else "Absent")
