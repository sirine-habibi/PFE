from pathlib import Path
import json
import requests

API_URL = "http://localhost:3000"
CONFIG_FILE = Path(__file__).with_name("ai_device_config.json")


class AIDeviceAuth:

    def __init__(self):
        self.access_token = None
        self.session = requests.Session()

    def authentifier(self):
        if not CONFIG_FILE.exists():
            raise FileNotFoundError(f"Fichier introuvable : {CONFIG_FILE}")

        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            config = json.load(f)

        ai_device_id = config.get("aiDeviceId")
        ai_device_secret = config.get("aiDeviceSecret")

        if not ai_device_id or not ai_device_secret:
            raise ValueError("Identifiants IA manquants.")

        response = self.session.post(
            f"{API_URL}/ai-device-auth/login",
            json={"aiDeviceId": ai_device_id, "aiDeviceSecret": ai_device_secret},
            timeout=10,
        )

        response.raise_for_status()

        data = response.json()
        self.access_token = data["accessToken"]

        print("Authentification IA réussie.")
        print("JWT récupéré automatiquement.")

        return self.access_token

    def recuperer_seances_actives(self):
        if not self.access_token:
            self.authentifier()

        response = self.session.get(
            f"{API_URL}/ai-device-auth/active-sessions",
            headers={"Authorization": f"Bearer {self.access_token}"},
            timeout=20,
        )

        response.raise_for_status()

        data = response.json()

        print("Nombre de séances actives :", data["nombreSessionsActives"])

        for seance in data["sessions"]:
            print(
                f"Salle {seance['salleId']} | "
                f"Matière : {seance['matiere']} | "
                f"Étudiants : {seance['nombreEtudiants']}"
            )

        return data["sessions"]


if __name__ == "__main__":
    auth = AIDeviceAuth()
    auth.authentifier()
    auth.recuperer_seances_actives()
