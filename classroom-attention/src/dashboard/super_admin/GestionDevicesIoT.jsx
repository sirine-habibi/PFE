import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
    Cpu, Wifi, WifiOff, Building2, RefreshCw, Save, Thermometer,
    Droplets, Sun, Volume2, AlertTriangle, CheckCircle2, Link2Off, Power, Archive
} from "lucide-react";
import { getCapteursSocket } from "../../utils/capteursSocket";
import "./GestionDevicesIoT.css";

const API = "http://localhost:3000";
const SWAL = { background: "#151A21", color: "#E8EBF0", confirmButtonColor: "#3B66E0" };

const ICONS = { temperature: Thermometer, humidite: Droplets, luminosite: Sun, audio_peak_to_peak: Volume2 };
const LIMITES = {
    temperature: { min: -40, max: 80 },
    humidite: { min: 0, max: 100 },
    luminosite: { min: 0, max: 65535 },
    audio_peak_to_peak: { min: 0, max: 4095 },
};

const timeAgo = (d) => {
    if (!d) return "jamais";
    const s = Math.floor((Date.now() - new Date(d)) / 1000);
    if (s < 60) return `il y a ${s}s`;
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    return new Date(d).toLocaleDateString("fr-FR");
};

const StatChip = ({ label, value, tone = "", onClick }) => (
    <div className={`devices-stat-chip ${tone} ${onClick ? "devices-clickable" : ""}`} onClick={onClick}>
        <span className="devices-stat-label">{label}</span>
        <span className="devices-stat-value">{value}</span>
    </div>
);

