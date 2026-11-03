import { useState, useEffect } from "react";
import axios from "axios";
import {
    LayoutDashboard, CalendarDays, Users, History, MessageSquare,
    Bell, LogOut, Thermometer, Sun, Volume2, Clock,
    GraduationCap, Activity, TrendingUp, CalendarX,
} from "lucide-react";
import "./EnseignantDashboard.css";
import EmploiDuTemps from "./EmploiDuTemps";
import MesClasses from "./MesClasses";
import Historique from "./Historique";

const API = "http://localhost:3000";

const NAV = [
    { key: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
    { key: "emploi", label: "Emploi du temps", icon: CalendarDays },
    { key: "classes", label: "Mes classes", icon: Users },
    { key: "historique", label: "Historique", icon: History },
    { key: "messages", label: "Messages", icon: MessageSquare },
];

const JOURS_FR = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const CAPTEURS_META = [
    { key: "temperature", icon: Thermometer, label: "Température", unit: "°C" },
    { key: "luminosite", icon: Sun, label: "Luminosité", unit: "lx" },
    { key: "bruit", icon: Volume2, label: "Bruit", unit: "dB" },
];

const EN_ATTENTE_IA = "En attente du module IA";

/* ------------------------------------------------------------------
   Helpers
------------------------------------------------------------------- */
const level = (v) => (v >= 75 ? "high" : v >= 70 ? "mid" : "low");

// "08:30" ou "08:30:00" -> minutes
const toMin = (t) => {
    const [h, m] = String(t || "0:0").split(":").map(Number);
    return h * 60 + (m || 0);
};
const hhmm = (t) => String(t || "").slice(0, 5);

// Supprime accents + majuscules pour comparer "Lundi" / "lundi" / "LUNDI"
const norm = (s) =>
    String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// Salle / classe peuvent être une chaîne ou un objet { nom }
const txt = (v) => (v && typeof v === "object" ? v.nom ?? "" : v ?? "");

// Valeur absente -> tiret, sinon valeur + unité
const fmt = (v, unit) => (v == null ? "—" : `${String(v).replace(".", ",")} ${unit}`);

const etatCours = (debut, fin, now) => {
    const n = now.getHours() * 60 + now.getMinutes();
    if (n < toMin(debut)) return "À venir";
    if (n <= toMin(fin)) return "En cours";
    return "Terminé";
};

const pillClass = (etat) =>
    etat === "En cours" ? "live" : etat === "Terminé" ? "done" : "next";

function Sparkline({ data }) {
    const w = 480, h = 120, max = 100, min = 40;
    const pts = data
        .map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / (max - min)) * h}`)
        .join(" ");
    return (
        <svg viewBox={`0 0 ${w} ${h}`} className="ens-spark" preserveAspectRatio="none" role="img"
            aria-label="Évolution de l'attention pendant la séance">
            <defs>
                <linearGradient id="ensGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: "var(--ens-accent)", stopOpacity: 0.35 }} />
                    <stop offset="100%" style={{ stopColor: "var(--ens-accent)", stopOpacity: 0 }} />
                </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((t) => (
                <line key={t} x1="0" x2={w} y1={h * t} y2={h * t} className="ens-spark-grid" />
            ))}
            <polyline points={`0,${h} ${pts} ${w},${h}`} fill="url(#ensGrad)" stroke="none" />
            <polyline points={pts} className="ens-spark-line" />
        </svg>
    );
}

export default function EnseignantDashboard() {
    const [page, setPage] = useState("overview");
    const [notifCount, setNotifCount] = useState(0);
    const [emploi, setEmploi] = useState([]);
    const [classes, setClasses] = useState([]);
    const [dash, setDash] = useState(null);
    const [now, setNow] = useState(new Date());

    const prenom = localStorage.getItem("prenom") || "Enseignant";
    const institut = localStorage.getItem("institutNom") || "Mon institut";

    // Rafraîchit l'état des cours chaque minute
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60000);
        return () => clearInterval(id);
    }, []);

    // Chargement de l'emploi du temps, des classes et des données IA / IoT
    useEffect(() => {
        const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };

        axios.get(`${API}/enseignant/emploi`, { headers })
            .then((r) =>
                setEmploi(
                    (Array.isArray(r.data) ? r.data : []).map((e) => ({
                        ...e,
                        jour: typeof e.jour === "number" ? JOURS_FR[e.jour] : e.jour,
                        heureDebut: e.heureDebut ?? e.debut,
                        heureFin: e.heureFin ?? e.fin,
                    }))
                )
            )
            .catch(() => setEmploi([]));

        axios.get(`${API}/enseignant/classes`, { headers })
            .then((r) => setClasses(Array.isArray(r.data) ? r.data : []))
            .catch(() => setClasses([]));

        // Si l'endpoint est indisponible, dash reste null et les zones restent vides
        axios.get(`${API}/enseignant/dashboard`, { headers })
            .then((r) => setDash(r.data || null))
            .catch(() => setDash(null));
    }, []);

    // Valeurs issues de la base (toutes optionnelles)
    const seance = dash?.derniereSeance ?? null;
    const attention = dash?.attention ?? null;
    const repart = dash?.repartition ?? null;
    const classesAtt = dash?.classes ?? [];
    const alertes = dash?.alertes ?? [];
    const capteurs = seance?.capteurs ?? {};
    const tendance = dash?.tendance ?? null;

    // La cloche affiche le nombre d'alertes
    useEffect(() => {
        setNotifCount(dash?.alertes?.length ?? 0);
    }, [dash]);

    const logout = () => {
        localStorage.clear();
        window.location.href = "/";
    };

    const dateJour = now.toLocaleDateString("fr-FR", {
        weekday: "long", day: "numeric", month: "long",
    });

    /* ---------- Données dérivées de l'emploi du temps ---------- */
    const jourActuel = norm(now.toLocaleDateString("fr-FR", { weekday: "long" }));

    const coursDuJour = emploi
        .filter((e) => norm(e.jour) === jourActuel)
        .sort((a, b) => toMin(a.heureDebut) - toMin(b.heureDebut))
        .map((e) => ({
            id: e.id,
            debut: hhmm(e.heureDebut),
            fin: hhmm(e.heureFin),
            heure: `${hhmm(e.heureDebut)} - ${hhmm(e.heureFin)}`,
            matiere: e.matiere,
            classe: txt(e.classe),
            salle: txt(e.salle),
            etat: etatCours(e.heureDebut, e.heureFin, now),
        }));

    const coursEnCours = coursDuJour.find((c) => c.etat === "En cours");
    const prochainCours = coursDuJour.find((c) => c.etat === "À venir");

    const heuresSemaine = emploi.reduce(
        (s, e) => s + Math.max(0, toMin(e.heureFin) - toMin(e.heureDebut)) / 60, 0
    );
    const heuresTxt = `${String(Math.round(heuresSemaine * 10) / 10).replace(".", ",")} h`;

    const KPIS = [
        {
            icon: CalendarDays, label: "Cours aujourd'hui", valeur: String(coursDuJour.length),
            note: coursEnCours ? "1 en cours" : prochainCours ? `Prochain à ${prochainCours.debut}` : "Aucun cours en cours",
            tone: "accent",
        },
        {
            icon: Clock, label: "Heures cette semaine", valeur: heuresTxt,
            note: `${emploi.length} créneau${emploi.length > 1 ? "x" : ""}`, tone: "info",
        },
        {
            icon: Activity, label: "Attention moyenne",
            valeur: attention == null ? "—" : `${attention} %`,
            note: attention == null
                ? EN_ATTENTE_IA
                : tendance == null
                    ? "Pas de comparaison disponible"
                    : `${tendance > 0 ? "+" : ""}${tendance} pts vs semaine passée`,
            tone: "ok", trend: tendance != null && tendance > 0,
        },
        {
            icon: GraduationCap, label: "Classes suivies", valeur: String(classes.length),
            note: "cette année", tone: "violet",
        },
    ];

    const pageActive = NAV.find((n) => n.key === page);

    return (
        <div className="ens-layout">
            <aside className="ens-rail">
                <div className="ens-logo">S</div>
                <nav className="ens-rail-nav" aria-label="Navigation enseignant">
                    {NAV.map(({ key, label, icon: Icon }) => (
                        <button
                            key={key}
                            className={`ens-rail-btn ${page === key ? "active" : ""}`}
                            onClick={() => setPage(key)}
                            data-label={label}
                            aria-label={label}
                            aria-current={page === key ? "page" : undefined}
                        >
                            <Icon size={20} />
                        </button>
                    ))}
                </nav>
                <button className="ens-rail-btn ens-rail-out" onClick={logout} data-label="Déconnexion" aria-label="Déconnexion">
                    <LogOut size={20} />
                </button>
            </aside>

            <div className="ens-content">
                <header className="ens-header">
                    <div>
                        <div className="ens-title-row">
                            <h1>Bonjour, {prenom}</h1>
                            <span className="ens-role">Enseignant</span>
                        </div>
                        <p>{dateJour} · {institut}</p>
                    </div>
                    <div className="ens-header-right">
                        <button className="ens-bell" aria-label="Notifications" onClick={() => setNotifCount(0)}>
                            <Bell size={18} />
                            {notifCount > 0 && <span className="ens-badge">{notifCount}</span>}
                        </button>
                        <div className="ens-avatar">{prenom.charAt(0).toUpperCase()}</div>
                    </div>
                </header>

                {page === "overview" && (
                    <main className="ens-main">
                        {/* KPI */}
                        <section className="ens-kpis">
                            {KPIS.map(({ icon: Icon, label, valeur, note, tone, trend }) => (
                                <article className={`ens-card ens-kpi tone-${tone}`} key={label}>
                                    <div className="ens-kpi-top">
                                        <span className="ens-kpi-icon"><Icon size={18} /></span>
                                        {trend && <span className="ens-trend"><TrendingUp size={13} /> +{tendance}</span>}
                                    </div>
                                    <strong className="ens-kpi-val">{valeur}</strong>
                                    <span className="ens-kpi-label">{label}</span>
                                    <span className="ens-kpi-note">{note}</span>
                                </article>
                            ))}
                        </section>

                        {/* Dernière séance + attention par classe */}
                        <section className="ens-row">
                            {seance ? (
                                <article className="ens-card ens-live">
                                    <div className="ens-card-head">
                                        <div>
                                            <h2>Dernière séance · {seance.matiere}</h2>
                                            <span className="ens-sub">
                                                {seance.classe} · Salle {seance.salle} · {seance.date}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="ens-live-body">
                                        <div className="ens-live-score">
                                            <strong>
                                                {seance.attention ?? "—"}
                                                {seance.attention != null && <small>%</small>}
                                            </strong>
                                            <span>{seance.attention == null ? EN_ATTENTE_IA : "attention moyenne"}</span>
                                        </div>
                                        {seance.courbe?.length > 1 && <Sparkline data={seance.courbe} />}
                                    </div>
                                    <ul className="ens-sensors">
                                        {CAPTEURS_META.map(({ key, icon: Icon, label, unit }) => (
                                            <li key={key} className={`st-${capteurs.statuts?.[key] ?? "ok"}`}>
                                                <Icon size={16} />
                                                <span>{label}</span>
                                                <strong>{fmt(capteurs[key], unit)}</strong>
                                            </li>
                                        ))}
                                    </ul>
                                </article>
                            ) : (
                                <article className="ens-card ens-live-empty">
                                    <CalendarX size={32} />
                                    <h2>Aucune séance analysée</h2>
                                    <p>Les résultats de votre dernière séance apparaîtront ici.</p>
                                </article>
                            )}

                            <article className="ens-card ens-classes">
                                <div className="ens-card-head"><h2>Attention par classe</h2></div>
                                {classesAtt.length === 0 && (
                                    <p className="ens-sub">{EN_ATTENTE_IA}</p>
                                )}
                                {classesAtt.map(({ nom, attention: val }) => (
                                    <div className="ens-bar-row" key={nom}>
                                        <span>{nom}</span>
                                        <div className="ens-bar">
                                            <i className={`lv-${level(val)}`} style={{ width: `${val}%` }} />
                                        </div>
                                        <strong>{val}%</strong>
                                    </div>
                                ))}
                                <div className="ens-legend">
                                    <span><i className="lv-high" />≥ 75 %</span>
                                    <span><i className="lv-mid" />70–74 %</span>
                                    <span><i className="lv-low" />&lt; 70 %</span>
                                </div>
                            </article>
                        </section>

                        {/* Répartition + alertes */}
                        <section className="ens-row ens-row--even">
                            <article className="ens-card">
                                <div className="ens-card-head"><h2>Répartition (dernière séance)</h2></div>
                                {!repart ? (
                                    <p className="ens-sub">{EN_ATTENTE_IA}</p>
                                ) : (
                                    <div className="ens-donut-wrap">
                                        <div
                                            className="ens-donut"
                                            style={{ "--a": repart.attentif, "--b": repart.attentif + repart.distrait }}
                                            role="img"
                                            aria-label={`Attentifs ${repart.attentif} %, distraits ${repart.distrait} %, somnolents ${repart.somnolent} %`}
                                        >
                                            <span>{repart.attentif}%</span>
                                        </div>
                                        <ul className="ens-donut-legend">
                                            <li><i className="d-ok" />Attentif <strong>{repart.attentif}%</strong></li>
                                            <li><i className="d-mid" />Distrait <strong>{repart.distrait}%</strong></li>
                                            <li><i className="d-low" />Somnolent <strong>{repart.somnolent}%</strong></li>
                                        </ul>
                                    </div>
                                )}
                            </article>

                            <article className="ens-card">
                                <div className="ens-card-head"><h2>Alertes</h2></div>
                                {alertes.length === 0 && <p className="ens-sub">Aucune alerte.</p>}
                                <ul className="ens-alerts">
                                    {alertes.map((a) => (
                                        <li key={a.id} className={`al-${a.tone}`}>
                                            <span>{a.texte}</span>
                                            <time>{a.heure}</time>
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        </section>

                        {/* Cours du jour */}
                        <article className="ens-card">
                            <div className="ens-card-head"><h2>Cours du jour</h2></div>
                            {coursDuJour.length === 0 ? (
                                <p className="ens-sub">Aucun cours prévu aujourd'hui.</p>
                            ) : (
                                <div className="ens-table-wrap">
                                    <table className="ens-table">
                                        <thead>
                                            <tr><th>Horaire</th><th>Matière</th><th>Classe</th><th>Salle</th><th>État</th></tr>
                                        </thead>
                                        <tbody>
                                            {coursDuJour.map((c) => (
                                                <tr key={c.id} className={c.etat === "En cours" ? "is-live" : ""}>
                                                    <td className="mono">{c.heure}</td>
                                                    <td className="strong">{c.matiere}</td>
                                                    <td>{c.classe}</td>
                                                    <td>{c.salle}</td>
                                                    <td>
                                                        <span className={`ens-pill ${pillClass(c.etat)}`}>
                                                            {c.etat === "En cours" && <i className="ens-dot" />}{c.etat}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </article>
                    </main>
                )}

                {page === "emploi" && (
                    <main className="ens-main"><EmploiDuTemps /></main>
                )}

                {page === "classes" && (
                    <main className="ens-main"><MesClasses /></main>
                )}

                {page === "historique" && (
                    <main className="ens-main"><Historique /></main>
                )}

                {page === "messages" && (
                    <main className="ens-main">
                        <article className="ens-card ens-empty">
                            <h2>{pageActive.label}</h2>
                            <p>Cette page sera ajoutée ici.</p>
                        </article>
                    </main>
                )}
            </div>
        </div>
    );
}