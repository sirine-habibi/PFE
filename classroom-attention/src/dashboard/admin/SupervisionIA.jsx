import React, { useEffect, useMemo, useState } from "react";
import {
    FaBrain,
    FaSearch,
    FaCalendarAlt,
    FaUsers,
    FaChartLine,
} from "react-icons/fa";
import { motion } from "framer-motion";
import "./SupervisionIA.css";

const ETATS = [
    { key: "ATTENTIF", label: "Attentif", color: "#10b981" },
    { key: "DISTRAIT", label: "Distrait", color: "#f59e0b" },
    { key: "SOMNOLENT", label: "Somnolent", color: "#ef4444" },
    { key: "INDETERMINE", label: "Indéterminé", color: "#94a3b8" },
];

// En dessous de ce pourcentage de mesures exploitables, le score d'attention
// est signalé comme peu fiable.
const COUVERTURE_MIN = 60;

export default function SupervisionIA() {
    const [seances, setSeances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [recherche, setRecherche] = useState("");

    useEffect(() => {
        const token = localStorage.getItem("token");
        const institutId = localStorage.getItem("institutId");

        const chargerSeances = async () => {
            try {
                const response = await fetch(
                    `http://localhost:3000/dashboard/stats/${institutId}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (!response.ok) {
                    throw new Error(`Erreur HTTP ${response.status}`);
                }

                const data = await response.json();

                setSeances(
                    Array.isArray(data.supervisionClasses)
                        ? data.supervisionClasses
                        : []
                );
            } catch (err) {
                console.error("Erreur supervision IA :", err);
                setError("Impossible de charger les séances de supervision.");
            } finally {
                setLoading(false);
            }
        };

        chargerSeances();
    }, []);

    const seancesFiltrees = useMemo(() => {
        const terme = recherche.trim().toLowerCase();

        if (!terme) return seances;

        return seances.filter((seance) =>
            `${seance.matiere || ""} ${seance.classe || ""} ${seance.enseignant || ""}`
                .toLowerCase()
                .includes(terme)
        );
    }, [seances, recherche]);

    const attentionMoyenne = useMemo(() => {
        const valeurs = seances
            .map((seance) => seance.attention)
            .filter((valeur) => typeof valeur === "number");

        if (valeurs.length === 0) return null;

        return Math.round(
            valeurs.reduce((total, valeur) => total + valeur, 0) / valeurs.length
        );
    }, [seances]);

    const seancesASurveiller = seances.filter(
        (seance) => seance.conclusionGlobale?.niveau === "FAIBLE"
    ).length;

    if (loading) {
        return (
            <div className="sia-message">
                Chargement de la supervision IA…
            </div>
        );
    }

    if (error) {
        return <div className="sia-message sia-message--error">{error}</div>;
    }

    return (
        <div className="sia-page">
            <header className="sia-header">
                <div className="sia-header-icon">
                    <FaBrain />
                </div>

                <div>
                    <h1 className="sia-title">Supervision IA</h1>
                    <p className="sia-subtitle">
                        Suivi visuel de l’attention des séances enregistrées
                    </p>
                </div>
            </header>

            <section className="sia-summary">
                <SummaryCard
                    icon={<FaCalendarAlt />}
                    label="Séances analysées"
                    value={seances.length}
                    color="#6F9BFF"
                />

                <SummaryCard
                    icon={<FaChartLine />}
                    label="Attention moyenne"
                    value={attentionMoyenne === null ? "—" : `${attentionMoyenne}%`}
                    color="#45C99A"
                />

                <SummaryCard
                    icon={<FaUsers />}
                    label="Séances à surveiller"
                    value={seancesASurveiller}
                    color="#E6AD63"
                />
            </section>

            <section className="sia-section">
                <div className="sia-section-header">
                    <div>
                        <h2 className="sia-section-title">Séances récentes</h2>
                        <p className="sia-section-subtitle">
                            Répartition des états détectés par l’intelligence artificielle.
                        </p>
                    </div>

                    <div className="sia-search">
                        <FaSearch />
                        <input
                            type="text"
                            value={recherche}
                            onChange={(event) => setRecherche(event.target.value)}
                            placeholder="Rechercher une séance…"
                        />
                    </div>
                </div>

                {seancesFiltrees.length === 0 ? (
                    <div className="sia-empty">
                        {seances.length === 0
                            ? "Aucune séance avec des détections IA sur les 30 derniers jours."
                            : "Aucune séance ne correspond à cette recherche."}
                    </div>
                ) : (
                    <div className="sia-grid">
                        {seancesFiltrees.map((seance, index) => (
                            <SessionCard
                                key={`${seance.emploiId}-${seance.date}-${index}`}
                                seance={seance}
                                index={index}
                            />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

function SummaryCard({ icon, label, value, color }) {
    return (
        <div className="sia-summary-card">
            <div
                className="sia-summary-icon"
                style={{ color, backgroundColor: `${color}20` }}
            >
                {icon}
            </div>

            <div>
                <div className="sia-summary-label">{label}</div>
                <div className="sia-summary-value">{value}</div>
            </div>
        </div>
    );
}

function SessionCard({ seance, index }) {
    const repartition = seance.repartition || {};

    const total = ETATS.reduce(
        (sum, etat) => sum + (Number(repartition[etat.key]) || 0),
        0
    );

    const attention =
        typeof seance.attention === "number"
            ? `${seance.attention}%`
            : "—";

    // Part des mesures dont l'état a pu être déterminé (champ renvoyé par le
    // backend). Absent sur d'anciennes réponses : dans ce cas rien n'est affiché.
    const couverture =
        typeof seance.couverture === "number" ? seance.couverture : null;

    const couvertureFaible =
        couverture !== null && couverture < COUVERTURE_MIN;

    return (
        <motion.article
            className="sia-session-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(index * 0.04, 0.3) }}
            whileHover={{ y: -3 }}
        >
            <div className="sia-card-heading">
                <div>
                    <h3 className="sia-subject">
                        {seance.matiere || "Séance pédagogique"}
                    </h3>
                    <div className="sia-class">
                        {seance.classe || "Classe non précisée"}
                    </div>
                </div>

                <span className="sia-card-status" />
            </div>

            <div className="sia-teacher">
                {seance.enseignant || "Enseignant non précisé"}
            </div>

            <div className="sia-session-meta">
                <span>{seance.date || "Date inconnue"}</span>
                <span>
                    {seance.debut || "—"} – {seance.fin || "—"}
                </span>
            </div>

            <div className="sia-attention-block">
                <div>
                    <div className="sia-small-label">Attention détectée</div>
                    <div className="sia-attention-value">{attention}</div>

                    {couverture !== null && (
                        <div
                            className={
                                couvertureFaible
                                    ? "sia-coverage sia-coverage--low"
                                    : "sia-coverage"
                            }
                            title="Part des mesures où l'état d'attention a pu être déterminé. Les images sans visage exploitable (tête baissée, hors champ…) sont exclues du score."
                        >
                            Fiabilité : {couverture}% des mesures
                            {couvertureFaible ? " · score peu fiable" : ""}
                        </div>
                    )}
                </div>

                <div className="sia-attention-icon">
                    <FaBrain />
                </div>
            </div>

            <div
                className="sia-distribution-bar"
                aria-label="Répartition des états détectés"
            >
                {ETATS.map((etat) => {
                    const valeur = Number(repartition[etat.key]) || 0;
                    const largeur = total > 0 ? (valeur / total) * 100 : 0;

                    return (
                        <div
                            key={etat.key}
                            title={`${etat.label} : ${valeur}`}
                            style={{
                                width: `${largeur}%`,
                                backgroundColor: etat.color,
                            }}
                        />
                    );
                })}
            </div>

            <div className="sia-legend">
                {ETATS.map((etat) => (
                    <div className="sia-legend-item" key={etat.key}>
                        <span
                            className="sia-legend-dot"
                            style={{ backgroundColor: etat.color }}
                        />
                        <span>{etat.label}</span>
                        <strong>{Number(repartition[etat.key]) || 0}</strong>
                    </div>
                ))}
            </div>

            <div className="sia-conclusion">
                <span className="sia-conclusion-label">Conclusion IA</span>
                <strong>
                    {seance.conclusionGlobale?.niveau || "INDÉTERMINÉE"}
                </strong>
                <p>
                    {seance.conclusionGlobale?.message ||
                        "Aucune conclusion disponible."}
                </p>
            </div>
        </motion.article>
    );
}