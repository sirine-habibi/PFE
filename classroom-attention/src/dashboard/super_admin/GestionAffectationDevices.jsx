import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import { Cpu, Building2, Wifi, WifiOff } from "lucide-react";
import { getCapteursSocket } from "../../utils/capteursSocket";
import "./GestionAffectationDevices.css";

const API = "http://localhost:3000";
const SWAL = { background: "#14161b", color: "#eef0f3", confirmButtonColor: "#b5723c" };

const timeAgo = (d) => {
    if (!d) return "jamais";
    const s = Math.floor((Date.now() - new Date(d)) / 1000);
    if (s < 60) return `il y a ${s}s`;
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    return new Date(d).toLocaleDateString("fr-FR");
};

export default function GestionAffectationDevices() {
    const token = localStorage.getItem("token");
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [devices, setDevices] = useState([]);
    const [instituts, setInstituts] = useState([]);
    const [choix, setChoix] = useState({});
    const [attribuant, setAttribuant] = useState(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [d, i] = await Promise.all([
                axios.get(`${API}/superadmin/devices/non-attribues`, auth),
                axios.get(`${API}/instituts`, auth), // ⚠️ adapte si ta route liste-instituts diffère
            ]);
            setDevices(d.data);
            setInstituts(i.data);
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Chargement impossible." });
        } finally {
            setLoading(false);
        }
    }, [auth]);

    useEffect(() => { load(); }, [load]);

    // ─── Temps réel : apparition / disparition des devices non affectés ───
    useEffect(() => {
        const s = getCapteursSocket();

        const onDetected = (d) => {
            if (!d.institutId) {
                setDevices((p) => (p.some((x) => x.deviceId === d.deviceId) ? p : [d, ...p]));
            }
        };
        const onChanged = (d) => {
            setDevices((p) => {
                if (d.institutId) return p.filter((x) => x.deviceId !== d.deviceId); // vient d'être affecté ailleurs
                return p.some((x) => x.deviceId === d.deviceId)
                    ? p.map((x) => (x.deviceId === d.deviceId ? d : x))
                    : [d, ...p];
            });
        };

        s.on("device:detected", onDetected);
        s.on("device:changed", onChanged);
        return () => {
            s.off("device:detected", onDetected);
            s.off("device:changed", onChanged);
        };
    }, []);

    const attribuer = async (deviceId) => {
        const institutId = choix[deviceId];
        if (!institutId) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Institut manquant", text: "Sélectionne un institut avant d'affecter ce device." });
        }
        setAttribuant(deviceId);
        try {
            await axios.patch(`${API}/superadmin/devices/${deviceId}/attribuer`, { institutId: Number(institutId) }, auth);
            setDevices((p) => p.filter((x) => x.deviceId !== deviceId));
            Swal.fire({ ...SWAL, icon: "success", title: "Device affecté", timer: 1300, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Affectation impossible." });
        } finally {
            setAttribuant(null);
        }
    };

    return (
        <div className="affectation-page">
            <div className="page-head">
                <div>
                    <h1>Affectation des devices</h1>
                    <p>Devices détectés sur le réseau, en attente d'attribution à un institut.</p>
                </div>
            </div>

            <section className="card">
                <table className="devices-table">
                    <thead>
                        <tr><th>Device</th><th>Connexion</th><th>Détecté</th><th>Institut</th><th></th></tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="5" className="empty">Chargement…</td></tr>
                        ) : devices.length === 0 ? (
                            <tr><td colSpan="5" className="empty"><Cpu size={28} /><p>Aucun device en attente d'affectation</p></td></tr>
                        ) : devices.map((d) => (
                            <tr key={d.deviceId}>
                                <td>
                                    <div className="dev-cell">
                                        <div className="dev-icon"><Cpu size={16} /></div>
                                        <div className="dev-id mono">{d.deviceId}</div>
                                    </div>
                                </td>
                                <td>
                                    <span className={`status-chip ${d.status === "online" ? "on" : "off"}`}>
                                        {d.status === "online" ? <Wifi size={12} /> : <WifiOff size={12} />}
                                        {d.status === "online" ? "En ligne" : "Hors ligne"}
                                    </span>
                                </td>
                                <td className="mono dim">{timeAgo(d.lastSeen)}</td>
                                <td>
                                    <select
                                        className="filter-select"
                                        value={choix[d.deviceId] || ""}
                                        onChange={(e) => setChoix((p) => ({ ...p, [d.deviceId]: e.target.value }))}
                                    >
                                        <option value="">Choisir un institut…</option>
                                        {instituts.map((i) => (
                                            <option key={i.id} value={i.id}>
                                                {i.nom}{i.ville ? ` — ${i.ville}` : ""}
                                            </option>
                                        ))}
                                    </select>
                                </td>
                                <td>
                                    <button
                                        className="btn-mini bronze"
                                        disabled={!choix[d.deviceId] || attribuant === d.deviceId}
                                        onClick={() => attribuer(d.deviceId)}
                                    >
                                        <Building2 size={13} /> {attribuant === d.deviceId ? "…" : "Affecter"}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </section>
        </div>
    );
}