import cv2
import time


class GestionnaireCamera:

    def __init__(self, camera_config=None):

        self.camera_config = camera_config or {}

        self.camera = None
        self.source = None
        self.type_camera = str(self.camera_config.get("type", "USB")).upper()

        self.dernier_essai = 0
        self.delai_recherche = 3

        self.index_externe = 1
        self.index_pc = 0

        self.nom_camera = self.camera_config.get("nom", "Camera SmartClass")

    def ouvrir_source(self, source):

        if isinstance(source, int):
            camera = cv2.VideoCapture(source, cv2.CAP_DSHOW)
        else:
            camera = cv2.VideoCapture(source, cv2.CAP_FFMPEG)

        if not camera.isOpened():
            camera.release()
            return None

        camera.set(cv2.CAP_PROP_BUFFERSIZE, 1)

        ret, frame = camera.read()

        if not ret:
            camera.release()
            return None

        return camera

    def rechercher_camera(self):

        print(f"Recherche : {self.nom_camera}")
        print("Type :", self.type_camera)

        # Caméra USB
        if self.type_camera == "USB":

            for index in [self.index_externe, self.index_pc]:

                camera = self.ouvrir_source(index)

                if camera is not None:

                    self.camera = camera
                    self.source = index

                    print(f"Webcam USB connectée : index {index}")
                    return True

        # Caméra IP ou RTSP
        elif self.type_camera in ["IP", "RTSP"]:

            url = self.camera_config.get("urlStream")

            if not url:
                print("URL de la caméra introuvable.")
                return False

            camera = self.ouvrir_source(url)

            if camera is not None:

                self.camera = camera
                self.source = url

                print(f"Caméra réseau connectée : {self.nom_camera}")
                return True

        else:
            print("Type de caméra non reconnu :", self.type_camera)

        print(f"Caméra indisponible : {self.nom_camera}")
        return False

    def demarrer(self):

        print("=== SMARTCLASS : DEMARRAGE CAMERA ===")

        return self.rechercher_camera()

    def liberer_camera(self):

        if self.camera is not None:
            self.camera.release()

        self.camera = None
        self.source = None

    def lire_image(self):

        if self.camera is None:

            maintenant = time.monotonic()

            if maintenant - self.dernier_essai >= self.delai_recherche:

                self.dernier_essai = maintenant
                self.rechercher_camera()

            return None

        ret, frame = self.camera.read()

        if ret:
            return frame

        print(f"Perte de connexion : {self.nom_camera}")

        self.liberer_camera()
        self.dernier_essai = time.monotonic()

        return None

    def arreter(self):

        self.liberer_camera()

        print(f"Caméra arrêtée : {self.nom_camera}")


# Test indépendant du gestionnaire
if __name__ == "__main__":

    gestionnaire = GestionnaireCamera()

    gestionnaire.demarrer()

    print("Appuie sur Q pour quitter.")

    try:
        while True:

            image = gestionnaire.lire_image()

            if image is not None:
                cv2.imshow("SmartClass - Camera", image)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    finally:
        gestionnaire.arreter()
        cv2.destroyAllWindows()
