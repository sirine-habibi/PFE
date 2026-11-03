import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { FaThermometerHalf, FaTint, FaSun, FaVolumeUp, FaArrowLeft, FaExclamationTriangle, FaWifi } from "react-icons/fa";
import { useCapteursSocket } from "../utils/useCapteursSocket";
import { getHistoriqueSalle } from "../utils/capteursApi";
import "./SalleMonitoring.css";

const API_URL = "http://localhost:3000";
const EMPTY_HISTORIQUE = [];

// ★ Chaque capteur a deux clés distinctes :
//   - historyKey : format stocké en base / utilisé par l'API historique (ex: "audio/peak_to_peak")
//   - key : format utilisé dans salle.lastReadings et les mises à jour temps réel (ex: "audio_peak_to_peak")
const CAPTEURS_CONFIG_BASE = [
    { key: "temperature", historyKey: "temperature", label: "Température", unit: "°C", icon: <FaThermometerHalf />, color: "#f59e0b", gaugeMax: 50 },
    { key: "humidite", historyKey: "humidite", label: "Humidité", unit: "%", icon: <FaTint />, color: "#0ea5e9", gaugeMax: 100 },
    { key: "luminosite", historyKey: "luminosite", label: "Luminosité", unit: "lux", icon: <FaSun />, color: "#eab308", gaugeMax: 1000 },
    { key: "audio_peak_to_peak", historyKey: "audio/peak_to_peak", label: "Son (niveau, crête à crête)", unit: "", icon: <FaVolumeUp />, color: "#ec4899", gaugeMax: 1023 },
];

