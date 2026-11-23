
import cv2
import mediapipe as mp
import time
from pathlib import Path

BASE = Path(__file__).resolve().parent
POSE_MODEL = BASE / "pose_landmarker.task"

BaseOptions = mp.tasks.BaseOptions
PoseLandmarker = mp.tasks.vision.PoseLandmarker
Options = mp.tasks.vision.PoseLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode

options = Options(
    base_options=BaseOptions(model_asset_path=str(POSE_MODEL)),
    running_mode=RunningMode.VIDEO,
    num_poses=1
)

landmarker = PoseLandmarker.create_from_options(options)
camera = cv2.VideoCapture(0)
start = time.monotonic()

if not camera.isOpened():
    raise RuntimeError("Webcam inaccessible")

print("Test posture - Q pour quitter")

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

        if result.pose_landmarks:
            landmarks = result.pose_landmarks[0]

            # =================================
            # 1. DETECTION DES BRAS LEVES
            # =================================

            epaule_g = landmarks[11]
            epaule_d = landmarks[12]
            poignet_g = landmarks[15]
            poignet_d = landmarks[16]

            visibles = all(
                p.visibility > 0.5
                for p in [
                    epaule_g, epaule_d,
                    poignet_g, poignet_d
                ]
            )

            if visibles:
                gauche = poignet_g.y < epaule_g.y
                droite = poignet_d.y < epaule_d.y

                if gauche and droite:
                    mouvement = "DEUX_BRAS_LEVES"
                elif gauche:
                    mouvement = "BRAS_GAUCHE_LEVE"
                elif droite:
                    mouvement = "BRAS_DROIT_LEVE"
                else:
                    mouvement = "AUCUN_BRAS_LEVE"
            else:
                mouvement = "POSITION_NON_FIABLE"

            cv2.putText(
                frame,
                mouvement,
                (20, 75),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 0),
                2
            )

            # =================================
            # 2. DESSIN DES ARTICULATIONS
            # =================================

            connections = (
                mp.tasks.vision.PoseLandmarksConnections.POSE_LANDMARKS
            )

            for connection in connections:
                start_point = landmarks[connection.start]
                end_point = landmarks[connection.end]

                p1 = (
                    int(start_point.x * w),
                    int(start_point.y * h)
                )
                p2 = (
                    int(end_point.x * w),
                    int(end_point.y * h)
                )

                cv2.line(frame, p1, p2, (0, 255, 0), 2)

            for point in landmarks:
                x = int(point.x * w)
                y = int(point.y * h)
                cv2.circle(frame, (x, y), 3, (0, 0, 255), -1)

            cv2.putText(
                frame,
                "Posture detectee",
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                (0, 255, 0),
                2
            )

        else:
            cv2.putText(
                frame,
                "Corps non detecte",
                (20, 40),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                (0, 0, 255),
                2
            )

        cv2.imshow("SmartClass - Test posture", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    camera.release()
    landmarker.close()
    cv2.destroyAllWindows()
