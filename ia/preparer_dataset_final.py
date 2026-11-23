import os
import shutil
import hashlib
import pandas as pd
from collections import defaultdict

BASE = "datasets/emotions_clean"
SORTIE = "datasets/emotions_final"
CLASSES = ["anger", "contempt", "disgust", "fear",
           "happy", "neutral", "sad", "surprise"]

if os.path.exists(SORTIE):
    raise SystemExit(
        f"ARRET : le dossier {SORTIE} existe déjà. "
        "Renomme-le ou choisis un autre nom avant de continuer."
    )

audit = pd.read_csv(f"{BASE}/audit_final_emotions.csv")
audit["chemin_relatif"] = (
    audit["chemin_relatif"].astype(str)
    .str.replace("\\", "/", regex=False)
)

# Garder uniquement les images concordantes
valides = audit[audit["statut"] == "annotation_concordante"].copy()

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for bloc in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloc)
    return h.hexdigest()

# Regrouper les images concordantes par empreinte réelle
groupes = defaultdict(list)
for _, r in valides.iterrows():
    chemin = r["chemin_relatif"]
    source = os.path.join(BASE, r["split"], *chemin.split("/"))
    if os.path.isfile(source):
        groupes[sha256(source)].append({
            "split": r["split"],
            "classe": r["classe_dossier"],
            "chemin": chemin,
            "source": source
        })

os.makedirs(SORTIE)
rapport = []
compteur = {"Train": 0, "Test": 0}

for empreinte, images in groupes.items():
    # Tous les fichiers d'un groupe sont identiques :
    # garder une seule copie, dans un seul ensemble.
    images = sorted(images, key=lambda x: (
        x["split"] != "Train", x["chemin"]
    ))
    choisi = images[0]

    # Si les mêmes pixels apparaissent sous des classes différentes,
    # ne pas choisir arbitrairement une émotion.
    classes_groupe = {im["classe"] for im in images}
    if len(classes_groupe) != 1:
        for im in images:
            rapport.append({
                "chemin": im["chemin"],
                "split_original": im["split"],
                "classe": im["classe"],
                "sha256": empreinte,
                "decision": "exclue_doublon_classes_differentes"
            })
        continue

    for im in images:
        rapport.append({
            "chemin": im["chemin"],
            "split_original": im["split"],
            "classe": im["classe"],
            "sha256": empreinte,
            "decision": (
                "conservee"
                if im is choisi else "exclue_doublon_exact"
            )
        })

    destination = os.path.join(
        SORTIE, choisi["split"], choisi["classe"],
        os.path.basename(choisi["source"])
    )
    os.makedirs(os.path.dirname(destination), exist_ok=True)
    shutil.copy2(choisi["source"], destination)
    compteur[choisi["split"]] += 1

# Créer le rapport des décisions
pd.DataFrame(rapport).to_csv(
    os.path.join(SORTIE, "rapport_nettoyage.csv"),
    index=False, encoding="utf-8-sig"
)

print("Nettoyage terminé.")
print("Dossier créé :", SORTIE)
print("Images Train :", compteur["Train"])
print("Images Test :", compteur["Test"])
print("Rapport :", os.path.join(SORTIE, "rapport_nettoyage.csv"))
