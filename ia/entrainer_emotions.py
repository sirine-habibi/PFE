from pathlib import Path
import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms, models

BASE = Path("datasets/emotions_v2")
DEVICE = torch.device("cpu")
EPOCHS = 5
BATCH_SIZE = 32

transform = transforms.Compose([
    transforms.Resize((96, 96)),
    transforms.RandomHorizontalFlip(),
    transforms.ToTensor(),
    transforms.Normalize([0.5]*3, [0.5]*3)
])
test_transform = transforms.Compose([
    transforms.Resize((96, 96)),
    transforms.ToTensor(),
    transforms.Normalize([0.5]*3, [0.5]*3)
])

train_ds = datasets.ImageFolder(BASE / "Train", transform=transform)
test_ds = datasets.ImageFolder(BASE / "Test", transform=test_transform)

print("Classes :", train_ds.classes)
print("Images train :", len(train_ds))
print("Images test :", len(test_ds))

train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
test_loader = DataLoader(test_ds, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

weights = models.MobileNet_V3_Small_Weights.DEFAULT
model = models.mobilenet_v3_small(weights=weights)

for param in model.features.parameters():
    param.requires_grad = False

model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(train_ds.classes))
model.to(DEVICE)

criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.classifier.parameters(), lr=0.001)

Path("models").mkdir(exist_ok=True)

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

    print(
        f"Epoch {epoch+1}/{EPOCHS} | "
        f"loss={total_loss/total:.4f} | train={correct/total:.2%}",
        flush=True
    )

model.eval()
correct, total = 0, 0
with torch.no_grad():
    for images, labels in test_loader:
        outputs = model(images.to(DEVICE))
        correct += (outputs.argmax(1) == labels.to(DEVICE)).sum().item()
        total += labels.size(0)

accuracy = correct / total
torch.save({
    "model_state_dict": model.state_dict(),
    "classes": train_ds.classes,
    "test_accuracy": accuracy
}, "models/emotions_mobilenet.pth")

print(f"Précision finale sur Test : {accuracy:.2%}")
print("Modèle sauvegardé : models/emotions_mobilenet.pth")
