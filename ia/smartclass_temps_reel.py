from pathlib import Path
import sys
import cv2
import itertools
import threading
from concurrent.futures import ThreadPoolExecutor
import time
import math
import requests
import torch
import numpy as np
from torch import nn
from torchvision import models, transforms
from PIL import Image
import mediapipe as mp
from ultralytics import YOLO
from insightface.app import FaceAnalysis
from ai_device_auth import AIDeviceAuth

# ============================================================
# CONFIGURATION DES CHEMINS
# ============================================================

BASE = Path(__file__).resolve().parent
CAMERA_MANAGER_DIR = BASE.parent / "camera-ai"

if not CAMERA_MANAGER_DIR.exists():
    raise FileNotFoundError(f"Dossier camera-ai introuvable : {CAMERA_MANAGER_DIR}")

sys.path.insert(0, str(CAMERA_MANAGER_DIR))

from gestionnaire_camera import GestionnaireCamera

# ============================================================
# CONFIGURATION
# ============================================================

MODELS = BASE / "models"

EMOTION_CHECKPOINT = MODELS / "emotions_mobilenet_v3_best_drive.pth"
DROWSY_CHECKPOINT = MODELS / "smartclass_drowsiness_retrained_v1.pth"

# retrained_v1 ne contient que les poids (state_dict) : classes et taille d'image
# ne sont pas stockees dans le fichier, on les fixe ici (ordre verifie sur le
# dataset d'entrainement : drowsy = 0, notdrowsy = 1 ; images 160 x 160).
DROWSY_CLASSES = ["drowsy", "notdrowsy"]
ENGAGEMENT_CHECKPOINT = MODELS / "smartclass_engagement_retrained.pth"
POSTURE_CHECKPOINT = MODELS / "smartclass_posture_best.pt"

FACE_MODEL = BASE / "face_landmarker.task"
POSE_MODEL = BASE / "pose_landmarker.task"

for fichier in [
    EMOTION_CHECKPOINT,
    DROWSY_CHECKPOINT,
    ENGAGEMENT_CHECKPOINT,
    POSTURE_CHECKPOINT,
    FACE_MODEL,
    POSE_MODEL,
]:
    if not fichier.exists():
        raise FileNotFoundError(f"Fichier introuvable : {fichier}")

DEVICE = torch.device("cpu")

# ============================================================
# RECONNAISSANCE FACIALE - INSIGHTFACE
# ============================================================

API_URL = "http://localhost:3000"
SEANCES_URL = f"{API_URL}/ai-device-auth/active-sessions"
SEUIL_RECONNAISSANCE = 0.45
INTERVALLE_RECONNAISSANCE = 0.50
SEUIL_CHEVAUCHEMENT_VISAGE = 0.15
PRESENCE_CONFIRMATIONS_MIN = 3
PRESENCE_DUREE_CONFIRMATION = 1.0


EAR_THRESHOLD = 0.20

DURATION_SOMNOLENCE = 1.5

# Période d'échantillonnage des annotations envoyées au backend (secondes)
INTERVALLE_ANNOTATION = 3.0

# Un etudiant reconnu mais non vu depuis ce delai (secondes) est signale
# INDETERMINE (non detecte) au lieu de disparaitre des statistiques.
TOLERANCE_ABSENCE = 3.0

# Seuil de decision du modele de somnolence (probabilite de la classe "drowsy").
# 0.58 = seuil qui maximise le F1 macro sur la validation (sujet 005) pour
# smartclass_drowsiness_retrained_v1.pth, le modele charge ici. Il n'est valable
# que pour ce modele : a recalculer si le checkpoint change.
# Resultat sur le test (sujet 006) : accuracy 68.19 %, F1 macro 66.92 %.
SEUIL_DROWSY = 0.58

# Criteres de fiabilite de l'EAR (identiques a l'analyse hors ligne)
ORIENTATION_MAX_EAR = 45.0  # ecart max de la tete (yaw et pitch), en degres
EAR_MAX_VALIDE = 0.45  # EAR admissible pour chaque oeil
RATIO_EAR_MIN = 0.5  # coherence gauche/droite : EAR_gauche / EAR_droit
RATIO_EAR_MAX = 2.0
DURATION_DISTRACTION = 1.0

INTERVALLE_PREDICTION = 0.2
INTERVALLE_POSTURE = 0.30

SEUIL_CONFIANCE_POSTURE = 0.15

DUREE_CALIBRATION = 7.0
MIN_POSES_CALIBRATION = 10

SEUIL_ERREUR_POSE = 3.0
SEUIL_ORIENTATION = 15.0

SEUIL_COHERENCE_BINOCULAIRE = 0.15
LARGEUR_MIN_OEIL = 0.04
MARGE_IRIS = 0.10

TOLERANCE_POSE = 0.5

# Seuils d'analyse du corps
SEUIL_VISIBILITE_CORPS = 0.50
SEUIL_INCLINAISON_CORPS = 15.0
SEUIL_INCLINAISON_EPAULES = 12.0

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


# ============================================================
# CHARGEMENT DES MODELES MOBILENETV3
# ============================================================


def charger_modele(checkpoint_path, classes_par_defaut=None):

    data = torch.load(checkpoint_path, map_location=DEVICE, weights_only=False)

    if "model_state_dict" in data:

        # checkpoint complet (poids + metadonnees)
        etat_poids = data["model_state_dict"]
        classes = data["classes"]

    else:

        # fichier de poids seul (state_dict) : les classes viennent de l'appelant
        if classes_par_defaut is None:
            raise ValueError(
                f"{checkpoint_path} ne contient que les poids : "
                "classes_par_defaut est obligatoire."
            )

        etat_poids = data
        classes = list(classes_par_defaut)
        data = {}

    model = models.mobilenet_v3_small(weights=None)

    model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(classes))

    model.load_state_dict(etat_poids)

    model.to(DEVICE)
    model.eval()

    img_size = data.get("img_size", 160)
    mean = data.get("mean", IMAGENET_MEAN)
    std = data.get("std", IMAGENET_STD)

    image_transform = transforms.Compose(
        [
            transforms.Resize((img_size, img_size)),
            transforms.ToTensor(),
            transforms.Normalize(mean, std),
        ]
    )

    return model, classes, image_transform, data


emotion_model, emotion_classes, emotion_transform, emotion_data = charger_modele(
    EMOTION_CHECKPOINT
)

print("Modele emotions charge.")
print("Classes emotions :", emotion_classes)


drowsy_model, drowsy_classes, drowsy_transform, drowsy_data = charger_modele(
    DROWSY_CHECKPOINT, DROWSY_CLASSES
)

print("Modele somnolence charge.")
print("Classes somnolence :", drowsy_classes)


engagement_model, engagement_classes, engagement_transform, engagement_data = (
    charger_modele(ENGAGEMENT_CHECKPOINT)
)

print("Modele engagement charge.")
print("Classes engagement :", engagement_classes)


# ============================================================
# MODELE YOLO POSTURE
# ============================================================

posture_model = YOLO(str(POSTURE_CHECKPOINT))
posture_model.to("cpu")

print("Modele YOLO posture charge.")
print("Classes posture :", posture_model.names)


# ============================================================
# INITIALISATION MEDIAPIPE
# ============================================================

BaseOptions = mp.tasks.BaseOptions
RunningMode = mp.tasks.vision.RunningMode

# FACE LANDMARKER

FaceLandmarker = mp.tasks.vision.FaceLandmarker
FaceLandmarkerOptions = mp.tasks.vision.FaceLandmarkerOptions

face_options = FaceLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(FACE_MODEL)),
    running_mode=RunningMode.VIDEO,
    num_faces=5,
)

landmarker = FaceLandmarker.create_from_options(face_options)

print("Modele Face Landmarker charge.")


# POSE LANDMARKER
# Important : BaseOptions et RunningMode sont deja definis.

PoseLandmarker = mp.tasks.vision.PoseLandmarker
PoseLandmarkerOptions = mp.tasks.vision.PoseLandmarkerOptions

pose_options = PoseLandmarkerOptions(
    base_options=BaseOptions(model_asset_path=str(POSE_MODEL)),
    running_mode=RunningMode.VIDEO,
    num_poses=5,
    min_pose_detection_confidence=0.5,
    min_pose_presence_confidence=0.5,
    min_tracking_confidence=0.5,
)

pose_landmarker = PoseLandmarker.create_from_options(pose_options)

print("Modele Pose Landmarker charge.")


# ============================================================
# INDICES DES YEUX
# ============================================================

