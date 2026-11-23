import pandas as pd
import ast

fichier = "datasets/emotions_clean/doublons_images_sans_annotation.csv"

df = pd.read_csv(fichier)

# Garder les groupes présents dans Train et Test
df = df[df["train_et_test"].astype(str).str.lower() == "true"]

groupes_meme_classe = 0
groupes_classes_contradictoires = []
groupes_plus_de_deux = 0

for _, ligne in df.iterrows():
    images = ast.literal_eval(ligne["images"])
    classes = {image[1] for image in images}

    if len(classes) == 1:
        groupes_meme_classe += 1
    else:
        groupes_classes_contradictoires.append(
            (ligne["sha256"], images, sorted(classes))
        )

    if len(images) > 2:
        groupes_plus_de_deux += 1

print("=== AUDIT DES DOUBLONS NON ANNOTES ===")
print("Groupes présents dans Train et Test :", len(df))
print("Groupes avec une seule classe :", groupes_meme_classe)
print("Groupes avec plusieurs classes :", len(groupes_classes_contradictoires))
print("Groupes avec plus de 2 fichiers :", groupes_plus_de_deux)

print("\n=== GROUPES AVEC CLASSES CONTRADICTOIRES ===")

for sha256, images, classes in groupes_classes_contradictoires:
    print("\nClasses :", classes)
    for image in images:
        print(" ", image)