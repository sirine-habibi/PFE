import { useState, useEffect } from "react";
import { Thermometer, Sun, Volume2, BellRing, Brain, ShieldCheck } from "lucide-react";
import "./Historique.css";

const API = "http://localhost:3000/enseignant";
const entetes = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const TYPES = { cours: "Cours", td: "TD", tp: "TP" };

const PERIODES = [
    { v: 7, label: "7 derniers jours" },
    { v: 30, label: "30 derniers jours" },
    { v: 90, label: "90 derniers jours" },
];

const CAPTEURS_META = [
    { key: "temperature", icon: Thermometer, label: "Température", unit: "°C" },
    { key: "luminosite", icon: Sun, label: "Luminosité", unit: "lx" },
    { key: "bruit", icon: Volume2, label: "Bruit", unit: "dB" },
];

// En dessous de ce pourcentage de mesures exploitables, le score d'attention
// est signalé comme peu fiable.
const COUVERTURE_MIN = 60;

// Valeur absente -> tiret, sinon valeur + unité
const fmt = (v, unit) => (v == null ? "—" : `${String(v).replace(".", ",")} ${unit}`);

// Part des mesures dont l'état a pu être déterminé (null si non fournie)
const couvertureDe = (seance) =>
    typeof seance?.couverture === "number" ? seance.couverture : null;

const couvertureFaible = (seance) => {
    const c = couvertureDe(seance);
    return c !== null && c < COUVERTURE_MIN;
};

