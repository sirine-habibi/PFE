from pathlib import Path
import random, shutil

src = Path("datasets/emotions_v2")
dst = Path("datasets/emotions_v3")
random.seed(42)
exts = {".jpg", ".jpeg", ".png"}

for split in ("Train", "Val", "Test"):
    for cls in (src / "Train").iterdir():
        if cls.is_dir():
            (dst / split / cls.name).mkdir(parents=True, exist_ok=True)

for cls in sorted(p for p in (src / "Train").iterdir() if p.is_dir()):
    images = [p for p in cls.iterdir() if p.is_file() and p.suffix.lower() in exts]
    random.shuffle(images)
    n_val = round(len(images) * 0.10)

    for i, img in enumerate(images):
        split = "Val" if i < n_val else "Train"
        shutil.copy2(img, dst / split / cls.name / img.name)

for cls in sorted(p for p in (src / "Test").iterdir() if p.is_dir()):
    for img in cls.iterdir():
        if img.is_file() and img.suffix.lower() in exts:
            shutil.copy2(img, dst / "Test" / cls.name / img.name)

print("Préparation terminée.")
for split in ("Train", "Val", "Test"):
    total = sum(1 for p in (dst / split).rglob("*") if p.is_file())
    print(f"{split} : {total} images")
