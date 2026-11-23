import { useState, useEffect } from "react";
import axios from "axios";
import {
    LayoutDashboard, CalendarDays, Users, History, MessageSquare,
    Bell, LogOut, Thermometer, Sun, Volume2, Clock,
    GraduationCap, Activity, TrendingUp, CalendarX, Send, X, Minus, Search, Circle, MessageCircle
} from "lucide-react";
import { useSocketContext } from "../../context/SocketContext";
import { createPortal } from "react-dom";
import "./EnseignantDashboard.css";
import EmploiDuTemps from "./EmploiDuTemps";
import MesClasses from "./MesClasses";
import Historique from "./Historique";
import GestionPresencesEnseignant from "./GestionPresencesEnseignant";

const API = "http://localhost:3000";

const NAV = [
    { key: "overview", label: "Vue d'ensemble", icon: LayoutDashboard },
    { key: "emploi", label: "Emploi du temps", icon: CalendarDays },
    { key: "classes", label: "Mes classes", icon: Users },
    { key: "historique", label: "Historique", icon: History },
    { key: "messages", label: "Messages", icon: MessageSquare },
    { key: "presences", label: "Gestion des présences", icon: CalendarX },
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
    const w = 480, h = 120, max = 100, min = 0;

    if (!data || data.length === 0) return null;

    const pts = data
        .filter(point => point.attention !== null)
        .map((point, i, arr) => {
            const x = arr.length > 1
                ? (i / (arr.length - 1)) * w
                : w / 2;

            const y = h - (point.attention / 100) * h;

            return `${x},${y}`;
        })
        .join(" ");

    return (
        <div className="ens-spark-wrap">
            <svg
                viewBox={`0 0 ${w} ${h}`}
                className="ens-spark"
                preserveAspectRatio="none"
                role="img"
                aria-label="Évolution de l'attention pendant la séance"
            >
                {[25, 50, 75].map(value => {
                    const y = h - (value / 100) * h;
                    return (
                        <line
                            key={value}
                            x1="0"
                            x2={w}
                            y1={y}
                            y2={y}
                            className="ens-spark-grid"
                        />
                    );
                })}

                <polyline
                    points={pts}
                    className="ens-spark-line"
                />
            </svg>

            <div className="ens-spark-labels">
                <span>{data[0]?.temps ?? "0s"}</span>
                <span>{data[data.length - 1]?.temps ?? ""}</span>
            </div>
        </div>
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

    const { socket, onlineUsers } = useSocketContext();

    const userId = Number(localStorage.getItem("userId"));
    const institutId = Number(localStorage.getItem("institutId"));

    const token = localStorage.getItem("token");

    const [personnel, setPersonnel] = useState([]);
    const [chatOuvert, setChatOuvert] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [minimized, setMinimized] = useState(false);
    const [searchFilter, setSearchFilter] = useState("");
    const [unreadCounts, setUnreadCounts] = useState({});

    // Rafraîchit l'état des cours chaque minute
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60000);
        return () => clearInterval(id);
    }, []);

    // Chargement de l'emploi du temps, des classes et des données IA / IoT

    useEffect(() => {
        const headers = {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        };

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

        const chargerDashboard = () => {
            axios.get(`${API}/enseignant/dashboard`, { headers })
                .then((r) => setDash(r.data || null))
                .catch((err) => console.error("Erreur dashboard :", err));
        };

        chargerDashboard();

        const intervalleDashboard = setInterval(chargerDashboard, 10000);

        return () => clearInterval(intervalleDashboard);
    }, []);


    // Valeurs issues de la base (toutes optionnelles)
    const seance = dash?.derniereSeance ?? null;
    const attention = dash?.attention ?? null;
    const repart = seance?.repartition ?? null;
    const classesAtt = dash?.classes ?? [];
    const alertes = dash?.alertes ?? [];
    const capteurs = seance?.capteurs ?? {};
    const conclusion = seance?.conclusionGlobale ?? null;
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

    // Charger les administrateurs et les responsables
    useEffect(() => {
        const headers = { Authorization: `Bearer ${token}` };

        Promise.all([
            axios.get(`${API}/users/admins`, { headers }),
            axios.get(`${API}/users/responsables?institutId=${institutId}`, { headers }),
        ])
            .then(([admins, responsables]) => {
                const listeAdmins = (admins.data || []).map(u => ({
                    ...u,
                    roleChat: "Administrateur",
                }));

                const listeResponsables = (responsables.data || []).map(u => ({
                    ...u,
                    roleChat: "Responsable",
                }));

                setPersonnel(
                    [...listeAdmins, ...listeResponsables]
                        .filter(u => Number(u.id) !== userId)
                );
            })
            .catch(err => console.error("Erreur chargement contacts :", err));
    }, []);

    // Déclarer l'enseignant en ligne
    useEffect(() => {
        if (!socket || !userId) return;

        socket.emit("user_online", { userId, institutId });

        const recevoirListe = ({ users }) => {
            // La liste onlineUsers du contexte reste la source principale
            console.log("Utilisateurs connectés :", users);
        };

        socket.on("online_list", recevoirListe);

        return () => {
            socket.off("online_list", recevoirListe);
        };
    }, [socket, userId, institutId]);

    // Charger une conversation
    const ouvrirChat = async (user) => {
        setChatOuvert(user);
        setMinimized(false);
        setMessages([]);

        setUnreadCounts(prev => ({
            ...prev,
            [user.id]: 0,
        }));

        try {
            const res = await axios.get(
                `${API}/messages/conversation/${userId}/${user.id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setMessages(Array.isArray(res.data) ? res.data : []);

            await axios.post(
                `${API}/messages/read/${user.id}/${userId}`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
        } catch (err) {
            console.error("Erreur chargement conversation :", err);
        }
    };

    // Envoyer un message
    const envoyerMessage = () => {
        if (!newMessage.trim() || !chatOuvert || !socket) return;

        socket.emit("send_message", {
            senderId: userId,
            receiverId: Number(chatOuvert.id),
            contenu: newMessage.trim(),
        });

        setNewMessage("");
    };

    // Réception des messages
    useEffect(() => {
        if (!socket) return;

        const recevoirMessage = async (msg) => {
            const senderId = Number(msg.senderId);
            const receiverId = Number(msg.receiverId);

            if (chatOuvert && senderId === Number(chatOuvert.id)) {
                setMessages(prev => [...prev, msg]);

                try {
                    await axios.post(
                        `${API}/messages/read/${senderId}/${userId}`,
                        {},
                        { headers: { Authorization: `Bearer ${token}` } }
                    );
                } catch (err) {
                    console.error(err);
                }
            } else if (receiverId === userId) {
                setUnreadCounts(prev => ({
                    ...prev,
                    [senderId]: (prev[senderId] || 0) + 1,
                }));
            }
        };

        const confirmerEnvoi = (msg) => {
            setMessages(prev => {
                if (prev.some(m => m.id === msg.id)) return prev;
                return [...prev, msg];
            });
        };

        socket.on("receive_message", recevoirMessage);
        socket.on("message_sent", confirmerEnvoi);

        return () => {
            socket.off("receive_message", recevoirMessage);
            socket.off("message_sent", confirmerEnvoi);
        };
    }, [socket, chatOuvert, userId, token]);

    const contactsFiltres = personnel.filter(u => {
        const nom = `${u.prenom || ""} ${u.nom || ""} ${u.email || ""}`.toLowerCase();
        return nom.includes(searchFilter.toLowerCase());
    });

    const estEnLigne = (id) => {
        if (Array.isArray(onlineUsers)) return onlineUsers.includes(Number(id));
        return false;
    };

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
                                        {seance.courbe?.length > 0 && <Sparkline data={seance.courbe} />}
                                    </div>
                                    <ul className="ens-sensors">
                                        {CAPTEURS_META.map(({ key, icon: Icon, label, unit }) => (
                                            <li key={key} className={`st-${capteurs.statuts?.[key] ?? "ok"}`}>
                                                <Icon size={16} />
                                                <span>{label}</span>
                                                <strong>{fmt(capteurs[key], unit)}</strong>
                                            </li>
                                        ))}
                                        {conclusion && (
                                            <div className={`ens-conclusion niveau-${conclusion.niveau.toLowerCase()}`}>
                                                <h3>Conclusion globale de la classe</h3>

                                                <strong>{conclusion.niveau}</strong>
                                                <p>{conclusion.message}</p>

                                                {conclusion.facteursPossibles?.length > 0 ? (
                                                    <div>
                                                        <span>Facteurs environnementaux possibles :</span>
                                                        <ul>
                                                            {conclusion.facteursPossibles.map((facteur, index) => (
                                                                <li key={index}>{facteur}</li>
                                                            ))}
                                                        </ul>
                                                    </div>
                                                ) : (
                                                    <p>Aucun facteur environnemental hors seuil détecté.</p>
                                                )}
                                            </div>
                                        )}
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

                                {classesAtt.map(({ nom, attention: val }) => {
                                    const disponible = val !== null && val !== undefined;

                                    return (
                                        <div className="ens-bar-row" key={nom}>
                                            <span>{nom}</span>

                                            <div className="ens-bar">
                                                {disponible && (
                                                    <i
                                                        className={`lv-${level(val)}`}
                                                        style={{
                                                            width: `${Math.max(0, Math.min(100, val))}%`
                                                        }}
                                                    />
                                                )}
                                            </div>

                                            <strong>{disponible ? `${val}%` : "N/D"}</strong>
                                        </div>
                                    );
                                })}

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
                                            style={{
                                                "--a": repart.attentif,
                                                "--b": repart.attentif + repart.distrait,
                                                "--c": repart.attentif + repart.distrait + repart.somnolent
                                            }}
                                            role="img"
                                            aria-label={`Attentif ${repart.attentif} %, distrait ${repart.distrait} %, somnolent ${repart.somnolent} %, indéterminé ${repart.indetermine} %`}
                                        >
                                            <span>{repart.attentif}%</span>
                                        </div>

                                        <ul className="ens-donut-legend">
                                            <li><i className="d-ok" />Attentif <strong>{repart.attentif}%</strong></li>
                                            <li><i className="d-mid" />Distrait <strong>{repart.distrait}%</strong></li>
                                            <li><i className="d-low" />Somnolent <strong>{repart.somnolent}%</strong></li>
                                            <li><i className="d-unknown" />Indéterminé <strong>{repart.indetermine}%</strong></li>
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
                        <section className="ens-card ens-chat-page">
                            <div className="ens-chat-heading">
                                <div>
                                    <h2>Messagerie</h2>
                                    <p>Contactez les administrateurs et les responsables.</p>
                                </div>
                                <MessageCircle size={25} />
                            </div>

                            <div className="ens-chat-search">
                                <Search size={17} />
                                <input
                                    value={searchFilter}
                                    onChange={e => setSearchFilter(e.target.value)}
                                    placeholder="Rechercher un contact..."
                                />
                            </div>

                            <div className="ens-chat-contacts">
                                {contactsFiltres.map(user => (
                                    <button
                                        key={user.id}
                                        className={`ens-contact ${chatOuvert?.id === user.id ? "selected" : ""}`}
                                        onClick={() => ouvrirChat(user)}
                                    >
                                        <div className="ens-contact-avatar">
                                            {(user.prenom || user.nom || "?").charAt(0).toUpperCase()}
                                        </div>

                                        <div className="ens-contact-info">
                                            <strong>{user.prenom} {user.nom}</strong>
                                            <span>{user.roleChat}</span>
                                            <small>{user.email || user.emailPersonnel || ""}</small>
                                        </div>

                                        <span className={`ens-online-dot ${estEnLigne(user.id) ? "online" : ""}`} />

                                        {unreadCounts[user.id] > 0 && (
                                            <span className="ens-unread">
                                                {unreadCounts[user.id]}
                                            </span>
                                        )}
                                    </button>
                                ))}

                                {contactsFiltres.length === 0 && (
                                    <p className="ens-sub">Aucun contact trouvé.</p>
                                )}
                            </div>
                        </section>
                    </main>
                )}
                {page === "presences" && (
                    <main className="ens-main">
                        <GestionPresencesEnseignant />
                    </main>
                )}
            </div>
            {chatOuvert && createPortal(
                <div className={`ens-chat-window ${minimized ? "minimized" : ""}`}>
                    <header className="ens-chat-window-header">
                        <div>
                            <strong>{chatOuvert.prenom} {chatOuvert.nom}</strong>
                            <small>{chatOuvert.roleChat}</small>
                        </div>

                        <div>
                            <button onClick={() => setMinimized(!minimized)}>
                                <Minus size={17} />
                            </button>
                            <button onClick={() => setChatOuvert(null)}>
                                <X size={17} />
                            </button>
                        </div>
                    </header>

                    {!minimized && (
                        <>
                            <div className="ens-chat-messages">
                                {messages.map((msg, index) => {
                                    const moi = Number(msg.senderId) === userId;

                                    return (
                                        <div
                                            key={msg.id || index}
                                            className={`ens-message ${moi ? "mine" : "theirs"}`}
                                        >
                                            <p>{msg.contenu}</p>
                                            <small>
                                                {msg.createdAt
                                                    ? new Date(msg.createdAt).toLocaleTimeString("fr-FR", {
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })
                                                    : ""}
                                            </small>
                                        </div>
                                    );
                                })}

                                {messages.length === 0 && (
                                    <p className="ens-chat-empty">Commencez votre conversation.</p>
                                )}
                            </div>

                            <form
                                className="ens-chat-input"
                                onSubmit={e => {
                                    e.preventDefault();
                                    envoyerMessage();
                                }}
                            >
                                <input
                                    value={newMessage}
                                    onChange={e => setNewMessage(e.target.value)}
                                    placeholder="Écrire un message..."
                                />
                                <button type="submit" disabled={!newMessage.trim()}>
                                    <Send size={18} />
                                </button>
                            </form>
                        </>
                    )}
                </div>,
                document.body
            )}
        </div>
    );
}