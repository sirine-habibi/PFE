import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:3000/capteurs";

export function useCapteursSocket() {
    const socketRef = useRef(null);
    const [connected, setConnected] = useState(false);

    const [lastUpdate, setLastUpdate] = useState(null);
    const [lastStatus, setLastStatus] = useState(null);

    useEffect(() => {
        const socket = io(SOCKET_URL, {
            transports: ["websocket"],
            reconnectionDelay: 2000,
            auth: { token: localStorage.getItem("token") },
        });

        socketRef.current = socket;

        socket.on("connect", () => setConnected(true));
        socket.on("disconnect", () => setConnected(false));

        socket.on("connect_error", (err) => {
            console.error("Erreur connexion socket capteurs :", err.message);
        });

        socket.on("capteur:update", (payload) => {
            setLastUpdate(payload);
        });

        socket.on("device:status", (payload) => {
            setLastStatus(payload);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    return { connected, lastUpdate, lastStatus };
}