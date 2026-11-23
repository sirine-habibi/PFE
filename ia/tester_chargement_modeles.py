from pathlib import Path
import torch
from torch import nn
from torchvision import models

BASE = Path(__file__).resolve().parent
DOSSIER_MODELES = BASE / "models"

fichiers = [
    "emotions_mobilenet_v3_best_drive.pth",
    "smartclass_drowsiness_v2_best.pth",
    "smartclass_engagement_best.pth"
]

for fichier in fichiers:
    chemin = DOSSIER_MODELES / fichier

    checkpoint = torch.load(
        chemin,
        map_location="cpu",
        weights_only=False
    )

    classes = checkpoint["classes"]

    model = models.mobilenet_v3_small(weights=None)
    model.classifier[3] = nn.Linear(
        model.classifier[3].in_features,
        len(classes)
    )

    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    print(f"\nModèle : {fichier}")
    print("Chargement : OK")
    print("Classes :", classes)

print("\nTous les modèles sont chargés correctement.")