
import os
import pandas as pd
from PIL import Image, ImageDraw

base = r"datasets\emotions_clean"
rapport = os.path.join(base, "conflits_emotions_a_verifier.csv")
sortie = os.path.join(base, "planche_conflits_emotions.jpg")

df = pd.read_csv(rapport)

largeur = 220
hauteur = 200
colonnes = 2
lignes = (len(df) + colonnes - 1) // colonnes

planche = Image.new(
    "RGB", (colonnes * largeur, lignes * hauteur), "white"
)
draw = ImageDraw.Draw(planche)

for i, row in df.iterrows():
    chemin = row["chemin_complet"]

    try:
        image = Image.open(chemin).convert("RGB")
        image.thumbnail((200, 145))

        x = (i % colonnes) * largeur
        y = (i // colonnes) * hauteur

        planche.paste(image, (x + 10, y + 5))
        draw.text(
            (x + 5, y + 155),
            f"{row['classe_dossier']} | {os.path.basename(chemin)}",
            fill="black"
        )
        draw.text(
            (x + 5, y + 175),
            f"Conflit : {row['classes_du_groupe']}",
            fill="red"
        )

    except Exception as e:
        print("Erreur image :", chemin, e)

planche.save(sortie)
print("Planche créée :", os.path.abspath(sortie))
