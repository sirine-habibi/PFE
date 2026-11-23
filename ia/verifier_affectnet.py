
import os

base = r"C:\Users\sirin\Desktop\PFE\ia\datasets\archive (3)"
extensions = (".jpg", ".jpeg", ".png", ".bmp")

for split in ["Train", "Test"]:
    print(f"\n--- {split} ---")
    dossier_split = os.path.join(base, split)
    total = 0

    for emotion in sorted(os.listdir(dossier_split)):
        chemin = os.path.join(dossier_split, emotion)

        if os.path.isdir(chemin):
            nombre = sum(
                1 for fichier in os.listdir(chemin)
                if fichier.lower().endswith(extensions)
            )
            print(f"{emotion}: {nombre}")
            total += nombre

    print("Total :", total)
