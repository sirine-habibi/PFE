
from pathlib import Path
import pandas as pd

BASE = Path(
    r"C:\Users\sirin\Desktop\PFE\ia\datasets\emotions_clean"
)

df = pd.read_csv(BASE / "labels.csv")

images_csv = 0
images_absentes = 0
meme_emotion = 0
emotion_differente = 0
labels_par_dossier = {}

for _, ligne in df.iterrows():
    chemin = str(ligne["pth"]).replace("\\", "/")
    label_csv = str(ligne["label"]).strip().lower()
    image = BASE / "Train" / chemin

    if not image.exists():
        image = BASE / "Test" / chemin

    if not image.exists():
        images_absentes += 1
        continue

    images_csv += 1
    dossier_emotion = Path(chemin).parts[0].lower()

    if dossier_emotion == label_csv:
        meme_emotion += 1
    else:
        emotion_differente += 1

    labels_par_dossier.setdefault(dossier_emotion, {})
    labels_par_dossier[dossier_emotion][label_csv] = (
        labels_par_dossier[dossier_emotion].get(label_csv, 0) + 1
    )

print("Annotations CSV :", len(df))
print("Images trouvées :", images_csv)
print("Images absentes :", images_absentes)
print("Même émotion que le dossier :", meme_emotion)
print("Émotion différente :", emotion_differente)

print("\nRépartition des labels CSV par dossier :")
for dossier, labels in sorted(labels_par_dossier.items()):
    print(f"\n{dossier}:")
    for label, nombre in sorted(labels.items()):
        print(f"  {label}: {nombre}")

print("\nAucun fichier modifié.")
