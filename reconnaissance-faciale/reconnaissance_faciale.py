from pathlib import Path
import getpass
import requests
import cv2
import numpy as np

from insightface.app import FaceAnalysis

# =====================================================
# CONFIGURATION
# =====================================================

API_URL = "http://localhost:3000"
SEANCE_URL = f"{API_URL}/enseignant/seance-active"

SEUIL_RECONNAISSANCE = 0.45

DOSSIER_PHOTOS = Path(__file__).parent / "photos_etudiants"
DOSSIER_PHOTOS.mkdir(exist_ok=True)


# =====================================================
# INITIALISATION INSIGHTFACE
# =====================================================

print("Initialisation d'InsightFace...")

app = FaceAnalysis(name="buffalo_l", providers=["CPUExecutionProvider"])

app.prepare(ctx_id=-1, det_size=(640, 640))

print("Modele InsightFace charge.")


# =====================================================
# RECUPERATION DE LA SEANCE ACTIVE
# =====================================================


def recuperer_seance(token):

    headers = {"Authorization": f"Bearer {token}"}

    print("\nConnexion à NestJS...")

    try:
        response = requests.get(SEANCE_URL, headers=headers, timeout=20)

        print("Statut HTTP :", response.status_code)
        print("Réponse NestJS :", response.text)

        if response.status_code != 200:
            return None

        data = response.json()

        if not data.get("seanceActive"):
            print("Aucune séance active.")
            return None

        print("Séance :", data["seance"]["matiere"])
        print("Classe :", data["seance"]["classe"])
        print("Salle :", data["seance"]["salle"])

        return data["etudiants"]

    except requests.exceptions.RequestException as e:
        print("Erreur de connexion :", str(e))
        return None


# =====================================================
# TELECHARGEMENT DES PHOTOS
# =====================================================


def telecharger_photo(etudiant, token):

    chemin_photo = etudiant.get("photo")

    if not chemin_photo:
        return None

    url = API_URL + chemin_photo

    headers = {"Authorization": f"Bearer {token}"}

    try:
        response = requests.get(url, headers=headers, timeout=20)

        response.raise_for_status()

        image = cv2.imdecode(
            np.frombuffer(response.content, np.uint8), cv2.IMREAD_COLOR
        )

        return image

    except Exception as e:
        print(f"Erreur photo etudiant {etudiant['id']} : {e}")
        return None


# =====================================================
# CREATION DES REFERENCES FACIALES
# =====================================================


def preparer_etudiants(etudiants, token):

    references = []

    for etudiant in etudiants:

        image = telecharger_photo(etudiant, token)

        if image is None:
            print("Photo indisponible :", etudiant["id"])
            continue

        visages = app.get(image)

        if len(visages) == 0:
            print("Aucun visage sur la photo :", etudiant["id"])
            continue

        # On utilise le visage le plus grand
        visage = max(
            visages, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1])
        )

        embedding = visage.normed_embedding

        references.append(
            {
                "id": etudiant["id"],
                "nom": etudiant.get("nom", ""),
                "prenom": etudiant.get("prenom") or "",
                "embedding": embedding,
            }
        )

        print(
            "Reference faciale preparee :",
            etudiant.get("prenom", ""),
            etudiant.get("nom", ""),
        )

    return references


# =====================================================
# RECONNAISSANCE FACIALE
# =====================================================


def reconnaitre_visage(embedding, references):

    meilleur_score = -1
    meilleur_etudiant = None

    for reference in references:

        score = float(np.dot(embedding, reference["embedding"]))

        if score > meilleur_score:
            meilleur_score = score
            meilleur_etudiant = reference

    if meilleur_etudiant is not None and meilleur_score >= SEUIL_RECONNAISSANCE:

        nom = (meilleur_etudiant["prenom"] + " " + meilleur_etudiant["nom"]).strip()

        return nom, meilleur_score

    return "INCONNU", meilleur_score


# =====================================================
# CAMERA
# =====================================================


def lancer_camera(references):

    camera = None

    # Webcam externe prioritaire, puis webcam PC
    for index in [1, 0]:

        test = cv2.VideoCapture(index, cv2.CAP_DSHOW)

        if test.isOpened():
            camera = test
            print("Camera utilisee :", index)
            break

        test.release()

    if camera is None:
        print("Aucune webcam disponible.")
        return

    print("\nReconnaissance faciale active.")
    print("Appuie sur Q pour quitter.")

    while True:

        ret, frame = camera.read()

        if not ret:
            print("Erreur lecture webcam.")
            break

        visages = app.get(frame)

        for visage in visages:

            x1, y1, x2, y2 = map(int, visage.bbox)

            nom, score = reconnaitre_visage(visage.normed_embedding, references)

            couleur = (0, 255, 0) if nom != "INCONNU" else (0, 0, 255)

            cv2.rectangle(frame, (x1, y1), (x2, y2), couleur, 2)

            cv2.putText(
                frame,
                f"{nom} ({score:.2f})",
                (x1, max(25, y1 - 10)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                couleur,
                2,
            )

        cv2.imshow("SmartClass - Reconnaissance faciale", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    camera.release()
    cv2.destroyAllWindows()


# =====================================================
# PROGRAMME PRINCIPAL
# =====================================================

if __name__ == "__main__":

    print("SMARTCLASS - RECONNAISSANCE FACIALE")

    token = (
        getpass.getpass("Colle le token JWT de l'enseignant : ")
        .strip()
        .strip('"')
        .strip("'")
    )

    print("Token récupéré :", bool(token))
    print("Longueur du token :", len(token))

    if not token:
        print("Token manquant.")
        raise SystemExit(1)

    etudiants = recuperer_seance(token)

    if not etudiants:
        raise SystemExit(0)

    references = preparer_etudiants(etudiants, token)

    if not references:
        print("Aucune reference faciale exploitable.")
        raise SystemExit(1)

    lancer_camera(references)
