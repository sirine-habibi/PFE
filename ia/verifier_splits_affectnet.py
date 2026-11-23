
import os

base = r"C:\Users\sirin\Desktop\PFE\ia\datasets\archive (3)"
extensions = (".jpg", ".jpeg", ".png", ".bmp")

ensembles = {}

for split in ["Train", "Test"]:
    chemins = set()

    for emotion in os.listdir(os.path.join(base, split)):
        dossier = os.path.join(base, split, emotion)

        if os.path.isdir(dossier):
            for nom in os.listdir(dossier):
                if nom.lower().endswith(extensions):
                    chemins.add(f"{emotion}/{nom}")

    ensembles[split] = chemins
    print(f"{split} : {len(chemins)} images")

commun = ensembles["Train"] & ensembles["Test"]

print("\nChemins présents dans les deux dossiers :", len(commun))

if commun:
    print("Exemples :")
    for chemin in sorted(commun)[:10]:
        print(chemin)

import hashlib

def empreinte(fichier):
    h = hashlib.sha256()
    with open(fichier, "rb") as f:
        for bloc in iter(lambda: f.read(1024 * 1024), b""):
            h.update(bloc)
    return h.hexdigest()

identiques = 0
differentes = 0

for chemin in commun:
    image_train = os.path.join(base, "Train", chemin.replace("/", os.sep))
    image_test = os.path.join(base, "Test", chemin.replace("/", os.sep))

    if empreinte(image_train) == empreinte(image_test):
        identiques += 1
    else:
        differentes += 1

print("\n=== COMPARAISON DU CONTENU ===")
print("Images réellement identiques :", identiques)
print("Images de contenu différent :", differentes)

import pandas as pd

csv_path = os.path.join(base, "labels.csv")
df = pd.read_csv(csv_path)

print("\n=== LABELS DES IMAGES PRESENTES DANS TRAIN ET TEST ===")

for chemin in sorted(commun)[:15]:
    lignes = df[df["pth"] == chemin]

    print(f"\nImage : {chemin}")
    if lignes.empty:
        print("Aucune annotation trouvée dans le CSV")
    else:
        print(lignes[["pth", "label", "relFCs"]].to_string(index=False))

print("\n=== 9. BILAN DES ANNOTATIONS ===")

df["emotion_dossier"] = df["pth"].str.split("/").str[0]

print("Total annotations :", len(df))
print(
    "Labels différents du dossier :",
    (df["emotion_dossier"] != df["label"]).sum()
)

print("\n=== 10. BILAN DES DOUBLONS TRAIN/TEST ===")

doublons = df[df["pth"].isin(commun)]

print("Images communes avec annotation CSV :", len(doublons))
print(
    "Labels différents du dossier parmi ces images :",
    (doublons["pth"].str.split("/").str[0] != doublons["label"]).sum()
)
print("Répartition des labels des images communes :")
print(doublons["label"].value_counts().to_string())

print("\n=== 11. CORRESPONDANCE CSV / DOSSIERS ===")

csv_paths = set(df["pth"].astype(str))

train_paths = ensembles["Train"]
test_paths = ensembles["Test"]

print("Chemins du CSV :", len(csv_paths))
print("Présents dans Train :", len(csv_paths & train_paths))
print("Présents dans Test :", len(csv_paths & test_paths))
print("Présents dans les deux :", len(csv_paths & train_paths & test_paths))
print(
    "Absents des deux :",
    len(csv_paths - train_paths - test_paths)
)

print("\nExemples absents des deux dossiers :")
for chemin in sorted(csv_paths - train_paths - test_paths)[:10]:
    print(chemin)

print("\n=== 12. VERIFICATION DE L'INDEX ET DES CHEMINS ===")

print("Index séquentiel :", 
      df["Unnamed: 0"].reset_index(drop=True).equals(
          __import__("pandas").Series(range(len(df)))
      ))

normalises = df["pth"].astype(str).str.replace("\\", "/", regex=False).str.lower()

print("Chemins uniques après normalisation :", normalises.nunique())
print("Doublons après normalisation :", normalises.duplicated().sum())

print("\nExemples de labels par dossier :")
print(
    df.assign(dossier=df["pth"].str.split("/").str[0])
      .groupby(["dossier", "label"])
      .size()
      .sort_values(ascending=False)
      .head(15)
      .to_string()
)