export default function GestionDevicesIoT({ searchTerm = "" }) {
    const token = localStorage.getItem("token");
    const auth = useMemo(() => ({ headers: { Authorization: `Bearer ${token}` } }), [token]);

    // ─── States (TOUS à l'intérieur du composant) ───
    const [stats, setStats] = useState({ total: 0, online: 0, offline: 0, nonAffectes: 0, affectes: 0 });
    const [parInstitut, setParInstitut] = useState([]);
    const [alertesInst, setAlertesInst] = useState({});
    const [devices, setDevices] = useState([]);
    const [seuils, setSeuils] = useState([]);
    const [draft, setDraft] = useState({});
    const [saving, setSaving] = useState(null);
    const [filtreInstitut, setFiltreInstitut] = useState("all");
    const [loading, setLoading] = useState(true);

    const [alertesDetail, setAlertesDetail] = useState([]);
    const [showAlertes, setShowAlertes] = useState(false);
    const [alertesInstitutFiltre, setAlertesInstitutFiltre] = useState(null);
    const [busyAction, setBusyAction] = useState(null);
    // ─── Chargement principal ───
    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [s, pi, ai, d, se] = await Promise.all([
                axios.get(`${API}/superadmin/devices/stats`, auth),
                axios.get(`${API}/superadmin/devices/par-institut`, auth),
                axios.get(`${API}/superadmin/devices/alertes/par-institut`, auth),
                axios.get(`${API}/superadmin/devices`, auth),
                axios.get(`${API}/superadmin/seuils`, auth),
            ]);
            setStats(s.data);
            setParInstitut(pi.data);
            setAlertesInst(Object.fromEntries(ai.data.map((a) => [a.institutId, a])));
            setDevices(d.data);
            setSeuils(se.data);
            setDraft(Object.fromEntries(se.data.map((x) => [x.capteur, { min: x.min ?? "", max: x.max ?? "", actif: x.actif }])));
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Chargement impossible." });
        } finally {
            setLoading(false);
        }
    }, [auth]);

    useEffect(() => { load(); }, [load]);

    // ─── Détail des alertes ───
    const loadAlertes = useCallback(async (institutId = null) => {
        try {
            const url = `${API}/superadmin/devices/alertes${institutId ? `?institutId=${institutId}` : ""}`;
            const r = await axios.get(url, auth);
            setAlertesDetail(r.data);
        } catch {
            setAlertesDetail([]);
        }
    }, [auth]);

    const ouvrirAlertes = (institutId = null) => {
        setAlertesInstitutFiltre(institutId);
        setShowAlertes(true);
        loadAlertes(institutId);
    };

    // ─── Temps réel ───
    useEffect(() => {
        const s = getCapteursSocket();

        const refreshStats = () =>
            Promise.all([
                axios.get(`${API}/superadmin/devices/stats`, auth),
                axios.get(`${API}/superadmin/devices/par-institut`, auth),
            ]).then(([a, b]) => { setStats(a.data); setParInstitut(b.data); }).catch(() => { });

        const onDetected = (d) => {
            setDevices((p) => (p.some((x) => x.deviceId === d.deviceId) ? p : [d, ...p]));
            refreshStats();
        };
        const onChanged = (d) => {
            setDevices((p) => p.map((x) => (x.deviceId === d.deviceId
                ? { ...x, ...d, institut: d.institutId ? x.institut : null, salle: d.salleId ? x.salle : null }
                : x)));
            refreshStats();
        };
        const onAlerte = ({ institutId, resolved }) => {
            setAlertesInst((p) => {
                const cur = p[institutId] || { actives: 0, dernieres24h: 0, semaine: 0 };
                return {
                    ...p,
                    [institutId]: {
                        ...cur,
                        actives: Math.max(0, cur.actives + (resolved ? -1 : 1)),
                        dernieres24h: cur.dernieres24h + (resolved ? 0 : 1),
                    },
                };
            });
            if (showAlertes) loadAlertes(alertesInstitutFiltre);
        };

        s.on("device:detected", onDetected);
        s.on("device:changed", onChanged);
        s.on("alerte:count", onAlerte);
        return () => {
            s.off("device:detected", onDetected);
            s.off("device:changed", onChanged);
            s.off("alerte:count", onAlerte);
        };
    }, [auth, showAlertes, alertesInstitutFiltre, loadAlertes]);

    // ─── Filtrage devices ───
    const filtered = devices.filter((d) => {
        const okInst = filtreInstitut === "all"
            || (filtreInstitut === "none" ? !d.institutId : String(d.institutId) === filtreInstitut);
        const q = searchTerm.toLowerCase();
        const okQ = !q || `${d.deviceId} ${d.institut?.nom ?? ""} ${d.salle?.nom ?? ""}`.toLowerCase().includes(q);
        return okInst && okQ;
    });

    // ─── Seuils ───
    const setField = (capteur, k, v) => setDraft((p) => ({ ...p, [capteur]: { ...p[capteur], [k]: v } }));

    const isDirty = (s) => {
        const d = draft[s.capteur];
        if (!d) return false;
        const n = (v) => (v === "" || v === null ? null : Number(v));
        return n(d.min) !== (s.min ?? null) || n(d.max) !== (s.max ?? null) || d.actif !== s.actif;
    };

    const saveSeuil = async (s) => {
        const d = draft[s.capteur];
        const min = d.min === "" ? null : Number(d.min);
        const max = d.max === "" ? null : Number(d.max);
        const lim = LIMITES[s.capteur];
        if (min != null && max != null && min >= max) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Seuils invalides", text: "Le minimum doit être inférieur au maximum." });
        }
        if (lim && ((min != null && (min < lim.min || min > lim.max)) || (max != null && (max < lim.min || max > lim.max)))) {
            return Swal.fire({ ...SWAL, icon: "warning", title: "Hors plage capteur", text: `Valeurs autorisées : ${lim.min} → ${lim.max} ${s.unite}` });
        }
        setSaving(s.capteur);
        try {
            const res = await axios.put(`${API}/superadmin/seuils/${s.capteur}`, { min, max, actif: d.actif }, auth);
            setSeuils((p) => p.map((x) => (x.capteur === s.capteur ? res.data : x)));
            Swal.fire({ ...SWAL, icon: "success", title: `${s.label} enregistré`, timer: 1300, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Enregistrement impossible." });
        } finally {
            setSaving(null);
        }
    };

    const totalAlertesActives = Object.values(alertesInst).reduce((acc, x) => acc + (x.actives || 0), 0);
    const toggleActif = async (d) => {
        // Confirmation avant la désactivation
        if (d.actif) {
            const result = await Swal.fire({
                ...SWAL,
                icon: "warning",
                title: "Désactiver ce device ?",
                text: `Le device ${d.deviceId} sera mis en pause. Vous pourrez le réactiver plus tard.`,
                showCancelButton: true,
                confirmButtonText: "Oui, désactiver",
                cancelButtonText: "Annuler",
                confirmButtonColor: "#e5484d",
            });
            if (!result.isConfirmed) return;
        }

        setBusyAction(d.deviceId);
        try {
            const res = await axios.patch(`${API}/superadmin/devices/${d.deviceId}/actif`, { actif: !d.actif }, auth);
            setDevices((p) => p.map((x) => (
                x.deviceId === d.deviceId
                    ? { ...x, ...res.data, status: res.data.actif ? x.status : "offline" }
                    : x
            )));
            Swal.fire({
                ...SWAL,
                icon: "success",
                title: res.data.actif ? "Device réactivé" : "Device désactivé",
                timer: 1300,
                showConfirmButton: false,
            });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Action impossible." });
        } finally {
            setBusyAction(null);
        }
    };

    const archiverDevice = async (d) => {
        const { value: raison, isConfirmed } = await Swal.fire({
            ...SWAL, icon: "warning", title: "Archiver ce device ?",
            text: "Panne définitive — il sera retiré des listes actives et consultable dans l'historique.",
            input: "text", inputPlaceholder: "Raison (optionnel)",
            showCancelButton: true, confirmButtonText: "Archiver", cancelButtonText: "Annuler",
        });
        if (!isConfirmed) return;

        setBusyAction(d.deviceId);
        try {
            await axios.patch(`${API}/superadmin/devices/${d.deviceId}/archiver`, { raison }, auth);
            setDevices((p) => p.filter((x) => x.deviceId !== d.deviceId));
            Swal.fire({ ...SWAL, icon: "success", title: "Device archivé", timer: 1300, showConfirmButton: false });
        } catch (e) {
            Swal.fire({ ...SWAL, icon: "error", title: "Erreur", text: e.response?.data?.message || "Archivage impossible." });
        } finally {
            setBusyAction(null);
        }
    };
    // ─── Rendu ───
    return (
        <div className="devices-page">
            <div className="devices-page-head">
                <div>
                    <h1>Devices IoT</h1>
                    <p>Supervision du parc de capteurs ESP32 et configuration des seuils d'alerte.</p>
                </div>
                <button className="devices-btn-ghost" onClick={load} disabled={loading}>
                    <RefreshCw size={15} className={loading ? "devices-spin" : ""} /> Actualiser
                </button>
            </div>

            {/* 1. STATS */}
            <div className="devices-stat-row">
                <StatChip label="Total devices" value={stats.total} />
                <StatChip label="En ligne" value={stats.online} tone="devices-ok" />
                <StatChip label="Hors ligne" value={stats.offline} tone="devices-warn" />
                <StatChip label="Non affectés" value={stats.nonAffectes} tone="devices-bronze" />
                <StatChip
                    label="Alertes actives"
                    value={totalAlertesActives}
                    tone={totalAlertesActives ? "devices-danger" : ""}
                    onClick={totalAlertesActives ? () => ouvrirAlertes(null) : undefined}
                />
            </div>

            {/* PANNEAU DÉTAIL DES ALERTES */}
            {showAlertes && (
                <section className="devices-card devices-alertes-panel">
                    <div className="devices-card-head">
                        <AlertTriangle size={16} />
                        <h3>
                            Alertes en cours
                            {alertesInstitutFiltre && (
                                <span className="devices-dim devices-small">
                                    {" "}— {parInstitut.find((i) => i.institutId === alertesInstitutFiltre)?.nom}
                                </span>
                            )}
                        </h3>
                        <button className="devices-btn-ghost" onClick={() => setShowAlertes(false)}>Fermer</button>
                    </div>

                    {alertesDetail.length === 0 ? (
                        <p className="devices-dim" style={{ padding: "12px 0" }}>Aucune alerte active.</p>
                    ) : (
                        <div className="devices-scroll-wrap">
                            <table className="devices-mini-table">
                                <thead>
                                    <tr>
                                        <th>Institut</th><th>Salle</th><th>Capteur</th>
                                        <th>Valeur mesurée</th><th>Seuil dépassé</th><th>Depuis</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {alertesDetail.map((a) => {
                                        const Icon = ICONS[a.capteur] || Cpu;
                                        const tropHaut = a.seuilMax != null && a.valeur > a.seuilMax;
                                        const seuil = tropHaut ? a.seuilMax : a.seuilMin;
                                        return (
                                            <tr key={a.id}>
                                                <td>{a.institutNom || "—"}</td>
                                                <td><strong>{a.salleNom}</strong><div className="devices-dim devices-small devices-mono">{a.deviceId}</div></td>
                                                <td><span className="devices-seuil-label"><Icon size={14} /> {a.capteurLabel}</span></td>
                                                <td><span className="devices-valeur-alert">{a.valeur} {a.unite}</span></td>
                                                <td className="devices-dim">
                                                    {tropHaut ? "▲ au-dessus du max" : "▼ en dessous du min"}{" "}
                                                    <strong>{seuil} {a.unite}</strong>
                                                </td>
                                                <td className="devices-mono devices-dim">{timeAgo(a.createdAt)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            <div className="devices-two-cols">
                {/* 2. PAR INSTITUT */}
                <section className="devices-card">
                    <div className="devices-card-head"><Building2 size={16} /><h3>Répartition par institut</h3></div>
                    <table className="devices-mini-table">
                        <thead>
                            <tr><th>Institut</th><th>Devices</th><th>En ligne</th><th>Alertes actives</th><th>24 h</th></tr>
                        </thead>
                        <tbody>
                            {parInstitut.map((i) => {
                                const a = alertesInst[i.institutId] || {};
                                return (
                                    <tr
                                        key={i.institutId}
                                        className={a.actives ? "devices-row-alert" : ""}
                                        onClick={() => setFiltreInstitut(String(i.institutId))}
                                        style={{ cursor: "pointer" }}
                                    >
                                        <td><div className="devices-inst-name">{i.nom}</div><div className="devices-dim devices-small">{i.ville}</div></td>
                                        <td className="devices-mono">{i.total}</td>
                                        <td><span className={`devices-status-chip ${i.online > 0 ? "devices-on" : "devices-off"}`}>{i.online} / {i.total}</span></td>
                                        <td onClick={(e) => { e.stopPropagation(); if (a.actives) ouvrirAlertes(i.institutId); }}>
                                            {a.actives
                                                ? <span className="devices-alert-pill devices-clickable"><AlertTriangle size={11} /> {a.actives}</span>
                                                : <span className="devices-ok-pill"><CheckCircle2 size={11} /> 0</span>}
                                        </td>
                                        <td className="devices-mono devices-dim">{a.dernieres24h || 0}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </section>

                {/* 3. SEUILS */}
                <section className="devices-card">
                    <div className="devices-card-head"><AlertTriangle size={16} /><h3>Seuils d'alerte globaux</h3></div>
                    <p className="devices-card-sub">Appliqués à toutes les salles. Dépassement → alerte automatique envoyée à l'admin de l'institut.</p>
                    <div className="devices-seuils-list">
                        {seuils.map((s) => {
                            const Icon = ICONS[s.capteur] || Cpu;
                            const d = draft[s.capteur] || {};
                            const lim = LIMITES[s.capteur];
                            return (
                                <div key={s.capteur} className={`devices-seuil-row ${d.actif ? "" : "devices-inactive"}`}>
                                    <div className="devices-seuil-label">
                                        <Icon size={16} />
                                        <div>
                                            <strong>{s.label}</strong>
                                            <span className="devices-dim devices-small">{lim ? `${lim.min} → ${lim.max} ${s.unite}` : s.unite}</span>
                                        </div>
                                    </div>
                                    <div className="devices-seuil-inputs">
                                        <label>Min<input type="number" value={d.min ?? ""} placeholder="—" onChange={(e) => setField(s.capteur, "min", e.target.value)} /></label>
                                        <label>Max<input type="number" value={d.max ?? ""} placeholder="—" onChange={(e) => setField(s.capteur, "max", e.target.value)} /></label>
                                        <span className="devices-unit">{s.unite}</span>
                                    </div>
                                    <label className="devices-switch" title={d.actif ? "Actif" : "Désactivé"}>
                                        <input type="checkbox" checked={!!d.actif} onChange={(e) => setField(s.capteur, "actif", e.target.checked)} />
                                        <span />
                                    </label>
                                    <button className="devices-btn-mini devices-bronze" disabled={!isDirty(s) || saving === s.capteur} onClick={() => saveSeuil(s)}>
                                        <Save size={13} /> {saving === s.capteur ? "…" : "Enregistrer"}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>
            </div>


            {/* 4. LISTE DES DEVICES */}
            <section className="devices-card">
                <div className="devices-card-head">
                    <Cpu size={16} /><h3>Liste des devices</h3>
                    <select className="devices-filter-select" value={filtreInstitut} onChange={(e) => setFiltreInstitut(e.target.value)}>
                        <option value="all">Tous les instituts</option>
                        <option value="none">Non affectés</option>
                        {parInstitut.map((i) => <option key={i.institutId} value={i.institutId}>{i.nom}</option>)}
                    </select>
                </div>
                <table className="devices-table">
                    <thead>
                        <tr><th>Device</th><th>Institut</th><th>Salle</th><th>Connexion</th><th>Dernier contact</th><th>Actions</th></tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="6" className="devices-empty">Chargement…</td></tr>
                        ) : filtered.length === 0 ? (
                            <tr><td colSpan="6" className="devices-empty"><Cpu size={28} /><p>Aucun device</p></td></tr>
                        ) : filtered.map((d) => (
                            <tr key={d.deviceId} className={d.etat === "detecte" ? "devices-row-new" : ""}>
                                <td>
                                    <div className="devices-dev-cell">
                                        <div className="devices-dev-icon"><Cpu size={16} /></div>
                                        <div>
                                            <div className="devices-dev-id">{d.deviceId}</div>
                                            <div className="devices-dev-meta">
                                                {d.etat === "assigne" ? "En service" : "Détecté — en attente de liaison par un admin"}
                                                {!d.actif && <span className="devices-badge-inactif">Désactivé</span>}
                                            </div>
                                        </div>
                                    </div>
                                </td>
                                <td>{d.institut ? <span className="devices-inst-tag"><Building2 size={12} /> {d.institut.nom}</span> : <span className="devices-dim"><Link2Off size={12} /> Non affecté</span>}</td>
                                <td>{d.salle?.nom ?? <span className="devices-dim">—</span>}</td>
                                <td>
                                    {(() => {
                                        const isOnline = d.actif && d.status === "online";
                                        return (
                                            <span className={`devices-status-chip ${isOnline ? "devices-on" : "devices-off"}`}>
                                                {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                                                {isOnline ? "En ligne" : "Hors ligne"}
                                            </span>
                                        );
                                    })()}
                                </td>
                                <td className="devices-mono">{timeAgo(d.lastSeen)}</td>
                                <td>
                                    <div className="devices-actions-cell">
                                        <button className="devices-btn-mini devices-ghost" disabled={busyAction === d.deviceId} onClick={() => toggleActif(d)}>
                                            <Power size={13} /> {d.actif ? "Désactiver" : "Réactiver"}
                                        </button>
                                        <button className="devices-btn-mini devices-ghost-danger" disabled={busyAction === d.deviceId} onClick={() => archiverDevice(d)} title="Archiver (panne définitive)">
                                            <Archive size={13} />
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