export default function Historique() {
    const [seances, setSeances] = useState([]);
    const [classes, setClasses] = useState([]);
    const [jours, setJours] = useState(30);
    const [classeId, setClasseId] = useState("");
    const [chargement, setChargement] = useState(true);
    const [choisie, setChoisie] = useState(null);

    // Liste des classes pour le filtre
    useEffect(() => {
        fetch(`${API}/classes`, { headers: entetes() })
            .then((r) => (r.ok ? r.json() : []))
            .then((c) => setClasses(Array.isArray(c) ? c : []))
            .catch(() => setClasses([]));
    }, []);

    // Historique des séances (rechargé quand un filtre change)
    useEffect(() => {
        setChargement(true);
        setChoisie(null);
        const params = new URLSearchParams({ jours: String(jours) });
        if (classeId) params.set("classeId", classeId);

        fetch(`${API}/historique?${params}`, { headers: entetes() })
            .then((r) => (r.ok ? r.json() : []))
            .then((d) => setSeances(Array.isArray(d) ? d : []))
            .catch(() => setSeances([]))
            .finally(() => setChargement(false));
    }, [jours, classeId]);

    const totalAlertes = seances.reduce((s, x) => s + (x.nbAlertes || 0), 0);
    const detail = seances.find((s) => s.id === choisie) ?? null;

    console.log("SÉANCE SÉLECTIONNÉE :", detail);
    console.log("CONCLUSION :", detail?.conclusionGlobale);

    return (
        <>
            <div className="his-top">
                <div>
                    <h2>Historique des séances</h2>
                    <span className="ens-sub">
                        {seances.length} séance(s) · {totalAlertes} alerte(s) IoT
                    </span>
                </div>
                <div className="his-filters">
                    <select
                        className="his-select"
                        value={jours}
                        onChange={(e) => setJours(Number(e.target.value))}
                        aria-label="Période"
                    >
                        {PERIODES.map((p) => (
                            <option key={p.v} value={p.v}>{p.label}</option>
                        ))}
                    </select>
                    <select
                        className="his-select"
                        value={classeId}
                        onChange={(e) => setClasseId(e.target.value)}
                        aria-label="Classe"
                    >
                        <option value="">Toutes les classes</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>{c.nom}</option>
                        ))}
                    </select>
                </div>
            </div>

            <p className="his-note">
                <ShieldCheck size={15} />
                Données agrégées et anonymisées : aucune information individuelle sur les étudiants n'est affichée.
            </p>

            <article className="ens-card">
                {chargement ? (
                    <p className="ens-sub">Chargement…</p>
                ) : seances.length === 0 ? (
                    <p className="ens-sub">Aucune séance terminée sur cette période.</p>
                ) : (
                    <div className="ens-table-wrap his-table-scroll">
                        <table className="ens-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Horaire</th>
                                    <th>Matière</th>
                                    <th>Classe</th>
                                    <th>Salle</th>
                                    <th>Temp.</th>
                                    <th>Lumin.</th>
                                    <th>Bruit</th>
                                    <th>Alertes</th>
                                    <th>Attention</th>
                                </tr>
                            </thead>
                            <tbody>
                                {seances.map((s) => (
                                    <tr
                                        key={s.id}
                                        className={`his-row ${s.id === choisie ? "active" : ""}`}
                                        onClick={() => setChoisie(s.id)}
                                        onKeyDown={(e) => e.key === "Enter" && setChoisie(s.id)}
                                        tabIndex={0}
                                    >
                                        <td className="mono">{s.date}</td>
                                        <td className="mono">{s.debut} – {s.fin}</td>
                                        <td className="strong">{s.matiere}</td>
                                        <td>{s.classe}</td>
                                        <td>{s.salle}</td>
                                        {CAPTEURS_META.map(({ key, unit }) => (
                                            <td
                                                key={key}
                                                className={s.capteurs?.statuts?.[key] === "warn" ? "his-warn" : ""}
                                            >
                                                {fmt(s.capteurs?.[key], unit)}
                                            </td>
                                        ))}
                                        <td>
                                            {s.nbAlertes > 0
                                                ? <span className="his-alert"><BellRing size={13} />{s.nbAlertes}</span>
                                                : "—"}
                                        </td>
                                        <td
                                            className={couvertureFaible(s) ? "his-cov-low" : ""}
                                            title={
                                                couvertureDe(s) === null
                                                    ? undefined
                                                    : `Fiabilité : ${couvertureDe(s)} % des mesures exploitables`
                                            }
                                        >
                                            {s.attention == null ? "—" : `${s.attention} %`}
                                            {couvertureFaible(s) && s.attention != null ? " *" : ""}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </article>

            {detail && (
                <article className="ens-card">
                    <div className="ens-card-head">
                        <div>
                            <h2>{detail.matiere} · {detail.classe}</h2>
                            <span className="ens-sub">
                                {detail.date} · {detail.debut} – {detail.fin} · Salle {detail.salle} · {TYPES[detail.type] ?? "Cours"}
                            </span>
                        </div>
                    </div>

                    <ul className="ens-sensors">
                        {CAPTEURS_META.map(({ key, icon: Icon, label, unit }) => (
                            <li key={key} className={`st-${detail.capteurs?.statuts?.[key] ?? "ok"}`}>
                                <Icon size={16} />
                                <span>{label} (moyenne)</span>
                                <strong>{fmt(detail.capteurs?.[key], unit)}</strong>
                            </li>
                        ))}
                    </ul>
                    {detail.conclusionGlobale && (
                        <div className={`ens-conclusion niveau-${detail.conclusionGlobale.niveau.toLowerCase()}`}>
                            <h3>Conclusion globale de la classe</h3>

                            <strong>{detail.conclusionGlobale.niveau}</strong>

                            <p>{detail.conclusionGlobale.message}</p>

                            {detail.conclusionGlobale.facteursPossibles?.length > 0 ? (
                                <div>
                                    <span>Facteurs environnementaux possibles :</span>
                                    <ul>
                                        {detail.conclusionGlobale.facteursPossibles.map((facteur, index) => (
                                            <li key={index}>{facteur}</li>
                                        ))}
                                    </ul>
                                </div>
                            ) : (
                                <p>Aucun facteur environnemental hors seuil détecté.</p>
                            )}
                        </div>
                    )}
                    <div className="his-ia-details">
                        <div className="his-ia">
                            <Brain size={18} />
                            {detail.attention == null ? (
                                <span>Pas encore de données IA pour cette séance.</span>
                            ) : (
                                <span>
                                    Attention moyenne de la séance :
                                    <strong>{detail.attention} %</strong>
                                </span>
                            )}
                        </div>

                        {couvertureDe(detail) !== null && detail.attention != null && (
                            <p
                                className={
                                    couvertureFaible(detail)
                                        ? "his-couverture his-couverture--low"
                                        : "his-couverture"
                                }
                            >
                                Fiabilité : {couvertureDe(detail)} % des mesures exploitables
                                {couvertureFaible(detail)
                                    ? " — score à interpréter avec prudence : les visages n'ont souvent pas pu être détectés (tête baissée, hors champ…)."
                                    : "."}
                            </p>
                        )}

                        {detail.repartition && (
                            <div className="his-repartition">
                                {[
                                    { key: "ATTENTIF", label: "Attentif", color: "#16a34a" },
                                    { key: "DISTRAIT", label: "Distrait", color: "#f59e0b" },
                                    { key: "SOMNOLENT", label: "Somnolent", color: "#ef4444" },
                                    { key: "INDETERMINE", label: "Indéterminé", color: "#64748b" },
                                ].map((etat) => (
                                    <div className="his-etat" key={etat.key}>
                                        <span>
                                            <i style={{ background: etat.color }} />
                                            {etat.label}
                                        </span>
                                        <strong>{detail.repartition[etat.key] ?? 0}</strong>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </article>
            )}
        </>
    );
}