
import cv2
import mediapipe as mp
import numpy as np
import time

FACE_MODEL = "face_landmarker.task"

BaseOptions = mp.tasks.BaseOptions
FaceLandmarker = mp.tasks.vision.FaceLandmarker
Options = mp.tasks.vision.FaceLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode

options = Options(
    base_options=BaseOptions(model_asset_path=FACE_MODEL),
    running_mode=RunningMode.VIDEO,
    num_faces=1
)

# Landmarks des iris et des yeux
LEFT_IRIS = [468, 469, 470, 471, 472]
RIGHT_IRIS = [473, 474, 475, 476, 477]

LEFT_CORNERS = [33, 133]
RIGHT_CORNERS = [362, 263]

LEFT_LIDS = [159, 145]
RIGHT_LIDS = [386, 374]


def analyser_oeil(face, iris_ids, corner_ids, lid_ids):
    iris = np.mean(
        [[face[i].x, face[i].y] for i in iris_ids], axis=0
    )

    corners = [face[i] for i in corner_ids]
    lids = [face[i] for i in lid_ids]

    x1 = min(p.x for p in corners)
    x2 = max(p.x for p in corners)
    y1 = min(p.y for p in lids)
    y2 = max(p.y for p in lids)

    if abs(x2 - x1) < 1e-6 or abs(y2 - y1) < 1e-6:
        return None

    gx = (iris[0] - x1) / (x2 - x1)
    gy = (iris[1] - y1) / (y2 - y1)

    return gx, gy, iris


landmarker = FaceLandmarker.create_from_options(options)
camera = cv2.VideoCapture(0)
start = time.monotonic()

if not camera.isOpened():
    raise RuntimeError("Webcam inaccessible")

print("Test du regard - Q pour quitter")

try:
    while True:
        ok, frame = camera.read()
        if not ok:
            break

        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=rgb
        )

        timestamp = int((time.monotonic() - start) * 1000)
        result = landmarker.detect_for_video(image, timestamp)

        if result.face_landmarks:
            face = result.face_landmarks[0]

            left = analyser_oeil(
                face, LEFT_IRIS, LEFT_CORNERS, LEFT_LIDS
            )
            right = analyser_oeil(
                face, RIGHT_IRIS, RIGHT_CORNERS, RIGHT_LIDS
            )

            if left is not None and right is not None:
                gx = (left[0] + right[0]) / 2
                gy = (left[1] + right[1]) / 2

                cv2.putText(
                    frame, f"Regard X : {gx:.3f}",
                    (20, 40), cv2.FONT_HERSHEY_SIMPLEX,
                    0.7, (0, 255, 0), 2
                )
                cv2.putText(
                    frame, f"Regard Y : {gy:.3f}",
                    (20, 75), cv2.FONT_HERSHEY_SIMPLEX,
                    0.7, (0, 255, 0), 2
                )

                for eye in [left, right]:
                    px = int(eye[2][0] * w)
                    py = int(eye[2][1] * h)
                    cv2.circle(frame, (px, py), 4, (0, 0, 255), -1)

        else:
            cv2.putText(
                frame, "Visage non detecte",
                (20, 40), cv2.FONT_HERSHEY_SIMPLEX,
                0.7, (0, 0, 255), 2
            )

        cv2.imshow("SmartClass - Test regard", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    camera.release()
    landmarker.close()
    cv2.destroyAllWindows()