LEFT_EYE_EAR = [362, 385, 387, 263, 373, 380]
RIGHT_EYE_EAR = [33, 160, 158, 133, 153, 144]

LEFT_IRIS = [468, 469, 470, 471, 472]
RIGHT_IRIS = [473, 474, 475, 476, 477]

LEFT_CORNERS = (33, 133)
RIGHT_CORNERS = (362, 263)

LEFT_LIDS = (159, 145)
RIGHT_LIDS = (386, 374)


# ============================================================
# CALCUL EAR
# ============================================================


def calculer_ear(face, indices):

    points = [(face[i].x, face[i].y) for i in indices]

    A = math.dist(points[1], points[5])
    B = math.dist(points[2], points[4])
    C = math.dist(points[0], points[3])

    if C <= 1e-8:
        return None

    return (A + B) / (2.0 * C)


# ============================================================
# CENTRE DES LANDMARKS
# ============================================================


def centre_landmarks(face, indices):

    points = np.array([[face[i].x, face[i].y] for i in indices], dtype=np.float64)

    return points.mean(axis=0)


# ============================================================
# POSITION DE L'IRIS
# ============================================================


def calculer_position_oeil(face, iris_indices, corners, lids):

    iris = centre_landmarks(face, iris_indices)

    p1 = np.array([face[corners[0]].x, face[corners[0]].y])

    p2 = np.array([face[corners[1]].x, face[corners[1]].y])

    x_min, x_max = sorted([p1[0], p2[0]])

    largeur = x_max - x_min

    y_haut = min(face[lids[0]].y, face[lids[1]].y)

    y_bas = max(face[lids[0]].y, face[lids[1]].y)

    hauteur = y_bas - y_haut

    if largeur < LARGEUR_MIN_OEIL or hauteur <= 1e-6:
        return None

    position_x = (iris[0] - x_min) / largeur
    position_y = (iris[1] - y_haut) / hauteur

    valide = (
        -MARGE_IRIS <= position_x <= 1.0 + MARGE_IRIS
        and -MARGE_IRIS <= position_y <= 1.0 + MARGE_IRIS
    )

    if not valide:
        return None

    return float(position_x), float(position_y)


# ============================================================
# FIABILITE GEOMETRIQUE DU REGARD
# ============================================================


def calculer_fiabilite_regard(face):

    if len(face) < 478:
        return None

    gauche = calculer_position_oeil(face, LEFT_IRIS, LEFT_CORNERS, LEFT_LIDS)

    droite = calculer_position_oeil(face, RIGHT_IRIS, RIGHT_CORNERS, RIGHT_LIDS)

    if gauche is None or droite is None:
        return None

    difference_x = abs(gauche[0] - droite[0])
    difference_y = abs(gauche[1] - droite[1])

    if difference_x > SEUIL_COHERENCE_BINOCULAIRE:
        return None

    if difference_y > SEUIL_COHERENCE_BINOCULAIRE:
        return None

    return {
        "valide": True,
        "x_gauche": gauche[0],
        "x_droite": droite[0],
        "y_gauche": gauche[1],
        "y_droite": droite[1],
        "difference_x": difference_x,
        "difference_y": difference_y,
    }


# ============================================================
# ORIENTATION DE LA TETE - SOLVEPnP
# ============================================================

MODELE_3D = np.array(
    [
        (0.0, 0.0, 0.0),
        (0.0, -330.0, -65.0),
        (-225.0, 170.0, -135.0),
        (225.0, 170.0, -135.0),
        (-150.0, -150.0, -125.0),
        (150.0, -150.0, -125.0),
    ],
    dtype=np.float64,
)

INDICES_POSE = [1, 152, 33, 263, 57, 287]


def calculer_orientation(face, width, height):

    points_2d = np.array(
        [(face[i].x * width, face[i].y * height) for i in INDICES_POSE],
        dtype=np.float64,
    )

    focal = float(max(width, height))

    K = np.array(
        [
            [focal, 0, width / 2],
            [0, focal, height / 2],
            [0, 0, 1],
        ],
        dtype=np.float64,
    )

    dist = np.zeros((4, 1), dtype=np.float64)

    try:

        ok, rvec, tvec = cv2.solvePnP(
            MODELE_3D, points_2d, K, dist, flags=cv2.SOLVEPNP_ITERATIVE
        )

        if not ok:
            return None

        rotation, _ = cv2.Rodrigues(rvec)

        angles = cv2.RQDecomp3x3(rotation)[0]

        projetes, _ = cv2.projectPoints(MODELE_3D, rvec, tvec, K, dist)

        erreur = np.linalg.norm(points_2d - projetes.reshape(-1, 2), axis=1).mean()

        if not np.isfinite(erreur):
            return None

        if erreur > SEUIL_ERREUR_POSE:
            return None

        return {
            "angle_x": float(angles[0]),
            "angle_y": float(angles[1]),
            "angle_z": float(angles[2]),
            "rotation": rotation,
            "erreur_reprojection": float(erreur),
        }

    except (cv2.error, ValueError, IndexError):
        return None


# ============================================================
# DEROULEMENT ANGLE X
# ============================================================


def rotation_moyenne(rotations):
    """Rotation moyenne (moyenne chordale projetee sur SO(3))."""

    moyenne = np.mean(np.array(rotations, dtype=np.float64), axis=0)

    u, _, vt = np.linalg.svd(moyenne)

    resultat = u @ vt

    if np.linalg.det(resultat) < 0:
        u[:, -1] *= -1
        resultat = u @ vt

    return resultat


def ecart_rotation(rotation_ref, rotation_courante):
    """Ecart entre deux orientations de la tete, sans effet de bascule d'Euler.

    Retourne (ecart_global, ecart_pitch, ecart_yaw, ecart_roll) en degres.
    ecart_global est l'angle de la rotation relative (geodesique) : il ne peut
    pas sauter de 180 degres quand la decomposition en angles d'Euler bascule.
    """

    relative = rotation_courante @ rotation_ref.T

    cosinus = np.clip((np.trace(relative) - 1.0) / 2.0, -1.0, 1.0)

    ecart_global = float(np.degrees(np.arccos(cosinus)))

    angles = cv2.RQDecomp3x3(relative)[0]

    return ecart_global, float(angles[0]), float(angles[1]), float(angles[2])


def derouler_angle_x(angle_x, state):

    precedent = state["angle_x_precedent"]
    deroule = state["angle_x_deroule"]

    if precedent is None:
        resultat = angle_x
    else:
        difference = ((angle_x - precedent + 180.0) % 360.0) - 180.0

        resultat = deroule + difference

    state["angle_x_precedent"] = angle_x
    state["angle_x_deroule"] = resultat

    return resultat


# ============================================================
# CONNEXIONS DU SQUELETTE
# ============================================================

POSE_CONNECTIONS = [
    (0, 1),
    (1, 2),
    (2, 3),
    (3, 7),
    (0, 4),
    (4, 5),
    (5, 6),
    (6, 8),
    (9, 10),
    (11, 12),
    (11, 13),
    (13, 15),
    (15, 17),
    (15, 19),
    (15, 21),
    (17, 19),
    (12, 14),
    (14, 16),
    (16, 18),
    (16, 20),
    (16, 22),
    (18, 20),
    (11, 23),
    (12, 24),
    (23, 24),
    (23, 25),
    (25, 27),
    (27, 29),
    (29, 31),
    (27, 31),
    (24, 26),
    (26, 28),
    (28, 30),
    (30, 32),
    (28, 32),
]


# ============================================================
# ANALYSE DU CORPS AVEC POSE LANDMARKER
# ============================================================


