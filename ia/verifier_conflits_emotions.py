
import os
import ast
import pandas as pd

base = r"datasets\emotions_clean"
rapport = os.path.join(
    base, "doublons_images_sans_annotation.csv"
)

df = pd.read_csv(rapport)
resultats = []

for _, ligne in df.iterrows():
    images = ast.literal_eval(ligne["images"])
    classes = sorted({image[1] for image in images})

    if len(classes) > 1:
        for split, classe, chemin in images:
            resultats.append({
                "split": split,
                "classe_dossier": classe,
                "chemin": chemin,
                "chemin_complet": os.path.join(
                    base, split, chemin
                ),
                "classes_du_groupe": ", ".join(classes)
            })

sortie = os.path.join(
    base, "conflits_emotions_a_verifier.csv"
)

pd.DataFrame(resultats).to_csv(
    sortie, index=False, encoding="utf-8-sig"
)

print("Images dans les groupes en conflit :", len(resultats))
print("Rapport créé :", sortie)
print(pd.DataFrame(resultats)[
    ["classe_dossier", "chemin", "classes_du_groupe"]
].to_string(index=False))