function SalleMonitoring() {
    const { id } = useParams();
    const navigate = useNavigate();
    const token = localStorage.getItem("token");

    const [salle, setSalle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [historique, setHistorique] = useState({});
    const { lastUpdate, lastStatus } = useCapteursSocket();

    const salleDeviceIdRef = useRef(null);

    const fetchSalle = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/salles/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error();
            setSalle(await res.json());
        } catch {
            setSalle(null);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => { fetchSalle(); }, [fetchSalle]);

    // Historique : interroge l'API avec historyKey (format base de données)
    useEffect(() => {
        if (!salle?.id) return;
        (async () => {
            const results = {};
            for (const c of CAPTEURS_CONFIG_BASE) {
                try {
                    const data = await getHistoriqueSalle(salle.id, c.historyKey, 50);
                    results[c.key] = data.map((d) => ({
                        time: new Date(d.timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
                        valeur: d.valeur,
                    }));
                } catch {
                    results[c.key] = [];
                }
            }
            setHistorique(results);
        })();
    }, [salle?.id]);

    useEffect(() => {
        salleDeviceIdRef.current = salle?.deviceId ?? null;
    }, [salle?.deviceId]);

    // Temps réel : nouvelle lecture capteur pour ce device
    useEffect(() => {
        if (!lastUpdate || lastUpdate.deviceId !== salleDeviceIdRef.current) return;

        const mappedKey = lastUpdate.capteur
            .replace("audio/raw", "audio_raw")
            .replace("audio/voltage", "audio_voltage")
            .replace("audio/peak_to_peak", "audio_peak_to_peak");

        setSalle((prev) => prev ? ({
            ...prev,
            deviceStatus: "online",
            deviceLastSeen: lastUpdate.timestamp,
            lastReadings: { ...(prev.lastReadings || {}), [mappedKey]: lastUpdate.valeur },
        }) : prev);

        if (CAPTEURS_CONFIG_BASE.some((c) => c.key === mappedKey)) {
            setHistorique((prev) => ({
                ...prev,
                [mappedKey]: [
                    ...(prev[mappedKey] || []).slice(-49),
                    { time: new Date(lastUpdate.timestamp).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), valeur: lastUpdate.valeur },
                ],
            }));
        }
    }, [lastUpdate]);

    // Temps réel : statut online/offline
    useEffect(() => {
        if (!lastStatus || lastStatus.deviceId !== salleDeviceIdRef.current) return;
        setSalle((prev) => prev ? ({ ...prev, deviceStatus: lastStatus.status, deviceLastSeen: new Date().toISOString() }) : prev);
    }, [lastStatus]);

    if (loading) return <div className="monitoring-page"><p>Chargement...</p></div>;
    if (!salle) return <div className="monitoring-page"><p>Salle introuvable.</p></div>;
    if (!salle.deviceId) {
        return (
            <div className="monitoring-page">
                <button className="btn-secondary" onClick={() => navigate(-1)}><FaArrowLeft /> Retour</button>
                <p>Aucun capteur IoT lié à cette salle.</p>
            </div>
        );
    }

    const readings = salle.lastReadings || {};
    const seuils = salle.seuils || {};

    const checkAlert = (value, min, max) => {
        if (value === undefined || value === null) return false;
        if (min !== undefined && min !== null && value < min) return true;
        if (max !== undefined && max !== null && value > max) return true;
        return false;
    };

    // Injecte les seuils propres à chaque capteur (le son utilise seuils.audioMax comme borne max)
    const capteursConfig = CAPTEURS_CONFIG_BASE.map((c) => {
        if (c.key === "temperature") return { ...c, min: seuils.tempMin, max: seuils.tempMax };
        if (c.key === "humidite") return { ...c, min: seuils.humMin, max: seuils.humMax };
        if (c.key === "luminosite") return { ...c, min: seuils.luxMin, max: seuils.luxMax };
        if (c.key === "audio_peak_to_peak") return { ...c, min: undefined, max: seuils.audioMax };
        return c;
    });

    const alertesActives = capteursConfig.filter((c) => checkAlert(readings[c.key], c.min, c.max));

    return (
        <div className="monitoring-page">
            <div className="monitoring-header">
                <button className="btn-secondary" onClick={() => navigate(-1)}><FaArrowLeft /> Retour</button>
                <h2>{salle.nom} — Surveillance capteurs</h2>
                <span className={`health-dot ${salle.deviceStatus === "online" ? "ok" : "panne"}`} />
                <span className="device-id-tag"><FaWifi /> {salle.deviceId}</span>
            </div>

            {alertesActives.length > 0 && (
                <div className="alert-banner">
                    <FaExclamationTriangle />
                    {alertesActives.map((c) => (
                        <span key={c.key}>{c.label} anormal(e) : {readings[c.key]}{c.unit}</span>
                    ))}
                </div>
            )}

            <div className="monitoring-gauges-grid">
                {capteursConfig.map((c) => {
                    const value = readings[c.key];
                    const isAlert = checkAlert(value, c.min, c.max);
                    const pct = value !== undefined ? Math.max(0, Math.min(100, (value / c.gaugeMax) * 100)) : 0;

                    return (
                        <div key={c.key} className={`monitoring-gauge-card ${isAlert ? "alert" : ""}`}>
                            <div className="monitoring-gauge" style={{ "--deg": `${pct * 3.6}deg`, "--g-color": isAlert ? "#f87171" : c.color }}>
                                <div className="monitoring-gauge-inner">
                                    {isAlert && <FaExclamationTriangle className="gauge-alert-icon" />}
                                </div>
                            </div>
                            <div className="monitoring-gauge-label">{c.icon} {c.label}</div>
                            <div className="monitoring-gauge-value">{value !== undefined ? `${value}${c.unit}` : "—"}</div>
                        </div>
                    );
                })}
            </div>

            <div className="monitoring-charts-grid">
                {capteursConfig.map((c) => (
                    <div key={c.key} className="monitoring-chart-card">
                        <h3>{c.icon} {c.label} — historique</h3>
                        <ResponsiveContainer width="100%" height={220}>
                            <LineChart data={historique[c.key] || EMPTY_HISTORIQUE}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.08)" />
                                <XAxis dataKey="time" stroke="#8b93a7" fontSize={11} />
                                <YAxis stroke="#8b93a7" fontSize={11} />
                                <Tooltip contentStyle={{ background: "#161921", border: "1px solid rgba(255,255,255,.1)" }} />
                                <Line type="monotone" dataKey="valeur" stroke={c.color} strokeWidth={2} dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default SalleMonitoring;