def analyser_corps(landmarks):

    if landmarks is None or len(landmarks) < 33:
        return None

    def point(indice):

        lm = landmarks[indice]

        visibilite = getattr(lm, "visibility", 1.0)

        if visibilite is None:
            visibilite = 1.0

        if visibilite < SEUIL_VISIBILITE_CORPS:
            return None

        return np.array([lm.x, lm.y], dtype=np.float64)

    epaule_g = point(11)
    epaule_d = point(12)

    hanche_g = point(23)
    hanche_d = point(24)

    poignet_g = point(15)
    poignet_d = point(16)

    if any(p is None for p in [epaule_g, epaule_d, hanche_g, hanche_d]):
        return None

    centre_epaules = (epaule_g + epaule_d) / 2.0
    centre_hanches = (hanche_g + hanche_d) / 2.0

    dx = centre_epaules[0] - centre_hanches[0]
    dy = centre_hanches[1] - centre_epaules[1]

    angle_corps = math.degrees(math.atan2(dx, max(abs(dy), 1e-6)))

    difference_epaules = epaule_d - epaule_g

    angle_epaules = math.degrees(
        math.atan2(difference_epaules[1], difference_epaules[0])
    )

    bras_gauche_leve = poignet_g is not None and poignet_g[1] < epaule_g[1]

    bras_droit_leve = poignet_d is not None and poignet_d[1] < epaule_d[1]

    if bras_gauche_leve and bras_droit_leve:
        bras = "Deux bras leves"
    elif bras_gauche_leve:
        bras = "Bras gauche leve"
    elif bras_droit_leve:
        bras = "Bras droit leve"
    else:
        bras = "Bras non leves"

    inclinaison = abs(angle_corps) > SEUIL_INCLINAISON_CORPS

    epaules_inclinees = abs(angle_epaules) > SEUIL_INCLINAISON_EPAULES

    return {
        "angle_corps": angle_corps,
        "angle_epaules": angle_epaules,
        "bras": bras,
        "inclinaison": inclinaison,
        "epaules_inclinees": epaules_inclinees,
        "centre_epaules": centre_epaules,
        "centre_hanches": centre_hanches,
    }


# ============================================================
# DESSIN DU SQUELETTE
# ============================================================


def dessiner_pose_landmarker(frame, resultat):

    if not resultat.pose_landmarks:
        return []

    height, width = frame.shape[:2]

    analyses = []

    for landmarks in resultat.pose_landmarks:

        points = []
        visibilites = []

        for landmark in landmarks:

            x = int(landmark.x * width)
            y = int(landmark.y * height)

            visibilite = getattr(landmark, "visibility", 1.0)

            if visibilite is None:
                visibilite = 1.0

            visible = visibilite >= SEUIL_VISIBILITE_CORPS

            points.append((x, y))
            visibilites.append(visible)

        for debut, fin in POSE_CONNECTIONS:

            if debut >= len(points) or fin >= len(points):
                continue

            if visibilites[debut] and visibilites[fin]:

                cv2.line(frame, points[debut], points[fin], (0, 255, 255), 2)

        for i, point_xy in enumerate(points):

            if visibilites[i]:

                cv2.circle(frame, point_xy, 4, (0, 180, 0), -1)

        analyse = analyser_corps(landmarks)

        analyses.append(analyse)

    return analyses


# ============================================================
# YOLO : DETECTION DES POSTURES
# ============================================================


def detecter_postures(frame):

    resultats = posture_model.predict(
        source=frame,
        imgsz=640,
        conf=SEUIL_CONFIANCE_POSTURE,
        device="cpu",
        verbose=False,
    )

    detections = []

    if not resultats:
        return detections

    resultat = resultats[0]

    if resultat.boxes is None:
        return detections

    noms = resultat.names

    for boite in resultat.boxes:

        coords = boite.xyxy[0].cpu().numpy().astype(int)

        classe_id = int(boite.cls[0].item())
        confiance = float(boite.conf[0].item())

        if isinstance(noms, dict):
            nom = noms.get(classe_id, str(classe_id))
        else:
            nom = noms[classe_id]

        x1, y1, x2, y2 = coords.tolist()

        detections.append(
            {"bbox": (x1, y1, x2, y2), "classe": str(nom), "confiance": confiance}
        )

    return detections


# ============================================================
# AFFICHAGE YOLO
# ============================================================


def dessiner_postures(frame, detections):

    for detection in detections:

        x1, y1, x2, y2 = detection["bbox"]

        nom = detection["classe"]
        confiance = detection["confiance"]

        cv2.rectangle(frame, (x1, y1), (x2, y2), (255, 180, 0), 2)

        texte = f"{nom} ({confiance * 100:.0f}%)"

        cv2.putText(
            frame,
            texte,
            (max(5, x1), max(20, y1 - 8)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (255, 180, 0),
            2,
        )


# ============================================================
# AFFICHAGE DES INFORMATIONS CORPORELLES
# ============================================================


def dessiner_informations_corps(frame, analyses):

    y = 25

    if not analyses:

        cv2.putText(
            frame,
            "Corps: non detecte",
            (15, y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.5,
            (0, 180, 255),
            2,
        )

        return

    for index, analyse in enumerate(analyses):

        if analyse is None:
            continue

        lignes = [
            f"Corps {index + 1}: inclinaison {analyse['angle_corps']:.1f} deg",
            f"Epaules: {analyse['angle_epaules']:.1f} deg",
            analyse["bras"],
        ]

        for ligne in lignes:

            cv2.putText(
                frame, ligne, (15, y), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (0, 255, 255), 2
            )

            y += 20


# ============================================================
# RECONNAISSANCE FACIALE - CHARGEMENT DES REFERENCES
# ============================================================

print("Initialisation d'InsightFace...")
face_app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])
face_app.prepare(ctx_id=-1, det_size=(640, 640))
print("Modele InsightFace charge.")


def recuperer_seances_actives(token):
    """Récupère toutes les séances actives de l'institut."""

    headers = {"Authorization": f"Bearer {token}"}

    try:
        response = requests.get(SEANCES_URL, headers=headers, timeout=20)

        print("Statut API séances :", response.status_code)
        response.raise_for_status()

        data = response.json()
        sessions = data.get("sessions", [])

        print("Nombre de séances actives :", len(sessions))

        for seance in sessions:
            print(
                f"Salle {seance.get('salleId')} | "
                f"Matière : {seance.get('matiere')} | "
                f"Emploi : {seance.get('emploiId')} | "
                f"Étudiants : {seance.get('nombreEtudiants')}"
            )

        return sessions

    except requests.exceptions.RequestException as exc:
        print("Erreur de connexion à NestJS :", exc)
        return None


def associer_posture_visage(box_visage, detections_posture):
    """
    Associe une posture au visage si le centre du visage
    se trouve à l'intérieur de la boîte de détection du corps.
    """
    x1, y1, x2, y2 = box_visage
    centre_x = (x1 + x2) / 2
    centre_y = (y1 + y2) / 2

    for detection in detections_posture:
        px1, py1, px2, py2 = detection["bbox"]

        if px1 <= centre_x <= px2 and py1 <= centre_y <= py2:
            return detection

    return None


def envoyer_presence(token, etudiant_id, emploi_id, salle_id):
    url = f"{API_URL}/ai-device/presences"
    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "etudiantId": int(etudiant_id),
        "emploiId": int(emploi_id),
        "salleId": int(salle_id),
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=3,
        )

        if response.status_code in (200, 201):
            print(
                f"Présence confirmée : étudiant {etudiant_id} "
                f"| séance {emploi_id} | salle {salle_id}"
            )
            return True

        print(
            "Erreur enregistrement présence :",
            response.status_code,
            response.text,
        )
        return False

    except requests.exceptions.RequestException as exc:
        print("Erreur envoi présence :", exc)
        return False


def envoyer_annotation(
    token,
    etudiant_id,
    emploi_id,
    salle_id,
    etat_attention,
    emotion=None,
    engagement=None,
):
    """Envoie une annotation IA à NestJS."""

    url = f"{API_URL}/ai-device/annotations"

    headers = {"Authorization": f"Bearer {token}"}

    payload = {
        "etudiantId": int(etudiant_id),
        "emploiId": int(emploi_id),
        "salleId": int(salle_id),
        "etatAttention": etat_attention,
        "emotion": emotion,
        "engagement": engagement,
    }

    try:
        response = requests.post(url, json=payload, headers=headers, timeout=5)

        if response.status_code in (200, 201):
            return True

        print("Erreur sauvegarde annotation :", response.status_code)
        print(response.text)
        return False

    except requests.exceptions.RequestException as exc:
        print("Erreur envoi annotation :", exc)
        return False


# Les annotations sont envoyees en arriere-plan : un backend lent ou arrete ne
# doit jamais bloquer la boucle video (timeout reseau de 5 s par envoi).
_pool_annotations = ThreadPoolExecutor(max_workers=2, thread_name_prefix="annotation")
_annotations_en_attente = threading.BoundedSemaphore(30)


def envoyer_annotation_async(*args, **kwargs):
    """Envoie une annotation sans attendre la reponse. Si trop d'envois sont deja
    en attente (backend injoignable), l'annotation est abandonnee."""

    if not _annotations_en_attente.acquire(blocking=False):
        return

    def tache():
        try:
            envoyer_annotation(*args, **kwargs)
        finally:
            _annotations_en_attente.release()

    _pool_annotations.submit(tache)


