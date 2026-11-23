
import os
import pandas as pd
from collections import Counter

base = r"C:\Users\sirin\Desktop\PFE\ia\datasets\archive (3)"
csv_path = os.path.join(base, "labels.csv")

df = pd.read_csv(csv_path)

print("=== 1. STRUCTURE DU CSV ===")
print("Nombre de lignes :", len(df))
print("Colonnes :", df.columns.tolist())

print("\n=== 2. REPARTITION DES LABELS ===")
print(df["label"].value_counts().to_string())

print("\n=== 3. VERIFICATION DES IMAGES ===")
images_trouvees = 0
images_absentes = []

for _, ligne in df.iterrows():
    chemin_relatif = ligne["pth"].replace("/", os.sep)
    chemin = os.path.join(base, "Train", chemin_relatif)

    if os.path.isfile(chemin):
        images_trouvees += 1
    else:
        chemin_test = os.path.join(base, "Test", chemin_relatif)
        if os.path.isfile(chemin_test):
            images_trouvees += 1
        else:
            images_absentes.append(ligne["pth"])

print("Images référencees dans le CSV :", len(df))
print("Images retrouvées :", images_trouvees)
print("Images absentes :", len(images_absentes))

if images_absentes:
    print("\nExemples d'images absentes :")
    for chemin in images_absentes[:10]:
        print(chemin)

print("\n=== 4. DOUBLONS DANS LE CSV ===")
print("Chemins dupliqués :", df["pth"].duplicated().sum())

print("\n=== 5. COHERENCE ENTRE DOSSIER ET LABEL ===")
incoherences = 0

for _, ligne in df.iterrows():
    dossier_emotion = ligne["pth"].split("/")[0]
    if dossier_emotion != ligne["label"]:
        incoherences += 1

print("Lignes où le dossier diffère du label :", incoherences)

print("\n=== 6. EXEMPLES DE DIFFERENCES ===")

df["emotion_dossier"] = df["pth"].str.split("/").str[0]

differences = df[df["emotion_dossier"] != df["label"]]

print("Exemples :")
print(
    differences[["pth", "emotion_dossier", "label", "relFCs"]]
    .head(20)
    .to_string(index=False)
)

print("\n=== 7. LABELS PAR DOSSIER ===")
print(pd.crosstab(df["emotion_dossier"], df["label"]).to_string())

print("\n=== 8. ANALYSE DE relFCs ===")
print(df["relFCs"].describe())

print("\nValeurs manquantes :")
print(df[["pth", "label", "relFCs"]].isna().sum())

print("\nExemples avec relFCs faible :")
print(
    df.nsmallest(10, "relFCs")[["pth", "label", "relFCs"]]
    .to_string(index=False)
)

print("\nExemples avec relFCs élevé :")
print(
    df.nlargest(10, "relFCs")[["pth", "label", "relFCs"]]
    .to_string(index=False)
)
