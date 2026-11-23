
import os
import pandas as pd

BASE = "datasets/emotions_clean"
CSV = os.path.join(BASE, "labels.csv")

labels = pd.read_csv(CSV)

# Normaliser les chemins du CSV
labels["pth"] = (
    labels["pth"].astype(str)
    .str.strip()
    .str.replace("\\", "/", regex=False)
)

labels["label"] = labels["label"].astype(str).str.strip().str.lower()

# Créer le dictionnaire chemin -> annotation
annotations = dict(zip(labels["pth"], labels["label"]))

resultats = []

for split in ("Train", "Test"):
    dossier_split = os.path.join(BASE, split)

    for classe in sorted(os.listdir(dossier_split)):
        chemin_classe = os.path.join(dossier_split, classe)

        if not os.path.isdir(chemin_classe):
            continue

        for nom in os.listdir(chemin_classe):
            if not nom.lower().endswith((".jpg", ".jpeg", ".png")):
                continue

            chemin_relatif = f"{classe}/{nom}"
            label_csv = annotations.get(chemin_relatif)

            if label_csv is None:
                statut = "sans_annotation_csv"
            elif label_csv == classe.lower():
                statut = "annotation_concordante"
            else:
                statut = "annotation_contradictoire"

            resultats.append({
                "split": split,
                "classe_dossier": classe,
                "image": nom,
                "chemin_relatif": chemin_relatif,
                "label_csv": label_csv,
                "statut": statut,
            })

df = pd.DataFrame(resultats)

sortie = os.path.join(BASE, "audit_final_emotions.csv")
df.to_csv(sortie, index=False, encoding="utf-8-sig")

print("=== AUDIT FINAL ===")
print("Nombre d'images :", len(df))
print("\nRépartition des statuts :")
print(df["statut"].value_counts().to_string())

print("\nRépartition des annotations CSV :")
print(
    df[df["label_csv"].notna()]["label_csv"]
    .value_counts()
    .to_string()
)

print("\nRapport créé :", sortie)
print("Aucune image ni annotation originale n'a été modifiée.")
