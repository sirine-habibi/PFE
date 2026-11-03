import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
    UploadCloud, RefreshCw, CheckCircle2, Trash2, Cpu, Building2,
    Globe2, Rocket, Clock, XCircle, Wifi, WifiOff, Package
} from "lucide-react";
import { getCapteursSocket } from "../../utils/capteursSocket";
import "./GestionFirmwareOTA.css";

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

const formatSize = (bytes) => {
    if (!bytes) return "—";
    const kb = bytes / 1024;
    return kb < 1024 ? `${kb.toFixed(0)} Ko` : `${(kb / 1024).toFixed(2)} Mo`;
};

const OTA_BADGES = {
    idle: { label: "—", cls: "ota-badge-idle", icon: null },
    pending: { label: "En attente", cls: "ota-badge-pending", icon: Clock },
    updating: { label: "Mise à jour…", cls: "ota-badge-pending", icon: Clock },
    success: { label: "Réussie", cls: "ota-badge-success", icon: CheckCircle2 },
    failed: { label: "Échec", cls: "ota-badge-failed", icon: XCircle },
};

const OtaBadge = ({ status }) => {
    const b = OTA_BADGES[status] || OTA_BADGES.idle;
    const Icon = b.icon;
    return (
        <span className={`ota-status-badge ${b.cls}`}>
            {Icon && <Icon size={12} />} {b.label}
        </span>
    );
};

