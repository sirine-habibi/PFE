
import requests
import cv2

API_URL = "http://localhost:3000/cameras"

# Index identifies sur ton PC
INDEX_PC = 0
INDEX_EXTERNE = 1


# 1. Recuperer les cameras USB depuis NestJS
def recuperer_cameras_usb():
    try:
        response = requests.get(API_URL, timeout=10)
        response.raise_for_status()

        cameras = response.json()

        cameras_usb = [
            c for c in cameras
            if c.get("type", "").upper() == "USB"
        ]

        print("=== CAMERAS USB NESTJS ===")

        for c in cameras_usb:
            print(f"ID : {c['id']} | Nom : {c['nom']}")

        print(f"Total : {len(cameras_usb)}")

        return cameras_usb

    except requests.RequestException as erreur:
        print("Erreur API :", erreur)
        return []


# 2. Tester une webcam
def tester_camera(index):
    camera = cv2.VideoCapture(index, cv2.CAP_DSHOW)

    if not camera.isOpened():
        camera.release()
        return None

    ret, frame = camera.read()

    if not ret:
        camera.release()
        return None

    return camera


# 3. Selection automatique
def selectionner_camera():

    print("\n=== DETECTION DES WEBCAMS ===")

    # Priorite a la webcam externe
    camera = tester_camera(INDEX_EXTERNE)

    if camera is not None:
        print("Webcam externe detectee : index 1")
        return camera, INDEX_EXTERNE

    # Sinon utiliser la webcam du PC
    camera = tester_camera(INDEX_PC)

    if camera is not None:
        print("Webcam externe absente.")
        print("Utilisation de la webcam du PC : index 0")
        return camera, INDEX_PC

    print("Aucune webcam disponible.")
    return None, None


# 4. Afficher le flux video
def afficher_camera(camera, index):

    print("\n=== SMARTCLASS CAMERA ===")
    print(f"Camera active : index {index}")
    print("Appuie sur Q pour quitter.")

    while True:

        ret, frame = camera.read()

        if not ret:
            print("Erreur de lecture video.")
            break

        cv2.imshow(
            f"SmartClass - Camera {index}",
            frame
        )

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    camera.release()
    cv2.destroyAllWindows()

    print("Camera fermee.")


# 5. Programme principal
if __name__ == "__main__":

    cameras_usb = recuperer_cameras_usb()

    camera, index = selectionner_camera()

    if camera is not None:
        afficher_camera(camera, index)
    else:
        print("Impossible de demarrer SmartClass Camera.")
