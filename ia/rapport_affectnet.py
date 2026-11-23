
import os
import pandas as pd

base = r"C:\Users\sirin\Desktop\PFE\ia\datasets\archive (3)"
df = pd.read_csv(os.path.join(base, "labels.csv"))

df["emotion_dossier"] = df["pth"].str.split("/").str[0]

print("=" * 50)
print("RAPPORT D'AUDIT AFFECTNET")
print("=" * 50)

print("\nNombre d'annotations :", len(df))
print("Labels manquants :", df["label"].isna().sum())
print("Chemins manquants :", df["pth"].isna().sum())
print("Chemins dupliqués :", df["pth"].duplicated().sum())

print("\nRépartition des labels du CSV :")
print(df["label"].value_counts().to_string())

print("\nCorrespondance dossier / label :")
print("Même émotion :", (df["emotion_dossier"] == df["label"]).sum())
print("Émotions différentes :", (df["emotion_dossier"] != df["label"]).sum())

print("\nStatistiques relFCs :")
print(df["relFCs"].describe().round(4).to_string())

rapport = os.path.join(base, "rapport_audit_affectnet.txt")
with open(rapport, "w", encoding="utf-8") as f:
    f.write("RAPPORT D'AUDIT AFFECTNET\n\n")
    f.write(f"Nombre d'annotations : {len(df)}\n")
    f.write(f"Chemins dupliqués : {df['pth'].duplicated().sum()}\n")
    f.write(f"Labels différents du dossier : {(df['emotion_dossier'] != df['label']).sum()}\n\n")
    f.write("Répartition des labels :\n")
    f.write(df["label"].value_counts().to_string())
    f.write("\n\nStatistiques relFCs :\n")
    f.write(df["relFCs"].describe().round(4).to_string())

print("\nRapport enregistré dans :", rapport)
print("Aucune image ni annotation n'a été modifiée.")
