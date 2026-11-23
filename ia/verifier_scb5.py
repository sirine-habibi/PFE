import os
from collections import Counter

BASE = "datasets/SCB5-clean"
EXTS = (".jpg", ".jpeg", ".png")
classes = Counter()
problemes = []
images_sans_label = []
labels_sans_image = []

for split in ("train", "val"):
    img_dir = os.path.join(BASE, "images", split)
    lab_dir = os.path.join(BASE, "labels", split)

    images = {
        os.path.splitext(f)[0]
        for f in os.listdir(img_dir)
        if f.lower().endswith(EXTS)
    }
    labels = {
        os.path.splitext(f)[0]
        for f in os.listdir(lab_dir)
        if f.lower().endswith(".txt")
    }

    images_sans_label.extend(
        f"{split}/{n}" for n in sorted(images - labels)
    )
    labels_sans_image.extend(
        f"{split}/{n}" for n in sorted(labels - images)
    )

    for nom in sorted(labels):
        chemin = os.path.join(lab_dir, nom + ".txt")
        with open(chemin, encoding="utf-8-sig") as f:
            for no, ligne in enumerate(f, 1):
                p = ligne.split()
                if not p:
                    continue
                try:
                    if len(p) != 5:
                        raise ValueError("nombre de valeurs différent de 5")
                    c = int(p[0])
                    vals = [float(v) for v in p[1:]]
                    classes[c] += 1
                    if c not in (0, 1, 2):
                        problemes.append((split, nom, no, "classe invalide", c))
                    if not all(0 <= v <= 1 for v in vals):
                        problemes.append((split, nom, no, "coordonnées hors [0,1]", vals))
                    if vals[2] <= 0 or vals[3] <= 0:
                        problemes.append((split, nom, no, "largeur/hauteur non positive", vals))
                except Exception as e:
                    problemes.append((split, nom, no, "ligne invalide", str(e)))

print("Annotations par classe :", dict(sorted(classes.items())))
print("Images sans label :", len(images_sans_label))
print("Labels sans image :", len(labels_sans_image))
print("Anomalies d'annotation :", len(problemes))

for p in problemes[:15]:
    print("ANOMALIE :", p)
for n in images_sans_label[:10]:
    print("IMAGE SANS LABEL :", n)
for n in labels_sans_image[:10]:
    print("LABEL SANS IMAGE :", n)