def envoyer_detection_posture(
    token,
    etudiant_id,
    emploi_id,
    salle_id,
    detection,
):
    """Envoie une détection de posture à NestJS."""

    url = f"{API_URL}/ai-device/annotations/postures"
    headers = {"Authorization": f"Bearer {token}"}

    x1, y1, x2, y2 = detection["bbox"]

    payload = {
        "etudiantId": int(etudiant_id),
        "emploiId": int(emploi_id),
        "salleId": int(salle_id),
        "classePosture": detection["classe"],
        "confiance": float(detection["confiance"]),
        "x1": float(x1),
        "y1": float(y1),
        "x2": float(x2),
        "y2": float(y2),
    }

    try:
        response = requests.post(
            url,
            json=payload,
            headers=headers,
            timeout=5,
        )

        if response.status_code in (200, 201):
            print(
                f"Posture enregistrée : étudiant {etudiant_id} "
                f"| {detection['classe']} "
                f"| confiance {detection['confiance']:.2f}"
            )
            return True

        print("Erreur sauvegarde posture :", response.status_code)
        print(response.text)
        return False

    except requests.exceptions.RequestException as exc:
        print("Erreur envoi posture :", exc)
        return False


def preparer_references_faciales(etudiants, token):
    references = []
    headers = {"Authorization": f"Bearer {token}"}
    for etudiant in etudiants:
        chemin = etudiant.get("photo")
        if not chemin:
            print("Photo absente pour :", etudiant.get("id"))
            continue
        url = chemin if chemin.startswith("http") else API_URL + chemin
        try:
            response = requests.get(url, headers=headers, timeout=20)
            response.raise_for_status()
            image = cv2.imdecode(
                np.frombuffer(response.content, np.uint8), cv2.IMREAD_COLOR
            )
            if image is None:
                print("Photo illisible pour :", etudiant.get("id"))
                continue
            visages = face_app.get(image)
            if not visages:
                print("Aucun visage sur la photo :", etudiant.get("id"))
                continue
            visage = max(
                visages, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1])
            )
            prenom = etudiant.get("prenom") or ""
            nom = etudiant.get("nom") or ""
            references.append(
                {
                    "id": etudiant.get("id"),
                    "nom_complet": (prenom + " " + nom).strip()
                    or f"Etudiant {etudiant.get('id')}",
                    "embedding": visage.normed_embedding,
                }
            )
            print("Référence faciale préparée :", (prenom + " " + nom).strip())
        except Exception as exc:
            print(f"Erreur photo étudiant {etudiant.get('id')} : {exc}")
    return references


def reconnaitre_embedding(embedding, references):
    meilleur_score = -1.0
    meilleur = None
    for reference in references:
        score = float(np.dot(embedding, reference["embedding"]))
        if score > meilleur_score:
            meilleur_score = score
            meilleur = reference
    if meilleur is not None and meilleur_score >= SEUIL_RECONNAISSANCE:
        return meilleur["id"], meilleur["nom_complet"], meilleur_score
    return None, "INCONNU", meilleur_score


def calculer_iou(box_a, box_b):
    ax1, ay1, ax2, ay2 = box_a
    bx1, by1, bx2, by2 = box_b
    x1, y1 = max(ax1, bx1), max(ay1, by1)
    x2, y2 = min(ax2, bx2), min(ay2, by2)
    intersection = max(0, x2 - x1) * max(0, y2 - y1)
    aire_a = max(0, ax2 - ax1) * max(0, ay2 - ay1)
    aire_b = max(0, bx2 - bx1) * max(0, by2 - by1)
    union = aire_a + aire_b - intersection
    return intersection / union if union > 0 else 0.0


def associer_identite(box_media_pipe, detections_insightface):
    """Associe un visage MediaPipe au visage InsightFace ayant le meilleur IoU."""
    meilleur = None
    meilleur_iou = 0.0
    for detection in detections_insightface:
        iou = calculer_iou(box_media_pipe, detection["bbox"])
        if iou > meilleur_iou:
            meilleur_iou = iou
            meilleur = detection
    if meilleur is not None and meilleur_iou >= SEUIL_CHEVAUCHEMENT_VISAGE:
        return meilleur["id"], meilleur["nom"], meilleur["score"]
    return None, "INCONNU", -1.0


# ============================================================
# ETAT INDIVIDUEL DES VISAGES
# ============================================================


def nouveau_etat():

    return {
        "attention_stable": "INDETERMINE",
        "etudiant_id": None,
        "nom_etudiant": "INCONNU",
        "score_reconnaissance": -1.0,
        "attention_candidate": None,
        "attention_candidate_since": None,
        "last_inference": 0.0,
        "last_seen": 0.0,
        "bbox": None,
        "last_debug": 0.0,
        "emotion": "En attente",
        "emotion_conf": 0.0,
        "drowsiness": "En attente",
        "drowsiness_conf": 0.0,
        "engagement": "En attente",
        "engagement_conf": 0.0,
        "ear": None,
        "ear_left": None,
        "ear_right": None,
        "eye_closed_since": None,
        "somnolent": False,
        "gaze_valid": False,
        "gaze_x_left": None,
        "gaze_x_right": None,
        "gaze_difference": None,
        "looking_away_since": None,
        "derniere_tete_decalee": None,
        "derniere_pose_fiable": None,
        "angle_x_precedent": None,
        "angle_x_deroule": None,
        "angle_x": None,
        "angle_y": None,
        "angle_z": None,
        "erreur_reprojection": None,
        "ecart_global": None,
        "orientation_decalee": None,
        "pose_valide": False,
        "calibration_start": None,
        "calibration_angles": [],
        "calibration_rotations": [],
        "reference_neutre": None,
        "calibration_terminee": False,
        "presence_candidate_id": None,
        "presence_confirmations": 0,
        "presence_candidate_since": None,
        "presence_dernier_essai": 0.0,
    }


# ------------------------------------------------------------
# RATTACHEMENT D'UN VISAGE A SON ETAT
# ------------------------------------------------------------
# MediaPipe ne garantit pas l'ordre des visages d'une image a l'autre : l'index
# du visage ne peut donc pas servir de cle. L'etat (calibration, chronometres,
# lissage...) est range par etudiant reconnu ("etu_<id>"), ou, tant que le
# visage n'est pas reconnu, par suivi de position ("suivi_<n>").

SEUIL_IOU_SUIVI = 0.30  # recouvrement minimal entre deux images consecutives
DELAI_SUIVI_MAX = 2.0  # un visage non vu depuis ce delai n'est plus suivi (s)
DELAI_PURGE_SUIVI = 30.0  # suppression des suivis anonymes anciens (s)

_compteur_suivi = itertools.count(1)


def resoudre_cle_etat(face_states, bbox, etudiant_id, cles_utilisees, now):
    """Retourne la cle de l'etat correspondant a ce visage (cree si besoin)."""

    # Nettoyage des suivis anonymes anciens
    for cle in [
        c
        for c, st in face_states.items()
        if c.startswith("suivi_") and now - st["last_seen"] > DELAI_PURGE_SUIVI
    ]:
        del face_states[cle]

    # 1. Candidat par suivi de position (meme visage qu'a l'image precedente)
    cle_suivi = None
    meilleur_iou = 0.0

    for cle, st in face_states.items():

        if cle in cles_utilisees or st.get("bbox") is None:
            continue

        if now - st["last_seen"] > DELAI_SUIVI_MAX:
            continue

        iou = calculer_iou(bbox, st["bbox"])

        if iou >= SEUIL_IOU_SUIVI and iou > meilleur_iou:
            meilleur_iou = iou
            cle_suivi = cle

    # 2. Visage reconnu : l'identite prime sur la position
    if etudiant_id is not None:

        cle_etu = f"etu_{etudiant_id}"

        if cle_etu not in cles_utilisees:

            if cle_etu in face_states:

                # Le suivi anonyme du meme visage devient inutile
                if (
                    cle_suivi is not None
                    and cle_suivi != cle_etu
                    and cle_suivi.startswith("suivi_")
                ):
                    del face_states[cle_suivi]

                return cle_etu

            if cle_suivi is not None and cle_suivi.startswith("suivi_"):

                # L'etat construit pendant que le visage etait inconnu
                # (calibration en cours...) est conserve et rattache a l'etudiant
                face_states[cle_etu] = face_states.pop(cle_suivi)
                return cle_etu

            face_states[cle_etu] = nouveau_etat()
            return cle_etu

    # 3. Visage non reconnu (ou identite deja prise par un autre visage)
    if cle_suivi is not None:
        return cle_suivi

    cle = f"suivi_{next(_compteur_suivi)}"
    face_states[cle] = nouveau_etat()
    return cle


