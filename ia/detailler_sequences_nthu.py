import os
from collections import defaultdict

BASE = "datasets/NTHU-DDD"

for classe in ("drowsy", "notdrowsy"):
    groupes = defaultdict(int)

    for nom in os.listdir(os.path.join(BASE, classe)):
        if not nom.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
            continue

        parties = nom.split("_")
        if len(parties) >= 4:
            sequence = "_".join(parties[:3])
            groupes[sequence] += 1

    print("\nClasse :", classe)
    print("Nombre de séquences :", len(groupes))
    for sequence, nombre in sorted(groupes.items()):
        print(f"{sequence} : {nombre} images")
