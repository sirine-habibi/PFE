
import cv2

def ouvrir_camera(index=0):
    camera = cv2.VideoCapture(index, cv2.CAP_DSHOW)

    if not camera.isOpened():
        print(f"Impossible d'ouvrir la caméra {index}")
        return

    print(f"Caméra {index} ouverte.")
    print("Appuie sur Q pour quitter.")

    while True:
        ret, frame = camera.read()

        if not ret:
            print("Erreur de lecture vidéo.")
            break

        cv2.imshow(f"SmartClass - Camera {index}", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    camera.release()
    cv2.destroyAllWindows()
    print("Caméra fermée.")

if __name__ == "__main__":
    ouvrir_camera(0)
