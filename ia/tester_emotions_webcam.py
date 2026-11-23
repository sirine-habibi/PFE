
from pathlib import Path
import cv2
import torch
from torch import nn
from torchvision import models, transforms
from PIL import Image
import mediapipe as mp
import time

# Chemins
BASE = Path(__file__).resolve().parent
CHECKPOINT = BASE / "models" / "emotions_mobilenet_v3_best.pth"
FACE_MODEL = BASE / "face_landmarker.task"

# Chargement du modèle d'émotions
data = torch.load(CHECKPOINT, map_location="cpu", weights_only=False)
classes = data["classes"]

model = models.mobilenet_v3_small(weights=None)
model.classifier[3] = nn.Linear(
    model.classifier[3].in_features, len(classes)
)
model.load_state_dict(data["model_state_dict"])
model.eval()

transform = transforms.Compose([
    transforms.Resize((160, 160)),
    transforms.ToTensor(),
    transforms.Normalize(
        [0.485, 0.456, 0.406],
        [0.229, 0.224, 0.225]
    )
])

# Initialisation MediaPipe
BaseOptions = mp.tasks.BaseOptions
FaceLandmarker = mp.tasks.vision.FaceLandmarker
Options = mp.tasks.vision.FaceLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode

options = Options(
    base_options=BaseOptions(model_asset_path=str(FACE_MODEL)),
    running_mode=RunningMode.VIDEO,
    num_faces=5
)

landmarker = FaceLandmarker.create_from_options(options)

# Webcam
camera = cv2.VideoCapture(0)
if not camera.isOpened():
    raise RuntimeError("Impossible d'ouvrir la webcam.")

start_time = time.monotonic()
last_time = 0
emotion = "En attente"
confidence = 0.0

print("Webcam active. Appuie sur Q pour quitter.")

try:
    while True:
        success, frame = camera.read()
        if not success:
            break

        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]

        # Détection des visages
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=rgb
        )

        timestamp = int((time.monotonic() - start_time) * 1000)
        result = landmarker.detect_for_video(mp_image, timestamp)

        if result.face_landmarks:
            face = result.face_landmarks[0]

            x_values = [p.x for p in face]
            y_values = [p.y for p in face]

            x1 = max(0, int(min(x_values) * w))
            y1 = max(0, int(min(y_values) * h))
            x2 = min(w, int(max(x_values) * w))
            y2 = min(h, int(max(y_values) * h))

            if x2 > x1 and y2 > y1:
                crop = rgb[y1:y2, x1:x2]
                pil_image = Image.fromarray(crop)
                tensor = transform(pil_image).unsqueeze(0)

                now = time.monotonic()
                if now - last_time >= 0.2:
                    with torch.no_grad():
                        outputs = model(tensor)
                        probabilities = torch.softmax(outputs, dim=1)
                        confidence, index = probabilities.max(dim=1)
                        emotion = classes[index.item()]
                        confidence = confidence.item() * 100
                    last_time = now

                cv2.rectangle(frame, (x1, y1), (x2, y2), (0, 255, 0), 2)
                cv2.putText(
                    frame,
                    f"{emotion} ({confidence:.1f}%)",
                    (x1, max(25, y1 - 10)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    (0, 255, 0),
                    2
                )
        else:
            emotion = "Visage non detecte"
            confidence = 0.0

        cv2.imshow("SmartClass - Emotion en direct", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    camera.release()
    landmarker.close()
    cv2.destroyAllWindows()
