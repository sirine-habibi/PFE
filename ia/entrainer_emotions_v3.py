from pathlib import Path
import copy
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms, models

BASE = Path("datasets/emotions_v3")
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

eval_transform = transforms.Compose([
    transforms.Resize((160, 160)),
    transforms.ToTensor(),
    transforms.Normalize(mean, std)
])

train_ds = datasets.ImageFolder(BASE / "Train", transform=train_transform)
val_ds = datasets.ImageFolder(BASE / "Val", transform=eval_transform)
test_ds = datasets.ImageFolder(BASE / "Test", transform=eval_transform)

if not (train_ds.classes == val_ds.classes == test_ds.classes):
    raise ValueError("Les classes Train, Val et Test ne correspondent pas.")

print("Classes :", train_ds.classes)
print("Train :", len(train_ds), "| Val :", len(val_ds), "| Test :", len(test_ds))

train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
test_loader = DataLoader(test_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

weights = models.MobileNet_V3_Small_Weights.DEFAULT
model = models.mobilenet_v3_small(weights=weights)
model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(train_ds.classes))
model.to(DEVICE)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.0001)

Path("models").mkdir(exist_ok=True)
best_val_acc = 0.0
best_state = None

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

    model.eval()
    val_correct, val_total = 0, 0
    with torch.no_grad():
        for images, labels in val_loader:
            outputs = model(images.to(DEVICE))
            val_correct += (outputs.argmax(1) == labels.to(DEVICE)).sum().item()
            val_total += labels.size(0)

    val_acc = val_correct / val_total
    print(
        f"Epoch {epoch+1}/{EPOCHS} | loss={total_loss/total:.4f} "
        f"| train={train_acc:.2%} | val={val_acc:.2%}",
        flush=True
    )

    if val_acc > best_val_acc:
        best_val_acc = val_acc
        best_state = copy.deepcopy(model.state_dict())
        torch.save({
            "model_state_dict": best_state,
            "classes": train_ds.classes,
            "epoch": epoch + 1,
            "val_accuracy": best_val_acc
        }, "models/emotions_mobilenet_v3_best.pth")

model.load_state_dict(best_state)
model.eval()
test_correct, test_total = 0, 0

with torch.no_grad():
    for images, labels in test_loader:
        outputs = model(images.to(DEVICE))
        test_correct += (outputs.argmax(1) == labels.to(DEVICE)).sum().item()
        test_total += labels.size(0)

print(f"Meilleure précision validation : {best_val_acc:.2%}")
print(f"Précision finale test : {test_correct/test_total:.2%}")
print("Modèle sauvegardé : models/emotions_mobilenet_v3_best.pth")