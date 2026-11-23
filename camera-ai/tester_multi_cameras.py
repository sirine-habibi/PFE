
import cv2

def detecter_cameras(max_index=5):
    cameras = []

    print("=== DETECTION DES CAMERAS USB ===")

    for index in range(max_index):
        camera = cv2.VideoCapture(index, cv2.CAP_DSHOW)

        if camera.isOpened():
            ret, frame = camera.read()
            

            if ret:
                cameras.append(camera)
                print(f"Camera detectee : index {index}")
            else:
                camera.release()
        else:
            camera.release()

    return cameras


def afficher_cameras(cameras):
    print("\n=== AFFICHAGE MULTI-CAMERAS ===")
    print("Appuie sur Q pour quitter.")

    while True:
        for camera in cameras:
            ret, frame = camera.read()

            if ret:
                index = cameras.index(camera)
                cv2.imshow(f"SmartClass - USB {index}", frame)

        if cv2.waitKey(1) & 0xFF == ord('q'):
            break

    for camera in cameras:
        camera.release()

    cv2.destroyAllWindows()


if __name__ == "__main__":
    cameras = detecter_cameras()

    print(f"\nTotal detecte : {len(cameras)}")

    if cameras:
        afficher_cameras(cameras)
    else:
        print("Aucune camera detectee.")
