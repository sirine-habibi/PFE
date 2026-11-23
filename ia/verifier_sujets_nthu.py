import os

BASE = "datasets/NTHU-DDD"

for classe in ("drowsy", "notdrowsy"):
    dossier = os.path.join(BASE, classe)
    sujets = {}

    for nom in os.listdir(dossier):
        if nom.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")):
            sujet = nom.split("_")[0]
            sujets[sujet] = sujets.get(sujet, 0) + 1

    print("\n", classe)
    for sujet, nombre in sorted(sujets.items()):
        print(f"Sujet {sujet} : {nombre} images")
