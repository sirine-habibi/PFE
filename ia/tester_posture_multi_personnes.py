
import cv2
import mediapipe as mp
from pathlib import Path
from ultralytics import YOLO

# ==========================================
# 1. INITIALISATION
# ==========================================

BASE = Path(__file__).resolve().parent
POSE_MODEL = BASE / "pose_landmarker.task"

if not POSE_MODEL.exists():
    raise FileNotFoundError("pose_landmarker.task introuvable")

yolo = YOLO(str(BASE / "yolo11n.pt"))

BaseOptions = mp.tasks.BaseOptions
PoseLandmarker = mp.tasks.vision.PoseLandmarker
Options = mp.tasks.vision.PoseLandmarkerOptions
RunningMode = mp.tasks.vision.RunningMode

options = Options(
    base_options=BaseOptions(
        model_asset_path=str(POSE_MODEL)
    ),
    running_mode=RunningMode.IMAGE,
    num_poses=1
)

landmarker = PoseLandmarker.create_from_options(options)

# ==========================================
# 2. CAMERA
# ==========================================

camera = cv2.VideoCapture(1, cv2.CAP_DSHOW)

if not camera.isOpened():
    camera = cv2.VideoCapture(0, cv2.CAP_DSHOW)

if not camera.isOpened():
    landmarker.close()
    raise RuntimeError("Webcam inaccessible")

print("SmartClass - Posture multi-personnes")
print("Appuie sur Q pour quitter")

# ==========================================
# 3. BOUCLE PRINCIPALE
# ==========================================

try:
    while True:

        ok, frame = camera.read()

        if not ok:
            break

        frame = cv2.flip(frame, 1)
        h, w = frame.shape[:2]

        # Détection de toutes les personnes
        results = yolo.predict(
            frame,
            classes=[0],
            conf=0.35,
            verbose=False
        )

        nombre_personnes = 0

        for result in results:

            if result.boxes is None:
                continue

            for box in result.boxes:

                x1, y1, x2, y2 = map(
                    int,
                    box.xyxy[0].tolist()
                )

                # Limiter les coordonnées à l'image
                x1 = max(0, x1)
                y1 = max(0, y1)
                x2 = min(w, x2)
                y2 = min(h, y2)

                if x2 <= x1 or y2 <= y1:
                    continue

                personne = frame[y1:y2, x1:x2]

                if personne.size == 0:
                    continue

                nombre_personnes += 1

                # ==================================
                # 4. ANALYSE DE LA POSTURE
                # ==================================

                rgb = cv2.cvtColor(
                    personne,
                    cv2.COLOR_BGR2RGB
                )

                image = mp.Image(
                    image_format=mp.ImageFormat.SRGB,
                    data=rgb
                )

                pose_result = landmarker.detect(image)

                mouvement = "POSITION_NON_FIABLE"

                if pose_result.pose_landmarks:

                    landmarks = pose_result.pose_landmarks[0]

                    epaule_g = landmarks[11]
                    epaule_d = landmarks[12]
                    poignet_g = landmarks[15]
                    poignet_d = landmarks[16]

                    points = [
                        epaule_g,
                        epaule_d,
                        poignet_g,
                        poignet_d
                    ]

                    visibles = all(
                        p.visibility > 0.5
                        for p in points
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

                    # ==================================
                    # 5. DESSIN DU SQUELETTE
                    # ==================================

                    connections = (
                        mp.tasks.vision.PoseLandmarksConnections.POSE_LANDMARKS
                    )

                    crop_h, crop_w = personne.shape[:2]

                    for connection in connections:

                        p1 = landmarks[connection.start]
                        p2 = landmarks[connection.end]

                        if p1.visibility < 0.5 or p2.visibility < 0.5:
                            continue

                        point1 = (
                            x1 + int(p1.x * crop_w),
                            y1 + int(p1.y * crop_h)
                        )

                        point2 = (
                            x1 + int(p2.x * crop_w),
                            y1 + int(p2.y * crop_h)
                        )

                        cv2.line(
                            frame,
                            point1,
                            point2,
                            (0, 255, 0),
                            2
                        )

                    for point in landmarks:

                        if point.visibility < 0.5:
                            continue

                        px = x1 + int(point.x * crop_w)
                        py = y1 + int(point.y * crop_h)

                        cv2.circle(
                            frame,
                            (px, py),
                            3,
                            (0, 0, 255),
                            -1
                        )

                # ==================================
                # 6. AFFICHAGE PAR PERSONNE
                # ==================================

                cv2.rectangle(
                    frame,
                    (x1, y1),
                    (x2, y2),
                    (255, 150, 0),
                    2
                )

                cv2.putText(
                    frame,
                    f"Personne {nombre_personnes}: {mouvement}",
                    (x1, max(y1 - 10, 20)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (0, 255, 255),
                    2
                )

        # Nombre total de personnes
        cv2.putText(
            frame,
            f"Personnes detectees : {nombre_personnes}",
            (20, 35),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.8,
            (0, 0, 255),
            2
        )

        cv2.imshow(
            "SmartClass - Posture multi-personnes",
            frame
        )

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

finally:
    camera.release()
    landmarker.close()
    cv2.destroyAllWindows()
