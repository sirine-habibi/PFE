import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import { Archive, RefreshCw, Building2, RotateCcw, Trash2 } from "lucide-react";
import "./GestionDevicesArchives.css";

const API = "http://localhost:3000";
const SWAL = { background: "#14161b", color: "#eef0f3", confirmButtonColor: "#b5723c" };

const fmtDate = (d) => (d ? new Date(d).toLocaleString("fr-FR") : "—");

export default function GestionDevicesArchives() {
    const token = localStorage.getItem("token");
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null); // ★ un seul état busy pour les deux actions

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const r = await axios.get(`${API}/superadmin/devices/archives`, auth);
            setDevices(r.data);
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Chargement impossible." });
        } finally {
            setLoading(false);
        }
    }, [auth]);

    useEffect(() => { load(); }, [load]);

    const reactiver = async (d) => {
        const confirm = await Swal.fire({
            ...SWAL, icon: "question", title: "Réactiver ce device ?",
            text: "Il redeviendra non attribué et devra être réaffecté à un institut.",
            showCancelButton: true, confirmButtonText: "Réactiver", cancelButtonText: "Annuler",
        });
        if (!confirm.isConfirmed) return;

        setBusy(d.deviceId);
        try {
            await axios.patch(`${API}/superadmin/devices/${d.deviceId}/desarchiver`, {}, auth);
            setDevices((p) => p.filter((x) => x.deviceId !== d.deviceId));
            Swal.fire({ ...SWAL, icon: "success", title: "Device réactivé", timer: 1300, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Réactivation impossible." });
        } finally {
            setBusy(null);
        }
    };

    const supprimerDefinitivement = async (d) => {
        const { isConfirmed } = await Swal.fire({
            ...SWAL,
            icon: "error",
            title: `Supprimer "${d.deviceId}" définitivement ?`,
            html: `Cette action <b>ne peut pas être annulée</b>.<br/>Toutes les données associées seront perdues.`,
            input: "text",
            inputPlaceholder: `Tapez "${d.deviceId}" pour confirmer`,
            showCancelButton: true,
            confirmButtonText: "Supprimer définitivement",
            confirmButtonColor: "#dc2626",
            cancelButtonText: "Annuler",
            preConfirm: (value) => {
                if (value !== d.deviceId) {
                    Swal.showValidationMessage("Le texte ne correspond pas au deviceId.");
                }
            },
        });
        if (!isConfirmed) return;

        setBusy(d.deviceId);
        try {
            await axios.delete(`${API}/superadmin/devices/${d.deviceId}`, auth);
            setDevices((p) => p.filter((x) => x.deviceId !== d.deviceId)); // ★ corrigé : setDevices au lieu de setArchives
            Swal.fire({ ...SWAL, icon: "success", title: "Device supprimé", timer: 1300, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Suppression impossible." });
        } finally {
            setBusy(null);
        }
    };

    return (
        <div className="archives-page">
            <div className="page-head">
                <div>
                    <h1>Devices archivés</h1>
                    <p>Historique des devices retirés du service pour panne définitive.</p>
                </div>
                <button className="btn-ghost" onClick={load} disabled={loading}>
                    <RefreshCw size={15} className={loading ? "spin" : ""} /> Actualiser
                </button>
            </div>

            <section className="card">
                <table className="devices-table">
                    <thead>
                        <tr><th>Device</th><th>Dernier institut</th><th>Dernière salle</th><th>Raison</th><th>Archivé le</th><th></th></tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="empty">Chargement…</td></tr>
                        ) : devices.length === 0 ? (
                            <tr><td colSpan="6" className="empty"><Archive size={28} /><p>Aucun device archivé</p></td></tr>
                        ) : devices.map((d) => (
                            <tr key={d.deviceId}>
                                <td className="mono">{d.deviceId}</td>
                                <td>
                                    {d.institut
                                        ? <span className="inst-tag"><Building2 size={12} /> {d.institut.nom}</span>
                                        : <span className="dim">—</span>}
                                </td>
                                <td>{d.salle?.nom ?? <span className="dim">—</span>}</td>
                                <td className="dim">{d.archiveRaison || "—"}</td>
                                <td className="mono dim">{fmtDate(d.archivedAt)}</td>
                                <td>
                                    <div className="devices-actions-cell">
                                        <button
                                            className="btn-mini bronze"
                                            disabled={busy === d.deviceId}
                                            onClick={() => reactiver(d)}
                                        >
                                            <RotateCcw size={13} /> {busy === d.deviceId ? "…" : "Réactiver"}
                                        </button>

                                        <button
                                            className="devices-btn-mini devices-ghost-danger"
                                            disabled={busy === d.deviceId}
                                            onClick={() => supprimerDefinitivement(d)}
                                            title="Supprimer définitivement"
                                        >
                                            <Trash2 size={13} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </section>
        </div>
    );
}