export default function GestionFirmwareOTA({ searchTerm = "" }) {
    const token = localStorage.getItem("token");
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    const [firmwares, setFirmwares] = useState([]);
    const [devices, setDevices] = useState([]);
    const [parInstitut, setParInstitut] = useState([]);
    const [loading, setLoading] = useState(true);

    // upload form
    const [version, setVersion] = useState("");
    const [notes, setNotes] = useState("");
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    // déclenchement OTA
    const [scope, setScope] = useState("device"); // device | institut | all
    const [targetDevice, setTargetDevice] = useState("");
    const [targetInstitut, setTargetInstitut] = useState("");
    const [launching, setLaunching] = useState(false);

    const [busyFirmwareId, setBusyFirmwareId] = useState(null);
    const [busyDeviceId, setBusyDeviceId] = useState(null);

    // ─── Chargement principal ───
    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [f, d, pi] = await Promise.all([
                axios.get(`${API}/superadmin/ota/firmwares`, auth),
                axios.get(`${API}/superadmin/devices`, auth),
                axios.get(`${API}/superadmin/devices/par-institut`, auth),
            ]);
            setFirmwares(f.data);
            setDevices(d.data);
            setParInstitut(pi.data);
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Chargement impossible." });
        } finally {
            setLoading(false);
        }
    }, [auth]);

    useEffect(() => { load(); }, [load]);

    // ─── Temps réel : statut OTA + changements devices ───
    useEffect(() => {
        const s = getCapteursSocket();

        const onOta = (payload) => {
            setDevices((p) => p.map((x) => (x.deviceId === payload.deviceId
                ? { ...x, otaStatus: payload.otaStatus, firmwareVersion: payload.version ?? x.firmwareVersion, otaError: payload.error ?? null }
                : x)));
        };
        const onChanged = (d) => {
            setDevices((p) => p.map((x) => (x.deviceId === d.deviceId ? { ...x, ...d } : x)));
        };

        s.on("device:ota", onOta);
        s.on("device:changed", onChanged);
        return () => {
            s.off("device:ota", onOta);
            s.off("device:changed", onChanged);
        };
    }, []);

    // ─── Upload firmware ───
    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Fichier manquant", text: "Sélectionnez un fichier .bin." });
        }
        if (!version.trim()) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Version manquante", text: "Indiquez un numéro de version." });
        }
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("version", version.trim());
            if (notes.trim()) formData.append("notes", notes.trim());
            formData.append("firmware", file);

            const res = await axios.post(`${API}/superadmin/ota/firmwares/upload`, formData, {
                headers: { Authorization: `Bearer ${token}` }, // pas de Content-Type manuel → boundary auto
            });
            setFirmwares((p) => [res.data, ...p.map((f) => ({ ...f, active: false }))]);
            setVersion(""); setNotes(""); setFile(null);
            e.target.reset();
            Swal.fire({ ...SWAL, icon: "success", title: "Firmware uploadé", text: `Version ${res.data.version} activée.`, timer: 1600, showConfirmButton: false });
        } catch (err) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: err.response?.data?.message || "Upload impossible." });
        } finally {
            setUploading(false);
        }
    };

    const activerFirmware = async (fw) => {
        setBusyFirmwareId(fw.id);
        try {
            await axios.patch(`${API}/superadmin/ota/firmwares/${fw.id}/activer`, {}, auth);
            setFirmwares((p) => p.map((f) => ({ ...f, active: f.id === fw.id })));
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Activation impossible." });
        } finally {
            setBusyFirmwareId(null);
        }
    };

    const supprimerFirmware = async (fw) => {
        const { isConfirmed } = await Swal.fire({
            ...SWAL, icon: "warning", title: `Supprimer la version ${fw.version} ?`,
            text: "Cette action est irréversible.",
            showCancelButton: true, confirmButtonText: "Supprimer", cancelButtonText: "Annuler",
        });
        if (!isConfirmed) return;
        setBusyFirmwareId(fw.id);
        try {
            await axios.delete(`${API}/superadmin/ota/firmwares/${fw.id}`, auth);
            setFirmwares((p) => p.filter((f) => f.id !== fw.id));
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Suppression impossible." });
        } finally {
            setBusyFirmwareId(null);
        }
    };

    // ─── Déclenchement OTA ───
    const activeFirmware = firmwares.find((f) => f.active);

    const runOta = async (endpoint, confirmTitle, confirmText, setBusy) => {
        if (!activeFirmware) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Aucun firmware actif", text: "Uploadez et activez un firmware d'abord." });
        }
        const { isConfirmed } = await Swal.fire({
            ...SWAL, icon: "question", title: confirmTitle, text: confirmText,
            showCancelButton: true, confirmButtonText: "Lancer", cancelButtonText: "Annuler",
        });
        if (!isConfirmed) return;

        setBusy(true);
        try {
            const res = await axios.post(`${API}${endpoint}`, {}, auth);
            const data = res.data;
            if (data.results) {
                const ok = data.results.filter((r) => r.success).length;
                const skipped = data.results.filter((r) => r.skipped).length;
                Swal.fire({
                    ...SWAL, icon: "success", title: "Mise à jour lancée",
                    html: `Version <b>${data.version}</b> envoyée à ${ok} device(s).<br/>${skipped} ignoré(s) (hors ligne/inactif).`,
                });
            } else {
                Swal.fire({ ...SWAL, icon: data.success ? "success" : "error", title: data.success ? "Commande envoyée" : "Échec", text: data.error || `Device ${data.deviceId}` });
            }
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Déclenchement impossible." });
        } finally {
            setBusy(false);
        }
    };

    const lancerGlobal = () => runOta(
        "/superadmin/ota/all",
        "Mettre à jour TOUS les devices ?",
        `Version ${activeFirmware?.version} envoyée à tous les instituts. Action irréversible.`,
        setLaunching,
    );

    const lancerInstitut = () => {
        if (!targetInstitut) return Swal.fire({ ...SWAL, icon: "warning", title: "Institut requis" });
        const inst = parInstitut.find((i) => String(i.institutId) === targetInstitut);
        return runOta(
            `/superadmin/ota/institut/${targetInstitut}`,
            `Mettre à jour l'institut "${inst?.nom}" ?`,
            `Version ${activeFirmware?.version} envoyée à ${inst?.total ?? "?"} device(s).`,
            setLaunching,
        );
    };

    const lancerDevice = (deviceId) => {
        const d = deviceId || targetDevice;
        if (!d) return Swal.fire({ ...SWAL, icon: "warning", title: "Device requis" });
        return runOta(
            `/superadmin/ota/device/${d}`,
            `Mettre à jour "${d}" ?`,
            `Version ${activeFirmware?.version} sera envoyée à ce device.`,
            deviceId ? (v) => setBusyDeviceId(v ? d : null) : setLaunching,
        );
    };

    // ─── Filtrage devices (recherche) ───
    const filteredDevices = devices.filter((d) => {
        const q = searchTerm.toLowerCase();
        return !q || `${d.deviceId} ${d.institut?.nom ?? ""}`.toLowerCase().includes(q);
    });

    return (
        <div className="ota-page">
            <div className="ota-page-head">
                <div>
                    <h1>Mises à jour OTA</h1>
                    <p>Gestion des firmwares et déploiement à distance sur le parc de devices ESP32.</p>
                </div>
                <button className="ota-btn-ghost" onClick={load} disabled={loading}>
                    <RefreshCw size={15} className={loading ? "ota-spin" : ""} /> Actualiser
                </button>
            </div>

            <div className="ota-two-cols">
                {/* ── UPLOAD FIRMWARE ── */}
                <section className="ota-card">
                    <div className="ota-card-head"><UploadCloud size={16} /><h3>Uploader un firmware</h3></div>
                    <form className="ota-upload-form" onSubmit={handleUpload}>
                        <label>
                            Version
                            <input type="text" placeholder="ex: 1.2.0" value={version} onChange={(e) => setVersion(e.target.value)} />
                        </label>
                        <label>
                            Notes (optionnel)
                            <input type="text" placeholder="ex: correctif capteur audio" value={notes} onChange={(e) => setNotes(e.target.value)} />
                        </label>
                        <label>
                            Fichier .bin
                            <input type="file" accept=".bin" onChange={(e) => setFile(e.target.files[0])} />
                        </label>
                        <button type="submit" className="ota-btn-mini ota-bronze" disabled={uploading}>
                            <UploadCloud size={14} /> {uploading ? "Envoi…" : "Uploader et activer"}
                        </button>
                    </form>
                </section>

                {/* ── DÉCLENCHEMENT OTA ── */}
                <section className="ota-card">
                    <div className="ota-card-head"><Rocket size={16} /><h3>Déployer une mise à jour</h3></div>
                    <p className="ota-card-sub">
                        Firmware actif : {activeFirmware
                            ? <strong className="ota-active-version">{activeFirmware.version}</strong>
                            : <span className="ota-dim">aucun</span>}
                    </p>

                    <div className="ota-scope-tabs">
                        <button className={`ota-tab ${scope === "device" ? "ota-tab-active" : ""}`} onClick={() => setScope("device")}>
                            <Cpu size={13} /> Un device
                        </button>
                        <button className={`ota-tab ${scope === "institut" ? "ota-tab-active" : ""}`} onClick={() => setScope("institut")}>
                            <Building2 size={13} /> Un institut
                        </button>
                        <button className={`ota-tab ${scope === "all" ? "ota-tab-active" : ""}`} onClick={() => setScope("all")}>
                            <Globe2 size={13} /> Tous les instituts
                        </button>
                    </div>

                    <div className="ota-scope-body">
                        {scope === "device" && (
                            <>
                                <select className="ota-select" value={targetDevice} onChange={(e) => setTargetDevice(e.target.value)}>
                                    <option value="">Sélectionner un device…</option>
                                    {devices.map((d) => (
                                        <option key={d.deviceId} value={d.deviceId}>
                                            {d.deviceId} {d.institut ? `— ${d.institut.nom}` : ""} {d.status === "online" ? "🟢" : "⚪"}
                                        </option>
                                    ))}
                                </select>
                                <button className="ota-btn-mini ota-bronze" disabled={launching || !targetDevice} onClick={() => lancerDevice()}>
                                    <Rocket size={13} /> Lancer
                                </button>
                            </>
                        )}
                        {scope === "institut" && (
                            <>
                                <select className="ota-select" value={targetInstitut} onChange={(e) => setTargetInstitut(e.target.value)}>
                                    <option value="">Sélectionner un institut…</option>
                                    {parInstitut.map((i) => (
                                        <option key={i.institutId} value={i.institutId}>{i.nom} ({i.total} devices)</option>
                                    ))}
                                </select>
                                <button className="ota-btn-mini ota-bronze" disabled={launching || !targetInstitut} onClick={lancerInstitut}>
                                    <Rocket size={13} /> Lancer
                                </button>
                            </>
                        )}
                        {scope === "all" && (
                            <button className="ota-btn-mini ota-danger" disabled={launching} onClick={lancerGlobal}>
                                <Rocket size={13} /> Mettre à jour tout le parc
                            </button>
                        )}
                    </div>
                </section>
            </div>

            {/* ── HISTORIQUE FIRMWARES ── */}
            <section className="ota-card">
                <div className="ota-card-head"><Package size={16} /><h3>Versions disponibles</h3></div>
                <div className="ota-table-scroll">
                    <table className="ota-table">
                        <thead>
                            <tr><th>Version</th><th>Taille</th><th>Notes</th><th>Uploadé</th><th>Statut</th><th>Actions</th></tr>
                        </thead>
                        <tbody>
                            {firmwares.length === 0 ? (
                                <tr><td colSpan="6" className="ota-empty"><Package size={26} /><p>Aucun firmware uploadé</p></td></tr>
                            ) : firmwares.map((f) => (
                                <tr key={f.id}>
                                    <td className="ota-mono">{f.version}</td>
                                    <td className="ota-mono ota-dim">{formatSize(f.size)}</td>
                                    <td className="ota-dim">{f.notes || "—"}</td>
                                    <td className="ota-mono ota-dim">{timeAgo(f.uploadedAt)}</td>
                                    <td>{f.active
                                        ? <span className="ota-active-pill"><CheckCircle2 size={11} /> Actif</span>
                                        : <span className="ota-dim">inactif</span>}</td>
                                    <td>
                                        <div className="ota-actions-cell">
                                            {!f.active && (
                                                <button className="ota-btn-mini ota-ghost" disabled={busyFirmwareId === f.id} onClick={() => activerFirmware(f)}>
                                                    Activer
                                                </button>
                                            )}
                                            <button className="ota-btn-mini ota-ghost-danger" disabled={busyFirmwareId === f.id || f.active} onClick={() => supprimerFirmware(f)}>
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* ── STATUT OTA PAR DEVICE ── */}
            <section className="ota-card">
                <div className="ota-card-head"><Cpu size={16} /><h3>Statut OTA par device</h3></div>
                <div className="ota-table-scroll">
                    <table className="ota-table">
                        <thead>
                            <tr><th>Device</th><th>Institut</th><th>Connexion</th><th>Version firmware</th><th>Statut OTA</th><th>Action</th></tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="6" className="ota-empty">Chargement…</td></tr>
                            ) : filteredDevices.length === 0 ? (
                                <tr><td colSpan="6" className="ota-empty"><Cpu size={26} /><p>Aucun device</p></td></tr>
                            ) : filteredDevices.map((d) => (
                                <tr key={d.deviceId}>
                                    <td className="ota-mono">{d.deviceId}</td>
                                    <td>{d.institut ? d.institut.nom : <span className="ota-dim">—</span>}</td>
                                    <td>
                                        <span className={`ota-conn-chip ${d.status === "online" ? "ota-on" : "ota-off"}`}>
                                            {d.status === "online" ? <Wifi size={12} /> : <WifiOff size={12} />}
                                            {d.status === "online" ? "En ligne" : "Hors ligne"}
                                        </span>
                                    </td>
                                    <td className="ota-mono">{d.firmwareVersion || <span className="ota-dim">inconnue</span>}</td>
                                    <td><OtaBadge status={d.otaStatus} /></td>
                                    <td>
                                        <button
                                            className="ota-btn-mini ota-ghost"
                                            disabled={busyDeviceId === d.deviceId || d.status !== "online"}
                                            onClick={() => lancerDevice(d.deviceId)}
                                            title={d.status !== "online" ? "Device hors ligne" : "Mettre à jour"}
                                        >
                                            <Rocket size={13} /> Update
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}