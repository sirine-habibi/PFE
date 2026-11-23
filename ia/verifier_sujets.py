
import os
from collections import Counter

base = r"C:\Users\sirin\Desktop\PFE\ia\datasets\NTHU-DDD"

for dossier in ["drowsy", "notdrowsy"]:
    chemin = os.path.join(base, dossier)
    fichiers = os.listdir(chemin)

    sujets = Counter(
        f.split("_")[0]
        for f in fichiers
        if f.lower().endswith((".jpg", ".jpeg", ".png"))
    )

    print(f"\nClasse : {dossier}")
    print("Nombre d'images :", sum(sujets.values()))
    print("Images par sujet :")

    for sujet, nombre in sorted(sujets.items()):
        print(f"  Sujet {sujet} : {nombre}")
