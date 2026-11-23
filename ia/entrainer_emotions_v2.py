from pathlib import Path
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms, models

BASE = Path("datasets/emotions_v2")
DEVICE = torch.device("cpu")
EPOCHS = 8
BATCH_SIZE = 16

mean = [0.485, 0.456, 0.406]
std = [0.229, 0.224, 0.225]

train_transform = transforms.Compose([
    transforms.Resize((160, 160)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomRotation(10),
    transforms.ToTensor(),
    transforms.Normalize(mean, std)
])
test_transform = transforms.Compose([
    transforms.Resize((160, 160)),
    transforms.ToTensor(),
    transforms.Normalize(mean, std)
])

train_ds = datasets.ImageFolder(BASE / "Train", transform=train_transform)
test_ds = datasets.ImageFolder(BASE / "Test", transform=test_transform)

train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
test_loader = DataLoader(test_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

weights = models.MobileNet_V3_Small_Weights.DEFAULT
model = models.mobilenet_v3_small(weights=weights)
model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(train_ds.classes))
model.to(DEVICE)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.0001)

Path("models").mkdir(exist_ok=True)
best_acc = 0.0

for epoch in range(EPOCHS):
    model.train()
    total_loss, correct, total = 0.0, 0, 0

    for images, labels in train_loader:
        images, labels = images.to(DEVICE), labels.to(DEVICE)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item() * labels.size(0)
        correct += (outputs.argmax(1) == labels).sum().item()
        total += labels.size(0)

    train_acc = correct / total
    print(f"Epoch {epoch+1}/{EPOCHS} | loss={total_loss/total:.4f} | train={train_acc:.2%}", flush=True)

    # Garder la meilleure version selon le jeu de validation disponible.
    # Le dossier Test est réservé à l'évaluation finale, donc on sauvegarde
    # simplement la dernière époque ici.
    torch.save({
        "model_state_dict": model.state_dict(),
        "classes": train_ds.classes,
        "epoch": epoch + 1
    }, "models/emotions_mobilenet_v2_last.pth")

print("Entraînement terminé.")
print("Modèle sauvegardé : models/emotions_mobilenet_v2_last.pth")
