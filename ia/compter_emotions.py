
import os
import pandas as pd

base = r"datasets\emotions_clean"
rapport = os.path.join(
    base, "doublons_images_sans_annotation.csv"
)

df = pd.read_csv(rapport)

conflits = 0
exemples = []

for _, ligne in df.iterrows():
    try:
        images = eval(ligne["images"])
    except (ValueError, SyntaxError, TypeError):
        continue

    classes = {image[1] for image in images}

    if len(classes) > 1:
        conflits += 1
        if len(exemples) < 15:
            exemples.append({
                "classes": sorted(classes),
                "images": images
            })

print("Groupes de doublons avec plusieurs classes :", conflits)
print("\nExemples :")

for exemple in exemples:
    print("\nClasses :", exemple["classes"])
    for image in exemple["images"]:
        print(" ", image)
