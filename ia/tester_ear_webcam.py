
import cv2
import mediapipe as mp
import numpy as np
import time
from pathlib import Path

BASE = Path(__file__).resolve().parent
FACE_MODEL = BASE / "face_landmarker.task"

BaseOptions = mp.tasks.BaseOptions
FaceLandmarker = mp.tasks.vision.FaceLandmarker
Options = mp.tasks.vision.FaceLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode

options = Options(
    base_options=BaseOptions(model_asset_path=str(FACE_MODEL)),
    running_mode=RunningMode.VIDEO,
    num_faces=1
)

# Indices des points des yeux
LEFT_EYE = [362, 385, 387, 263, 373, 380]
RIGHT_EYE = [33, 160, 158, 133, 153, 144]

def calculer_ear(landmarks, indices, width, height):
    points = np.array([
        [landmarks[i].x * width, landmarks[i].y * height]
        for i in indices
    ])

    vertical1 = np.linalg.norm(points[1] - points[5])
    vertical2 = np.linalg.norm(points[2] - points[4])
    horizontal = np.linalg.norm(points[0] - points[3])

    if horizontal == 0:
        return None

    return (vertical1 + vertical2) / (2 * horizontal)

landmarker = FaceLandmarker.create_from_options(options)
camera = cv2.VideoCapture(0)
start = time.monotonic()

if not camera.isOpened():
    raise RuntimeError("Webcam inaccessible")

print("Test EAR en direct - Q pour quitter")

try:
    while True:
        ok, frame = camera.read()
        if not ok:
            break

        frame = cv2.flip(frame, 1)
        height, width = frame.shape[:2]

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=rgb
        )

        timestamp = int((time.monotonic() - start) * 1000)
        result = landmarker.detect_for_video(image, timestamp)

        if result.face_landmarks:
            face = result.face_landmarks[0]

            ear_left = calculer_ear(face, LEFT_EYE, width, height)
            ear_right = calculer_ear(face, RIGHT_EYE, width, height)

            if ear_left is not None and ear_right is not None:
                ear_mean = (ear_left + ear_right) / 2

                cv2.putText(
                    frame,
                    f"EAR gauche: {ear_left:.3f}",
                    (20, 40),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                    (0, 255, 0), 2
                )

                cv2.putText(
                    frame,
                    f"EAR droit: {ear_right:.3f}",
                    (20, 75),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                    (0, 255, 0), 2
                )

                cv2.putText(
                    frame,
                    f"EAR moyen: {ear_mean:.3f}",
                    (20, 110),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7,
                    (0, 255, 255), 2
                )
        else:
            cv2.putText(
                frame, "Visage non detecte",
                (20, 40), cv2.FONT_HERSHEY_SIMPLEX,
                0.7, (0, 0, 255), 2
            )

        cv2.imshow("SmartClass - Test EAR", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    camera.release()
    landmarker.close()
    cv2.destroyAllWindows()