face_states = {}

dernier_etat_envoye = {}
dernier_essai_envoi = {}
# ============================================================
# FUSION DES SIGNAUX
# ============================================================


def ear_est_fiable(state):
    """Meme regle de validite que l'analyse hors ligne (ear_valide_analyse).

    L'EAR n'est exploitable que si la pose est calculee et calibree, si la
    tete reste a moins de 45 degres du neutre (yaw et pitch), si les deux yeux
    sont coherents entre eux et si chaque valeur est dans l'intervalle admis.
    """

    ear_g = state["ear_left"]
    ear_d = state["ear_right"]

    if ear_g is None or ear_d is None or ear_d <= 0:
        return False

    if not state["pose_valide"] or not state["calibration_terminee"]:
        return False

    ecart_pitch = state.get("ecart_pitch")
    ecart_yaw = state.get("ecart_yaw")

    if ecart_pitch is None or ecart_yaw is None:
        return False

    if abs(ecart_pitch) > ORIENTATION_MAX_EAR or abs(ecart_yaw) > ORIENTATION_MAX_EAR:
        return False

    if not (0.0 <= ear_g <= EAR_MAX_VALIDE and 0.0 <= ear_d <= EAR_MAX_VALIDE):
        return False

    return RATIO_EAR_MIN <= ear_g / ear_d <= RATIO_EAR_MAX


def calculer_etat_attention(state, now):

    # 1. Priorite a la somnolence
    if state["somnolent"]:
        state["looking_away_since"] = None
        return "SOMNOLENT"

    # 2. Verification de l'orientation de la tete
    pose_fiable = (
        state["pose_valide"]
        and state["calibration_terminee"]
        and state["ecart_global"] is not None
    )

    if pose_fiable:
        state["derniere_pose_fiable"] = now
        state["derniere_tete_decalee"] = state["orientation_decalee"] is True

    pose_recente = (
        state["derniere_pose_fiable"] is not None
        and now - state["derniere_pose_fiable"] <= TOLERANCE_POSE
    )

    tete_decalee = pose_recente and state["derniere_tete_decalee"] is True

    # 3. Verification de l'engagement
    engagement = (
        str(state["engagement"]).strip().lower().replace("_", " ").replace("-", " ")
    )

    regard_detourne = engagement == "looking away" and state["engagement_conf"] >= 60.0

    # 4. Detection de distraction
    signal_distraction = tete_decalee or regard_detourne

    if signal_distraction:

        if state["looking_away_since"] is None:
            state["looking_away_since"] = now

        duree = now - state["looking_away_since"]

        if duree >= DURATION_DISTRACTION:
            return "DISTRAIT"

        return "INDETERMINE"

    else:
        state["looking_away_since"] = None

    # 5. Verification des yeux ouverts
    yeux_ouverts = (
        state["ear_left"] is not None
        and state["ear_right"] is not None
        and state["ear"] is not None
        and EAR_THRESHOLD <= state["ear"] <= 0.60
    )

    # 6. Verification de la somnolence
    drowsiness = (
        str(state["drowsiness"]).strip().lower().replace("_", "").replace(" ", "")
    )

    somnolence_absente = drowsiness == "notdrowsy"

    # 7. Classification attentive
    # La pose momentanement indisponible ne bloque plus ATTENTIF.
    if yeux_ouverts and somnolence_absente:
        return "ATTENTIF"

    return "INDETERMINE"


# ============================================================
# STABILISATION
# ============================================================


def stabiliser_etat_attention(state, now):

    candidat = calculer_etat_attention(state, now)

    if candidat in ("SOMNOLENT", "DISTRAIT"):

        state["attention_stable"] = candidat
        state["attention_candidate"] = None
        state["attention_candidate_since"] = None

        return candidat

    if candidat == state["attention_stable"]:

        state["attention_candidate"] = None
        state["attention_candidate_since"] = None

        return state["attention_stable"]

    if candidat != state["attention_candidate"]:

        state["attention_candidate"] = candidat
        state["attention_candidate_since"] = now

    duree = now - state["attention_candidate_since"]

    seuil = 1.0 if candidat == "ATTENTIF" else 0.5

    if duree >= seuil:

        state["attention_stable"] = candidat

        state["attention_candidate"] = None
        state["attention_candidate_since"] = None

    return state["attention_stable"]


# ============================================================
# CONNEXION A LA SEANCE ET PREPARATION DES REFERENCES
# ============================================================


print("\nSMARTCLASS - IDENTIFICATION DES ETUDIANTS")

# Authentification automatique de l'appareil IA
ai_auth = AIDeviceAuth()

try:
    token = ai_auth.authentifier()
except Exception as exc:
    raise SystemExit(f"Authentification IA impossible : {exc}")

seances_actives = recuperer_seances_actives(token)

while not seances_actives:
    print("\nAucune séance active.")
    print("Prochaine vérification dans 30 secondes...")

    time.sleep(30)

    seances_actives = recuperer_seances_actives(token)

    if seances_actives is None:
        print("API indisponible. Nouvelle tentative dans 30 secondes...")
        seances_actives = []


def preparer_configurations_seances(seances_actives, token):

    configurations = []

    for seance in seances_actives:

        emploi_id = seance.get("emploiId")
        etudiants_seance = seance.get("etudiants", [])

        if not emploi_id:
            print("Séance ignorée : emploiId introuvable.")
            continue

        if not etudiants_seance:
            print(
                f"Séance {emploi_id} : aucun étudiant enregistré. "
                f"Détection IA sans identification."
            )

        print(f"\nPréparation de la séance {emploi_id}")
        print("Salle :", seance.get("salleId"))

        references_faciales = preparer_references_faciales(etudiants_seance, token)

        if not references_faciales:
            print(
                f"Aucune référence faciale pour la séance {emploi_id}. "
                f"Détection IA sans identification."
            )
        camera_config = seance.get("camera")
        print("Configuration caméra reçue :", camera_config)
        configurations.append(
            {
                "seance": seance,
                "emploi_id": emploi_id,
                "etudiants": etudiants_seance,
                "references_faciales": references_faciales,
                "camera": camera_config,
            }
        )

        print(f"{len(references_faciales)} référence(s) faciale(s) chargée(s).")

    print(f"\n{len(configurations)} séance(s) prête(s).")

    return configurations


configurations_seances = preparer_configurations_seances(seances_actives, token)


# ============================================================
# OUVERTURE CAMERA
# ============================================================
# Initialisation des gestionnaires de caméras
def demarrer_cameras(configurations_seances):

    gestionnaires = []

    for configuration in configurations_seances:

        seance = configuration["seance"]
        camera_config = configuration.get("camera")

        if not camera_config:
            print(f"Aucune caméra configurée pour la salle " f"{seance.get('salleId')}")
            continue

        gestionnaire = GestionnaireCamera(camera_config)

        if gestionnaire.demarrer():

            gestionnaires.append(
                {"gestionnaire": gestionnaire, "configuration": configuration}
            )

            print(
                f"Caméra {camera_config.get('type', 'USB')} prête "
                f"pour la salle {seance.get('salleId')}"
            )

        else:
            print(
                f"Impossible de démarrer la caméra de la salle "
                f"{seance.get('salleId')}"
            )

    print(f"\n{len(gestionnaires)} caméra(s) démarrée(s).")

    return gestionnaires


gestionnaires_cameras = demarrer_cameras(configurations_seances)

# ============================================================
# INITIALISATION DES CONTEXTES PAR CAMERA
# ============================================================


def initialiser_contextes_ia(gestionnaires_cameras):

    for entree in gestionnaires_cameras:

        configuration = entree["configuration"]

        entree["runtime"] = {
            "timestamp_precedent": -1,
            "face_states": {},
            "detections_identite": [],
            "derniere_reconnaissance": 0.0,
            "dernieres_detections_posture": [],
            "derniere_prediction_posture": 0.0,
            "dernier_etat_envoye": {},
            "dernier_essai_envoi": {},
            "etudiants_suivis": {},
            "derniere_posture_envoyee": {},
            "presences_enregistrees": set(),
        }

        print(
            f"Contexte IA initialisé pour la salle "
            f"{configuration['seance'].get('salleId')}"
        )


