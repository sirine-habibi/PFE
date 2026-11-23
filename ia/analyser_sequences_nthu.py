import os
from collections import Counter

BASE = "datasets/NTHU-DDD"

for classe in ("drowsy", "notdrowsy"):
    dossier = os.path.join(BASE, classe)
    sujets = Counter()
    sequences = Counter()

    for nom in os.listdir(dossier):
        if not nom.lower().endswith(".jpg"):
            continue

        parties = nom.split("_")
        if len(parties) >= 4:
            sujets[parties[0]] += 1
            sequences["_".join(parties[:3])] += 1

    print("\nClasse :", classe)
    print("Identifiants distincts :", len(sujets))
    print("Identifiants les plus fréquents :", sujets.most_common(10))
    print("Préfixes de séquence distincts :", len(sequences))
    print("Préfixes les plus fréquents :", sequences.most_common(10))
