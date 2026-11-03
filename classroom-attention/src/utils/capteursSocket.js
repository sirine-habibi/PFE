import io from "socket.io-client";

let socket = null;

/**
 * Connexion unique au namespace /capteurs (token JWT dans le handshake).
 * Le backend place automatiquement le super admin dans la room "superadmin".
 */
export function getCapteursSocket() {
    if (socket) return socket;

    socket = io("http://localhost:3000/capteurs", {
        auth: { token: localStorage.getItem("token") },
        transports: ["websocket"],
        reconnection: true,
        reconnectionDelay: 2000,
    });

    socket.on("connect", () => console.log("[capteurs socket] connecté"));
    socket.on("connect_error", (e) => console.warn("[capteurs socket]", e.message));

    return socket;
}

/** À appeler au logout pour fermer proprement la connexion */
export function closeCapteursSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}