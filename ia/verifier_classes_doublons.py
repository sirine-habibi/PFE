
import pandas as pd
import os

base = "datasets/emotions_clean"

doublons = pd.read_csv(
    os.path.join(base, "doublons_a_traiter.csv"),
    sep=";"
)
labels = pd.read_csv(os.path.join(base, "labels.csv"))

def normaliser(chemin):
    chemin = str(chemin).strip().replace("\\", "/")
    morceaux = chemin.split("/")
    if morceaux and morceaux[0] in ("Train", "Test"):
        morceaux = morceaux[1:]
    return "/".join(morceaux)

labels["cle"] = labels["pth"].apply(normaliser)
labels_par_chemin = dict(zip(labels["cle"], labels["label"]))

doublons["cle_train"] = doublons["image_train"].apply(normaliser)
doublons["cle_test"] = doublons["image_test"].apply(normaliser)

doublons["label_train"] = doublons["cle_train"].map(labels_par_chemin)
doublons["label_test"] = doublons["cle_test"].map(labels_par_chemin)

masque = (
    doublons["label_train"].notna()
    & doublons["label_test"].notna()
)

doublons["comparaison"] = "annotation manquante"
doublons.loc[masque, "comparaison"] = (
    doublons.loc[masque, "label_train"]
    == doublons.loc[masque, "label_test"]
).map({True: "labels identiques", False: "labels differents"})

print("=== COMPARAISON CORRIGEE ===")
print(doublons["comparaison"].value_counts().to_string())

print("\n=== PAIRES AVEC LABELS DIFFERENTS ===")
print(
    doublons[doublons["comparaison"] == "labels differents"][
        ["image_train", "image_test", "label_train", "label_test"]
    ].to_string(index=False)
)

sortie = os.path.join(base, "comparaison_labels_doublons.csv")
doublons.to_csv(sortie, index=False, encoding="utf-8-sig")
print("\nRapport mis à jour :", sortie)

print("\n=== EXEMPLES DES 5 PAIRES SANS ANNOTATION ===")
print(
    doublons[doublons["comparaison"] == "annotation manquante"][
        ["image_train", "image_test", "cle_train", "cle_test"]
    ].head(5).to_string(index=False)
)

print("\n=== VERIFICATION DE LA COUVERTURE DU CSV ===")
print("Chemins uniques dans labels.csv :", labels["cle"].nunique())
print("Chemins uniques Train des doublons :", doublons["cle_train"].nunique())
print("Chemins uniques Test des doublons :", doublons["cle_test"].nunique())
