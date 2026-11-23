import os
import hashlib

base = "datasets/emotions_v2"
extensions = (".jpg", ".jpeg", ".png")

def empreintes(dossier):
    resultat = set()
    for racine, _, fichiers in os.walk(dossier):
        for nom in fichiers:
            if nom.lower().endswith(extensions):
                chemin = os.path.join(racine, nom)
                h = hashlib.sha256()
                with open(chemin, "rb") as f:
                    for bloc in iter(lambda: f.read(1024 * 1024), b""):
                        h.update(bloc)
                resultat.add(h.hexdigest())
    return resultat

train = empreintes(os.path.join(base, "Train"))
test = empreintes(os.path.join(base, "Test"))

print("Images uniques Train :", len(train))
print("Images uniques Test :", len(test))
print("Doublons exacts entre Train et Test :", len(train & test))

