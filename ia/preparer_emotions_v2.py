import os
import hashlib
import shutil
import pandas as pd
from collections import defaultdict
from sklearn.model_selection import train_test_split

BASE = "datasets/emotions_clean"
SORTIE = "datasets/emotions_v2"
CLASSES = ["anger", "contempt", "disgust", "fear",
           "happy", "neutral", "sad", "surprise"]
EXTENSIONS = (".jpg", ".jpeg", ".png")

if os.path.exists(SORTIE):
    raise SystemExit(f"ARRET : {SORTIE} existe déjà.")

audit = pd.read_csv(os.path.join(BASE, "audit_final_emotions.csv"))
valides = audit[audit["statut"] == "annotation_concordante"].copy()

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for bloc in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloc)
    return h.hexdigest()

groupes = defaultdict(list)
rapport = []

for _, r in valides.iterrows():
    split = str(r["split"])
    classe = str(r["classe_dossier"])
    relatif = str(r["chemin_relatif"]).replace("\\", "/")
    source = os.path.join(BASE, split, *relatif.split("/"))

    if classe not in CLASSES or not os.path.isfile(source):
        rapport.append({
            "chemin": relatif, "split_original": split,
            "classe": classe, "decision": "fichier_introuvable_ou_classe_invalide"
        })
        continue

    groupes[sha256(source)].append({
        "split": split, "classe": classe,
        "chemin": relatif, "source": source
    })

# Exclure les groupes d'images identiques associés à des classes différentes.
images_uniques = []
for empreinte, groupe in groupes.items():
    classes_groupe = {im["classe"] for im in groupe}

    if len(classes_groupe) != 1:
        for im in groupe:
            rapport.append({
                "chemin": im["chemin"], "split_original": im["split"],
                "classe": im["classe"], "sha256": empreinte,
                "decision": "exclue_doublon_classes_differentes"
            })
        continue

    groupe = sorted(groupe, key=lambda im: (
        im["split"] != "Train", im["chemin"]
    ))
    choisi = groupe[0]
    images_uniques.append({
        **choisi, "sha256": empreinte
    })

    for im in groupe:
        rapport.append({
            "chemin": im["chemin"], "split_original": im["split"],
            "classe": im["classe"], "sha256": empreinte,
            "decision": "candidate_unique" if im is choisi
                        else "exclue_doublon_exact"
        })

# Répartir les images uniques par classe, avec un test de 20 %.
os.makedirs(SORTIE)
for split in ("Train", "Test"):
    for classe in CLASSES:
        os.makedirs(os.path.join(SORTIE, split, classe), exist_ok=True)

df = pd.DataFrame(images_uniques)
if df.empty:
    raise SystemExit("Aucune image valide à répartir.")

for classe in CLASSES:
    sous = df[df["classe"] == classe].copy()

    if len(sous) < 2:
        raise SystemExit(
            f"Pas assez d'images pour répartir la classe {classe}: {len(sous)}"
        )

    train, test = train_test_split(
        sous, test_size=0.20, random_state=42, shuffle=True
    )

    for split, partie in (("Train", train), ("Test", test)):
        for _, im in partie.iterrows():
            destination = os.path.join(
                SORTIE, split, im["classe"],
                os.path.basename(im["source"])
            )
            # Le nom peut se répéter dans une même classe :
            # ajouter une partie du hash pour éviter l'écrasement.
            if os.path.exists(destination):
                nom = os.path.splitext(os.path.basename(im["source"]))[0]
                destination = os.path.join(
                    SORTIE, split, im["classe"],
                    f"{nom}_{im['sha256'][:10]}{os.path.splitext(im['source'])[1]}"
                )
            shutil.copy2(im["source"], destination)

            rapport.append({
                "chemin": im["chemin"],
                "split_original": im["split"],
                "classe": im["classe"],
                "sha256": im["sha256"],
                "decision": f"conservee_{split}"
            })

pd.DataFrame(rapport).to_csv(
    os.path.join(SORTIE, "rapport_nettoyage.csv"),
    index=False, encoding="utf-8-sig"
)

print("\nDataset créé :", SORTIE)
print("Répartition :")
for split in ("Train", "Test"):
    print(f"\n{split}")
    total = 0
    for classe in CLASSES:
        dossier = os.path.join(SORTIE, split, classe)
        n = sum(
            f.lower().endswith(EXTENSIONS)
            for f in os.listdir(dossier)
        )
        total += n
        print(f"  {classe}: {n}")
    print("  TOTAL:", total)

print("\nRapport :", os.path.join(SORTIE, "rapport_nettoyage.csv"))
