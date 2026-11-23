
import os
from collections import Counter

BASE = r"C:\Users\sirin\Desktop\PFE\ia\datasets\SCB5-clean"
IMAGE_EXT = (".jpg", ".jpeg", ".png", ".bmp", ".webp")

print("=" * 50)
print(" AUDIT DU DATASET SCB5-CLEAN")
print("=" * 50)

total_images = 0
total_labels = 0
classes = Counter()
images_sans_label = []
labels_sans_image = []
labels_invalides = []
annotations = 0

for split in ("train", "val"):
    img_dir = os.path.join(BASE, "images", split)
    lbl_dir = os.path.join(BASE, "labels", split)

    if not os.path.isdir(img_dir) or not os.path.isdir(lbl_dir):
        print(f"\nERREUR : dossier manquant pour {split}")
        continue

    images = {
        os.path.splitext(f)[0]
        for f in os.listdir(img_dir)
        if f.lower().endswith(IMAGE_EXT)
    }
    labels = {
        os.path.splitext(f)[0]
        for f in os.listdir(lbl_dir)
        if f.lower().endswith(".txt")
    }

    total_images += len(images)
    total_labels += len(labels)

    images_sans_label.extend(
        f"{split}/{n}" for n in images - labels
    )
    labels_sans_image.extend(
        f"{split}/{n}" for n in labels - images
    )

    for name in labels:
        path = os.path.join(lbl_dir, name + ".txt")
        with open(path, "r", encoding="utf-8") as fichier:
            for numero, ligne in enumerate(fichier, 1):
                ligne = ligne.strip()
                if not ligne:
                    continue

                valeurs = ligne.split()
                try:
                    if len(valeurs) != 5:
                        raise ValueError("5 valeurs attendues")

                    classe = int(valeurs[0])
                    coords = [float(v) for v in valeurs[1:]]

                    if classe not in (0, 1, 2):
                        raise ValueError("classe inconnue")

                    if not all(0 <= v <= 1 for v in coords):
                        raise ValueError("coordonnée hors limites")

                    if coords[2] <= 0 or coords[3] <= 0:
                        raise ValueError("boîte de taille nulle")

                    classes[classe] += 1
                    annotations += 1

                except ValueError as erreur:
                    labels_invalides.append(
                        f"{split}/{name}.txt ligne {numero}: {erreur}"
                    )

    print(f"\n{split.upper()} :")
    print(f"Images : {len(images)}")
    print(f"Fichiers labels : {len(labels)}")

print("\n" + "=" * 50)
print("RÉSULTATS GLOBAUX")
print("=" * 50)
print("Total images :", total_images)
print("Total fichiers labels :", total_labels)
print("Total annotations valides :", annotations)
print("Classes : 0=hand-raising, 1=read, 2=write")
print("Répartition :", dict(sorted(classes.items())))
print("Images sans label :", len(images_sans_label))
print("Labels sans image :", len(labels_sans_image))
print("Lignes invalides :", len(labels_invalides))

for element in images_sans_label[:10]:
    print("Image sans label :", element)

for element in labels_sans_image[:10]:
    print("Label sans image :", element)

for element in labels_invalides[:10]:
    print("Label invalide :", element)

print("\nAudit terminé. Aucun fichier n'a été modifié.")
