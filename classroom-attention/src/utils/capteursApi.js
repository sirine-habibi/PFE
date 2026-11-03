const API_URL = "http://localhost:3000";

export const getToken = () => localStorage.getItem("token");

export const associerDevice = async (salleId, deviceId) => {
    const res = await fetch(`${API_URL}/capteurs/associer`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ salleId, deviceId }),
    });

    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Erreur lors de l'association");
    }
    return res.json();
};

export const dissocierDevice = async (salleId) => {
    const res = await fetch(`${API_URL}/capteurs/salle/${salleId}/device`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` },
    });

    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Erreur lors de la dissociation");
    }
    return res.json();
};

export const sendDeviceCommand = async (deviceId, command) => {
    const res = await fetch(`${API_URL}/capteurs/${deviceId}/command`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ command }),
    });

    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Erreur lors de l'envoi de la commande");
    }
    return res.json();
};

export const getHistoriqueSalle = async (salleId, capteur, limit = 100) => {
    let url = `${API_URL}/capteurs/salle/${salleId}/history?limit=${limit}`;
    if (capteur) url += `&capteur=${capteur}`;

    const res = await fetch(url, {
        headers: { Authorization: `Bearer ${getToken()}` },
    });
    return res.json();
};
export const getUnassignedDevices = async () => {
    const res = await fetch(`${API_URL}/capteurs/unassigned`, {
        headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) throw new Error("Erreur lors du chargement des devices");
    return res.json(); // [{ deviceId, lastSeen }, ...]
};