def calculer_signature_seances(seances):

    return tuple(
        sorted(
            (int(seance["emploiId"]), int(seance["salleId"]))
            for seance in seances
            if seance.get("emploiId") and seance.get("salleId")
        )
    )


start = time.monotonic()

initialiser_contextes_ia(gestionnaires_cameras)
# Surveillance automatique des changements de séances
INTERVALLE_VERIFICATION_SEANCES = 30

signature_seances = calculer_signature_seances(seances_actives)

derniere_verification_seances = time.monotonic()
print("\nSmartClass temps reel actif.")
print("Place ton visage face a la camera.")
print("La calibration dure au minimum 7 secondes.")
print("Appuie sur Q pour quitter.\n")


# ============================================================
# BOUCLE TEMPS REEL
# ============================================================

try:
    timestamp_precedent = -1

    while True:

        # ================================================
        # VERIFICATION AUTOMATIQUE DES SEANCES
        # ================================================

        maintenant = time.monotonic()

        if (
            maintenant - derniere_verification_seances
            >= INTERVALLE_VERIFICATION_SEANCES
        ):

            print("\nVerification des séances actives...")

            nouvelles_seances = recuperer_seances_actives(token)

            if nouvelles_seances is not None:

                nouvelle_signature = calculer_signature_seances(nouvelles_seances)

                changement = nouvelle_signature != signature_seances

                nouvelle_tentative_camera = (
                    bool(nouvelle_signature) and not gestionnaires_cameras
                )

                if changement or nouvelle_tentative_camera:

                    print("\nChangement détecté. Actualisation des caméras...")

                    for entree in gestionnaires_cameras:
                        try:
                            entree["gestionnaire"].arreter()
                        except Exception as exc:
                            print("Erreur fermeture caméra :", exc)

                    cv2.destroyAllWindows()

                    seances_actives = nouvelles_seances

                    configurations_seances = preparer_configurations_seances(
                        seances_actives, token
                    )

                    gestionnaires_cameras = demarrer_cameras(configurations_seances)

                    initialiser_contextes_ia(gestionnaires_cameras)

                    signature_seances = nouvelle_signature

                    print("Actualisation des séances terminée.")

            derniere_verification_seances = maintenant

        # ================================================
        # TRAITEMENT DE CHAQUE CAMERA
        # ================================================

        for entree in gestionnaires_cameras:

            gestionnaire_camera = entree["gestionnaire"]
            configuration = entree["configuration"]
            runtime = entree["runtime"]
            presences_enregistrees = runtime["presences_enregistrees"]

            seance = configuration["seance"]
            emploi_id = configuration["emploi_id"]
            salle_id = int(seance["salleId"])

            references_faciales = configuration["references_faciales"]

            face_states = runtime["face_states"]

            detections_identite = runtime["detections_identite"]

            derniere_reconnaissance = runtime["derniere_reconnaissance"]

            dernieres_detections_posture = runtime["dernieres_detections_posture"]

            derniere_prediction_posture = runtime["derniere_prediction_posture"]

            dernier_etat_envoye = runtime["dernier_etat_envoye"]

            dernier_essai_envoi = runtime["dernier_essai_envoi"]

            etudiants_suivis = runtime["etudiants_suivis"]

            derniere_posture_envoyee = runtime["derniere_posture_envoyee"]

            # --------------------------------------------
            # LECTURE CAMERA
            # --------------------------------------------

            frame = gestionnaire_camera.lire_image()

            if frame is None:
                continue

            frame = cv2.flip(frame, 1)

            height, width = frame.shape[:2]

            frame_original = frame.copy()

            rgb = cv2.cvtColor(frame_original, cv2.COLOR_BGR2RGB)

            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)

            timestamp = int((time.monotonic() - start) * 1000)

            timestamp = max(timestamp, timestamp_precedent + 1)

            timestamp_precedent = timestamp

            now = time.monotonic()

            # --------------------------------------------
            # FACE LANDMARKER
            # --------------------------------------------

            result = landmarker.detect_for_video(image, timestamp)

            # --------------------------------------------
            # POSE LANDMARKER
            # --------------------------------------------

            pose_result = pose_landmarker.detect_for_video(image, timestamp)

            analyses_corps = dessiner_pose_landmarker(frame, pose_result)

            dessiner_informations_corps(frame, analyses_corps)

            # --------------------------------------------
            # RECONNAISSANCE FACIALE INSIGHTFACE
            # --------------------------------------------
            nouvelle_reconnaissance = False
            if now - derniere_reconnaissance >= INTERVALLE_RECONNAISSANCE:

                detections_identite = []

                if references_faciales:

                    for visage_if in face_app.get(frame_original):

                        bbox_if = tuple(map(int, visage_if.bbox))

                        etudiant_id, nom_reconnu, score_reconnu = reconnaitre_embedding(
                            visage_if.normed_embedding, references_faciales
                        )

                        detections_identite.append(
                            {
                                "bbox": bbox_if,
                                "id": etudiant_id,
                                "nom": nom_reconnu,
                                "score": score_reconnu,
                            }
                        )

                derniere_reconnaissance = now
                nouvelle_reconnaissance = True

            # --------------------------------------------
            # YOLO POSTURE
            # --------------------------------------------

            if now - derniere_prediction_posture >= INTERVALLE_POSTURE:

                dernieres_detections_posture = detecter_postures(frame_original)

                derniere_prediction_posture = now

            dessiner_postures(frame, dernieres_detections_posture)

            # --------------------------------------------
            # TEXTE POSTURE YOLO
            # --------------------------------------------

            if dernieres_detections_posture:

                actions_posture = list(
                    dict.fromkeys(d["classe"] for d in dernieres_detections_posture)
                )

                posture_text = "Posture YOLO: " + ", ".join(actions_posture)

            else:

                posture_text = "Posture YOLO: aucune detection"

            cv2.putText(
                frame,
                posture_text[:100],
                (15, height - 20),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.48,
                (255, 180, 0),
                2,
            )

            # ============================================
            # VISAGES DETECTES
            # ============================================

            if result.face_landmarks:

                cles_utilisees = set()

                for face_id, face in enumerate(result.face_landmarks):

                    # ------------------------------------
                    # BOUNDING BOX VISAGE
                    # ------------------------------------

                    x_values = [p.x for p in face]
                    y_values = [p.y for p in face]

                    x1 = max(0, int(min(x_values) * width))

                    y1 = max(0, int(min(y_values) * height))

                    x2 = min(width, int(max(x_values) * width))

                    y2 = min(height, int(max(y_values) * height))

                    if x2 <= x1 or y2 <= y1:
                        continue

                    # ------------------------------------
                    # IDENTIFICATION DE L'ETUDIANT
                    # ------------------------------------
                    etudiant_id, nom_etudiant, score_identite = associer_identite(
                        (x1, y1, x2, y2), detections_identite
                    )

                    # ------------------------------------
                    # ETAT RATTACHE A L'ETUDIANT (et non a l'index du visage)
                    # ------------------------------------
                    cle_etat = resoudre_cle_etat(
                        face_states,
                        (x1, y1, x2, y2),
                        etudiant_id,
                        cles_utilisees,
                        now,
                    )

                    cles_utilisees.add(cle_etat)

                    state = face_states[cle_etat]

                    state["last_seen"] = now
                    state["bbox"] = (x1, y1, x2, y2)

                    # Identite : mise a jour si le visage est reconnu ; sinon on
                    # conserve celle deja etablie pour ce visage suivi
                    # (jamais d'ecrasement si deux visages recoivent le meme identifiant)
                    if etudiant_id is not None and (
                        state["etudiant_id"] is None or cle_etat == f"etu_{etudiant_id}"
                    ):
                        state["etudiant_id"] = etudiant_id
                        state["nom_etudiant"] = nom_etudiant
                        state["score_reconnaissance"] = score_identite

                    # Confirmation de présence : compter uniquement les nouvelles reconnaissances
                    if nouvelle_reconnaissance:
                        identite_valide = (
                            etudiant_id is not None
                            and score_identite is not None
                            and score_identite >= SEUIL_RECONNAISSANCE
                        )

                        if not identite_valide:
                            state["presence_candidate_id"] = None
                            state["presence_confirmations"] = 0
                            state["presence_candidate_since"] = None

                        else:
                            if state["presence_candidate_id"] == etudiant_id:
                                state["presence_confirmations"] += 1
                            else:
                                state["presence_candidate_id"] = etudiant_id
                                state["presence_confirmations"] = 1
                                state["presence_candidate_since"] = now

                            candidate_since = state["presence_candidate_since"]

                            if (
                                int(etudiant_id) not in presences_enregistrees
                                and state["presence_confirmations"]
                                >= PRESENCE_CONFIRMATIONS_MIN
                                and candidate_since is not None
                                and now - candidate_since >= PRESENCE_DUREE_CONFIRMATION
                                and now - state["presence_dernier_essai"] >= 5.0
                            ):
                                succes_presence = envoyer_presence(
                                    token,
                                    etudiant_id,
                                    emploi_id,
                                    salle_id,
                                )

                                state["presence_dernier_essai"] = now

                                if succes_presence:
                                    presences_enregistrees.add(int(etudiant_id))

                    crop = rgb[y1:y2, x1:x2]

                    if crop.size == 0:
                        continue

                    pil_image = Image.fromarray(crop)

                    # ------------------------------------
                    # PREDICTIONS MOBILENET
                    # ------------------------------------

                    if now - state["last_inference"] >= INTERVALLE_PREDICTION:

                        emotion_tensor = (
                            emotion_transform(pil_image).unsqueeze(0).to(DEVICE)
                        )

                        drowsy_tensor = (
                            drowsy_transform(pil_image).unsqueeze(0).to(DEVICE)
                        )

                        engagement_tensor = (
                            engagement_transform(pil_image).unsqueeze(0).to(DEVICE)
                        )

                        with torch.inference_mode():

                            emotion_probs = torch.softmax(
                                emotion_model(emotion_tensor), dim=1
                            )

                            emotion_conf, emotion_idx = emotion_probs.max(dim=1)

                            state["emotion"] = emotion_classes[emotion_idx.item()]

                            state["emotion_conf"] = emotion_conf.item() * 100

                            drowsy_probs = torch.softmax(
                                drowsy_model(drowsy_tensor), dim=1
                            )

                            # Decision par seuil sur P(drowsy), pas par argmax
                            p_drowsy = drowsy_probs[
                                0, drowsy_classes.index("drowsy")
                            ].item()
                            p_notdrowsy = drowsy_probs[
                                0, drowsy_classes.index("notdrowsy")
                            ].item()

                            if p_drowsy >= SEUIL_DROWSY:
                                state["drowsiness"] = "drowsy"
                                state["drowsiness_conf"] = p_drowsy * 100
                            else:
                                state["drowsiness"] = "notdrowsy"
                                state["drowsiness_conf"] = p_notdrowsy * 100

                            engagement_probs = torch.softmax(
                                engagement_model(engagement_tensor), dim=1
                            )

                            engagement_conf, engagement_idx = engagement_probs.max(
                                dim=1
                            )

                            state["engagement"] = engagement_classes[
                                engagement_idx.item()
                            ]

                            state["engagement_conf"] = engagement_conf.item() * 100

                        state["last_inference"] = now

                    # ------------------------------------
                    # CALCUL EAR
                    # ------------------------------------

                    ear_left = calculer_ear(face, LEFT_EYE_EAR)

                    ear_right = calculer_ear(face, RIGHT_EYE_EAR)

                    state["ear_left"] = ear_left
                    state["ear_right"] = ear_right

                    if ear_left is not None and ear_right is not None:
                        ear = (ear_left + ear_right) / 2.0
                    else:
                        ear = None

                    state["ear"] = ear

                    # ------------------------------------
                    # FIABILITE DU REGARD
                    # ------------------------------------

                    gaze = calculer_fiabilite_regard(face)

                    if gaze is None:

                        state["gaze_valid"] = False
                        state["gaze_x_left"] = None
                        state["gaze_x_right"] = None
                        state["gaze_difference"] = None

                    else:

                        state["gaze_valid"] = True

                        state["gaze_x_left"] = gaze["x_gauche"]
                        state["gaze_x_right"] = gaze["x_droite"]

                        state["gaze_difference"] = gaze["difference_x"]

                    # ------------------------------------
                    # ORIENTATION DE LA TETE
                    # ------------------------------------

                    pose = calculer_orientation(face, width, height)

                    if pose is not None:

                        state["pose_valide"] = True

                        angle_x_deroule = derouler_angle_x(pose["angle_x"], state)

                        state["angle_x"] = angle_x_deroule
                        state["angle_y"] = pose["angle_y"]
                        state["angle_z"] = pose["angle_z"]

                        state["erreur_reprojection"] = pose["erreur_reprojection"]

                        # CALIBRATION NEUTRE

                        if not state["calibration_terminee"]:

                            if state["calibration_start"] is None:
                                state["calibration_start"] = now

                            state["calibration_angles"].append(
                                [angle_x_deroule, pose["angle_y"], pose["angle_z"]]
                            )

                            state["calibration_rotations"].append(pose["rotation"])

                            duree_calibration = now - state["calibration_start"]

                            nombre_poses = len(state["calibration_angles"])

                            if (
                                duree_calibration >= DUREE_CALIBRATION
                                and nombre_poses >= MIN_POSES_CALIBRATION
                            ):

                                valeurs = np.array(
                                    state["calibration_angles"], dtype=np.float64
                                )

                                reference = np.median(valeurs, axis=0)

                                state["reference_neutre"] = {
                                    "angle_x_deroule": float(reference[0]),
                                    "angle_y": float(reference[1]),
                                    "angle_z": float(reference[2]),
                                    # Reference utilisee pour les ecarts : la
                                    # rotation moyenne (insensible aux bascules
                                    # des angles d'Euler vers +-180 degres)
                                    "rotation": rotation_moyenne(
                                        state["calibration_rotations"]
                                    ),
                                }

                                state["calibration_terminee"] = True

                                print(f"Calibration visage {face_id + 1} terminee.")

                        # ECART PAR RAPPORT AU NEUTRE

                        if state["calibration_terminee"]:

                            reference = state["reference_neutre"]

                            (
                                ecart_global,
                                ecart_x,
                                ecart_y,
                                ecart_z,
                            ) = ecart_rotation(reference["rotation"], pose["rotation"])

                            state["ecart_global"] = ecart_global
                            state["ecart_pitch"] = ecart_x
                            state["ecart_yaw"] = ecart_y

                            state["orientation_decalee"] = (
                                ecart_global > SEUIL_ORIENTATION
                            )

                    else:

                        state["pose_valide"] = False
                        state["erreur_reprojection"] = None
                        state["ecart_global"] = None
                        state["ecart_pitch"] = None
                        state["ecart_yaw"] = None
                        state["orientation_decalee"] = None

                    # ------------------------------------
                    # SOMNOLENCE (apres la pose : l'EAR doit etre fiable)
                    # ------------------------------------

                    if ear is not None and ear_est_fiable(state):

                        if ear < EAR_THRESHOLD:

                            if state["eye_closed_since"] is None:
                                state["eye_closed_since"] = now

                            if now - state["eye_closed_since"] >= DURATION_SOMNOLENCE:
                                state["somnolent"] = True

                        else:

                            state["eye_closed_since"] = None
                            state["somnolent"] = False

                    else:

                        # EAR non fiable (tete trop tournee, yeux incoherents,
                        # pose non calibree) : aucune decision de somnolence
                        state["eye_closed_since"] = None
                        state["somnolent"] = False

                    # ------------------------------------
                    # FUSION FINALE
                    # ------------------------------------

                    attention = stabiliser_etat_attention(state, now)

                    # ====================================
                    # SAUVEGARDE ANNOTATIONS ATTENTION
                    # ====================================

                    etudiant_id = state["etudiant_id"]

                    if etudiant_id is not None:

                        etudiant_id = int(etudiant_id)

                        # Derniere fois ou cet etudiant a ete vu par la camera
                        etudiants_suivis[etudiant_id] = now

                        dernier_essai = dernier_essai_envoi.get(etudiant_id, 0.0)

                        # Échantillonnage régulier : une annotation toutes les
                        # INTERVALLE_ANNOTATION secondes, même si l'état ne change
                        # pas. Chaque ligne représente ainsi une durée égale, et le
                        # score d'attention calculé par le backend est proportionnel
                        # au temps passé dans chaque état.
                        if now - dernier_essai >= INTERVALLE_ANNOTATION:

                            emotion = (
                                state["emotion"]
                                if state["emotion"] != "En attente"
                                else None
                            )

                            engagement = (
                                state["engagement"]
                                if state["engagement"] != "En attente"
                                else None
                            )

                            envoyer_annotation_async(
                                token,
                                etudiant_id,
                                emploi_id,
                                salle_id,
                                attention,
                                emotion,
                                engagement,
                            )

                            dernier_essai_envoi[etudiant_id] = now

                            dernier_etat_envoye[etudiant_id] = attention

                    # ====================================
                    # SAUVEGARDE AUTOMATIQUE DES POSTURES
                    # ====================================

                    if etudiant_id is not None:

                        posture_etudiant = associer_posture_visage(
                            (x1, y1, x2, y2), dernieres_detections_posture
                        )

                        if posture_etudiant is not None:

                            classe_posture = posture_etudiant["classe"]

                            derniere_classe = derniere_posture_envoyee.get(etudiant_id)

                            # Enregistrer uniquement si la posture change.

                            if classe_posture != derniere_classe:

                                succes_posture = envoyer_detection_posture(
                                    token,
                                    etudiant_id,
                                    emploi_id,
                                    salle_id,
                                    posture_etudiant,
                                )

                                if succes_posture:

                                    derniere_posture_envoyee[etudiant_id] = (
                                        classe_posture
                                    )

                        else:

                            # Permet de sauvegarder à nouveau la même
                            # posture après une interruption de détection.

                            derniere_posture_envoyee.pop(etudiant_id, None)

                    # ------------------------------------
                    # DEBUG
                    # ------------------------------------

                    if now - state["last_debug"] >= 1.0:

                        print(
                            f"[DEBUG] Visage={face_id + 1} | "
                            f"Etudiant={state['nom_etudiant']} "
                            f"(ID={state['etudiant_id']}) | "
                            f"Emotion={state['emotion']} | "
                            f"Engagement={state['engagement']} | "
                            f"Confiance={state['engagement_conf']:.1f}% | "
                            f"PoseValide={state['pose_valide']} | "
                            f"Calibration={state['calibration_terminee']} | "
                            f"ErreurPose={state['erreur_reprojection']} | "
                            f"Ecart={state['ecart_global']} | "
                            f"OrientationDecalee={state['orientation_decalee']} | "
                            f"GazeValide={state['gaze_valid']} | "
                            f"Attention={attention}"
                        )

                        state["last_debug"] = now

                    # ------------------------------------
                    # COULEURS
                    # ------------------------------------

                    couleurs = {
                        "ATTENTIF": (0, 180, 0),
                        "DISTRAIT": (0, 165, 255),
                        "SOMNOLENT": (0, 0, 255),
                        "INDETERMINE": (180, 180, 180),
                    }

                    color = couleurs[attention]

                    # ------------------------------------
                    # TEXTES CALIBRATION
                    # ------------------------------------

                    if not state["calibration_terminee"]:

                        if state["calibration_start"] is None:
                            calibration_text = "Calibration: attente"
                        else:
                            progression = min(
                                now - state["calibration_start"], DUREE_CALIBRATION
                            )

                            calibration_text = f"Calibration: {progression:.1f}/7.0s"

                        orientation_text = "Orientation: calibration"

                    else:

                        calibration_text = "Calibration: terminee"

                        if state["ecart_global"] is not None:

                            statut = (
                                "DECALEE" if state["orientation_decalee"] else "NORMALE"
                            )

                            orientation_text = (
                                f"Ecart tete: {state['ecart_global']:.1f} deg "
                                f"({statut})"
                            )

                        else:

                            orientation_text = "Orientation: indisponible"

                    # ------------------------------------
                    # TEXTE REGARD
                    # ------------------------------------

                    if state["looking_away_since"] is not None:

                        duree_regard = now - state["looking_away_since"]

                        regard_text = f"Distraction: {duree_regard:.1f}/1.0s"

                    else:

                        regard_text = (
                            "Regard: geometrie valide"
                            if state["gaze_valid"]
                            else "Regard: non fiable"
                        )

                    # ------------------------------------
                    # INFORMATIONS AFFICHAGE
                    # ------------------------------------

                    lignes = [
                        f"Etudiant: {state['nom_etudiant']}",
                        (
                            f"ID: {state['etudiant_id']}"
                            if state["etudiant_id"] is not None
                            else "ID: Non identifie"
                        ),
                        (
                            f"Emotion: {state['emotion']} "
                            f"({state['emotion_conf']:.1f}%)"
                        ),
                        (
                            f"Drowsiness: {state['drowsiness']} "
                            f"({state['drowsiness_conf']:.1f}%)"
                        ),
                        (
                            f"Engagement: {state['engagement']} "
                            f"({state['engagement_conf']:.1f}%)"
                        ),
                        (f"EAR: {ear:.3f}" if ear is not None else "EAR: indisponible"),
                        regard_text,
                        calibration_text,
                        orientation_text,
                        f"Attention: {attention}",
                    ]

                    if state["erreur_reprojection"] is not None:

                        lignes.append(
                            f"Erreur pose: " f"{state['erreur_reprojection']:.2f}px"
                        )

                    if state["eye_closed_since"] is not None:

                        duree_fermeture = now - state["eye_closed_since"]

                        lignes.append(f"Fermeture: {duree_fermeture:.1f}/1.5s")

                    # ------------------------------------
                    # RECTANGLE VISAGE
                    # ------------------------------------

                    cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)

                    # ------------------------------------
                    # AFFICHAGE INFORMATIONS
                    # ------------------------------------

                    y_text = max(20, y1 - 190)

                    for i, ligne in enumerate(lignes):

                        cv2.putText(
                            frame,
                            ligne,
                            (max(5, x1), y_text + i * 20),
                            cv2.FONT_HERSHEY_SIMPLEX,
                            0.45,
                            color,
                            2,
                        )

            # ============================================
            # AUCUN VISAGE
            # ============================================

            else:

                for state in face_states.values():

                    state["eye_closed_since"] = None
                    state["somnolent"] = False

                    state["looking_away_since"] = None
                    state["gaze_valid"] = False

                    state["derniere_pose_fiable"] = None
                    state["derniere_tete_decalee"] = None

                    state["pose_valide"] = False
                    state["ecart_global"] = None
                    state["orientation_decalee"] = None

                    state["attention_stable"] = "INDETERMINE"
                    state["attention_candidate"] = None
                    state["attention_candidate_since"] = None

                    state["presence_candidate_id"] = None
                    state["presence_confirmations"] = 0
                    state["presence_candidate_since"] = None

                cv2.putText(
                    frame,
                    "Aucun visage detecte",
                    (20, 40),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.8,
                    (0, 0, 255),
                    2,
                )

            # ============================================
            # ETUDIANTS RECONNUS MAIS NON DETECTES
            # ============================================
            # Un etudiant deja reconnu dans la seance dont le visage n'est plus
            # detecte (tete baissee, hors champ...) continue d'etre echantillonne
            # avec l'etat INDETERMINE. Son temps d'absence reste ainsi visible
            # (taux de couverture) au lieu de disparaitre des statistiques.

            for etudiant_absent, derniere_vue in etudiants_suivis.items():

                if now - derniere_vue < TOLERANCE_ABSENCE:
                    continue

                dernier_essai = dernier_essai_envoi.get(etudiant_absent, 0.0)

                if now - dernier_essai >= INTERVALLE_ANNOTATION:

                    envoyer_annotation_async(
                        token,
                        etudiant_absent,
                        emploi_id,
                        salle_id,
                        "INDETERMINE",
                        None,
                        None,
                    )

                    dernier_essai_envoi[etudiant_absent] = now

                    dernier_etat_envoye[etudiant_absent] = "INDETERMINE"

            # ============================================
            # MISE A JOUR DU CONTEXTE CAMERA
            # ============================================

            runtime["detections_identite"] = detections_identite

            runtime["derniere_reconnaissance"] = derniere_reconnaissance

            runtime["dernieres_detections_posture"] = dernieres_detections_posture

            runtime["derniere_prediction_posture"] = derniere_prediction_posture

            # ============================================
            # AFFICHAGE FINAL
            # ============================================

            cv2.imshow(f"SmartClass - Salle {seance.get('salleId')}", frame)

        # ================================================
        # ATTENTE ET QUITTER
        # ================================================

        if not gestionnaires_cameras:
            time.sleep(0.2)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break


# ============================================================
# FERMETURE PROPRE
# ============================================================

finally:

    for entree in gestionnaires_cameras:

        try:
            entree["gestionnaire"].arreter()

        except Exception as e:
            print("Erreur fermeture camera :", e)

    try:
        landmarker.close()
    except Exception:
        pass

    try:
        pose_landmarker.close()
    except Exception:
        pass

    cv2.destroyAllWindows()

    print("SmartClass arrete.")
