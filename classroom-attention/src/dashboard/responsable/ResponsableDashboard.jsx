import React, { useState, useEffect } from "react";
import GestionSallesResponsable from "./GestionSallesResponsable";
import GestionClassesResponsable from "./GestionClassesResponsable";
import GestionEnseignantsResponsable from "./GestionEnseignantsResponsable";
import GestionEtudiantsResponsable from "./GestionEtudiantsResponsable";
import GestionEmploiResponsable from "./GestionEmploiResponsable";
import VueGlobaleResponsable from "./VueGlobaleResponsable";
import GestionReclamationsResponsable from "./GestionReclamationsResponsable";
import { SocketProvider, useSocketContext } from "../../context/SocketContext";
import WelcomeScreen from "../../component/WelcomeScreen";
import GestionPresencesResponsable from "./GestionPresencesResponsable";

import {
    FaChartPie,
    FaDoorOpen,
    FaLayerGroup,
    FaUserTie,
    FaUserGraduate,
    FaCalendarAlt,
    FaSignOutAlt,
    FaUniversity,
    FaExclamationTriangle,
    FaBell,
    FaCommentDots,
    FaInbox,
    FaSearch,
    FaTimes, FaLock, FaCog, FaUser, FaChevronDown, FaClipboardCheck,
    FaAngleDoubleLeft, FaAngleDoubleRight,
} from "react-icons/fa";

import "./ResponsableDashboard.css";

/* Regroupement d'affichage uniquement (la navigation reste basée sur activePage) */
const navGroups = [
    { label: "Pilotage", keys: ["overview"] },
    { label: "Gestion", keys: ["salles", "classes", "enseignants", "etudiants", "emploi"] },
    { label: "Suivi", keys: ["presences", "reclamations"] },
];

function ResponsableDashboardContent() {
    const [activePage, setActivePage] = useState("overview");
    const [currentTime, setCurrentTime] = useState(new Date());
    const { notifications, unreadCount, markAllRead } = useSocketContext();
    const [showNotifs, setShowNotifs] = useState(false);
    const [searchFocused, setSearchFocused] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const institutNom = localStorage.getItem("institutNom") || "Mon Institut";
    const departementNom = localStorage.getItem("departementNom") || "Mon Département";
    const prenom = localStorage.getItem("prenom") || "";
    const nom = localStorage.getItem("nom") || "";

    const [showWelcome, setShowWelcome] = useState(
        sessionStorage.getItem("showWelcome") === "true"
    );
    const [showProfile, setShowProfile] = useState(false);

    const [pwd, setPwd] = useState({ ancien: "", nouveau: "", confirmation: "" });
    const [pwdMessage, setPwdMessage] = useState("");
    const [notifEnabled, setNotifEnabled] = useState(
        localStorage.getItem("notifEnabled") !== "false"
    );

    const role = localStorage.getItem("role") || "";

    const institutLogo = localStorage.getItem("institutLogo");
    const [openSection, setOpenSection] = useState(null);
    const toggleSection = (key) => setOpenSection(openSection === key ? null : key);

    const [sidebarLogoError, setSidebarLogoError] = useState(false);
    const [modalLogoError, setModalLogoError] = useState(false);

    const [infos, setInfos] = useState({
        username: "",
        prenom: localStorage.getItem("prenom") || "",
        nom: localStorage.getItem("nom") || "",
        email: localStorage.getItem("email") || "",
        telephone: localStorage.getItem("telephone") || "",
    });
    const [infoMessage, setInfoMessage] = useState("");

    const API_URL = "http://localhost:3000";

    const handleInfoChange = (e) => setInfos({ ...infos, [e.target.name]: e.target.value });

    const handleSaveInfos = async (e) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/responsable/profil`, {
                method: "PUT",
                headers: authHeaders(),
                body: JSON.stringify(infos),
            });
            const data = await res.json();
            if (!res.ok) {
                setInfoMessage(data.message || "Erreur lors de l'enregistrement.");
                return;
            }
            setInfos({
                prenom: data.prenom || "",
                nom: data.nom || "",
                email: data.email || "",
                telephone: data.telephone || "",
            });
            ["prenom", "nom", "email", "telephone"].forEach((k) =>
                localStorage.setItem(k, data[k] ?? "")
            );
            setInfoMessage("Informations enregistrées.");
        } catch {
            setInfoMessage("Impossible de contacter le serveur.");
        }
    };

    useEffect(() => {
        const close = (e) => {
            if (!e.target.closest(".rc-notif-wrapper")) setShowNotifs(false);
        };
        document.addEventListener("click", close);
        return () => document.removeEventListener("click", close);
    }, []);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const close = (e) => {
            if (!e.target.closest(".rc-notif-wrapper")) setShowNotifs(false);
        };
        document.addEventListener("click", close);
        return () => document.removeEventListener("click", close);
    }, []);

    useEffect(() => {
        if (!showProfile) return;
        const onKey = (e) => {
            if (e.key === "Escape") {
                setShowProfile(false);
                setPwdMessage("");
                setInfoMessage("");
                setOpenSection(null);
            }
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [showProfile]);

    const handleLogout = () => {
        localStorage.clear();
        window.location.href = "/login";
    };

    const renderContent = () => {
        switch (activePage) {
            case "overview": return <VueGlobaleResponsable setActivePage={setActivePage} />;
            case "salles": return <GestionSallesResponsable />;
            case "classes": return <GestionClassesResponsable />;
            case "enseignants": return <GestionEnseignantsResponsable />;
            case "etudiants": return <GestionEtudiantsResponsable />;
            case "emploi": return <GestionEmploiResponsable />;
            case "presences": return <GestionPresencesResponsable />;
            case "reclamations": return <GestionReclamationsResponsable />;

            default: return <VueGlobaleResponsable setActivePage={setActivePage} />;
        }
    };

    const titles = {
        overview: "Vue globale",
        salles: "Salles",
        classes: "Classes",
        enseignants: "Enseignants",
        etudiants: "Étudiants",
        emploi: "Emploi du temps",
        reclamations: "Réclamations",
        presences: "Gestion des présences",
    };

    const subtitles = {
        overview: "Aperçu complet de votre département",
        salles: "Gérez vos salles et leurs disponibilités",
        classes: "Organisez vos classes et groupes",
        enseignants: "Gérez votre équipe pédagogique",
        etudiants: "Suivez vos étudiants inscrits",
        emploi: "Planifiez les emplois du temps",
        reclamations: "Traitez les réclamations reçues",
        presences: "Consultez les présences des étudiants de votre département",
    };

    const icons = {
        overview: <FaChartPie />,
        salles: <FaDoorOpen />,
        classes: <FaLayerGroup />,
        enseignants: <FaUserTie />,
        etudiants: <FaUserGraduate />,
        emploi: <FaCalendarAlt />,
        reclamations: <FaExclamationTriangle />,
        presences: <FaClipboardCheck />,
    };

    const formattedTime = currentTime.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
    });

    const formattedDate = currentTime.toLocaleDateString("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "short",
    });

    const authHeaders = () => ({
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token")}`, // adapte la clé du token
    });

    useEffect(() => {
        if (!showProfile) return;
        fetch(`${API_URL}/responsable/profil`, { headers: authHeaders() })
            .then((res) => res.json())
            .then((data) => {
                setInfos({
                    prenom: data.prenom || "",
                    nom: data.nom || "",
                    email: data.email || "",
                    telephone: data.telephone || "",
                });
            })
            .catch((err) => console.error("Erreur chargement profil", err));
    }, [showProfile]);

    if (showWelcome) {
        return (
            <WelcomeScreen
                nom={nom}
                prenom={prenom}
                institutNom={institutNom}
                institutLogo={localStorage.getItem('institutLogo')}
                role={localStorage.getItem("role")}
                onFinish={() => {
                    sessionStorage.removeItem("showWelcome");
                    setShowWelcome(false);
                }}
            />
        );
    }

    const userInitial = (infos.prenom || institutNom).charAt(0).toUpperCase();

    const handlePwdChange = (e) => setPwd({ ...pwd, [e.target.name]: e.target.value });

    const handleChangePassword = async (e) => {
        e.preventDefault();
        if (pwd.nouveau.length < 6) {
            setPwdMessage("Le mot de passe doit contenir au moins 6 caractères.");
            return;
        }
        if (pwd.nouveau !== pwd.confirmation) {
            setPwdMessage("Les mots de passe ne correspondent pas.");
            return;
        }
        try {
            const res = await fetch(`${API_URL}/responsable/mot-de-passe`, {
                method: "PUT",
                headers: authHeaders(),
                body: JSON.stringify({ ancien: pwd.ancien, nouveau: pwd.nouveau }),
            });
            const data = await res.json();
            if (!res.ok) {
                setPwdMessage(data.message || "Erreur lors du changement.");
                return;
            }
            setPwdMessage("Mot de passe modifié avec succès.");
            setPwd({ ancien: "", nouveau: "", confirmation: "" });
        } catch {
            setPwdMessage("Impossible de contacter le serveur.");
        }
    };

    const closeProfile = () => {
        setShowProfile(false);
        setPwdMessage("");
        setInfoMessage("");
        setOpenSection(null);
    };

    const fullName = `${infos.prenom} ${infos.nom}`.trim();

    return (
        <div className="rc-layout">
            <div className="rc-bg-grid"></div>

            {/* ============ SIDEBAR ============ */}
            <aside className={`rc-sidebar ${sidebarCollapsed ? "collapsed" : ""}`}>
                {/* Bouton réduire / agrandir */}
                <button
                    type="button"
                    className="rc-sidebar-toggle"
                    onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                    title={sidebarCollapsed ? "Agrandir le menu" : "Réduire le menu"}
                >
                    {sidebarCollapsed ? <FaAngleDoubleRight /> : <FaAngleDoubleLeft />}
                </button>
                <div className="rc-brand">
                    <div className="rc-brand-mark">
                        {institutLogo && !sidebarLogoError ? (
                            <img
                                src={institutLogo}
                                alt={institutNom}
                                onError={() => setSidebarLogoError(true)}
                            />
                        ) : (
                            <FaUniversity />
                        )}
                    </div>
                    <div className="rc-brand-text">
                        <span className="rc-brand-eyebrow">SmartClass</span>
                        <strong className="rc-brand-name">{institutNom}</strong>
                    </div>
                </div>

                <nav className="rc-nav">
                    {navGroups.map((group) => (
                        <div className="rc-nav-group" key={group.label}>
                            <span className="rc-nav-group-label">{group.label}</span>
                            {group.keys.map((key) => (
                                <button
                                    key={key}
                                    className={`rc-nav-item ${activePage === key ? "active" : ""}`}
                                    onClick={() => setActivePage(key)}
                                    title={titles[key]}
                                >
                                    <span className="rc-nav-icon">{icons[key]}</span>
                                    <span className="rc-nav-label">{titles[key]}</span>
                                    {key === "reclamations" && unreadCount > 0 && (
                                        <span className="rc-nav-dot"></span>
                                    )}
                                </button>
                            ))}
                        </div>
                    ))}
                </nav>

                <div className="rc-sidebar-bottom">
                    <button
                        className="rc-avatar-card"
                        onClick={() => setShowProfile(true)}
                        title="Mon compte"
                    >
                        <span className="rc-avatar-initial">{userInitial}</span>
                        <span className="rc-avatar-text">
                            <strong>{fullName || "Mon compte"}</strong>
                            <small>{role || "Responsable"}</small>
                        </span>
                    </button>

                    <button
                        className="rc-logout-btn"
                        onClick={handleLogout}
                        title="Déconnexion"
                    >
                        <FaSignOutAlt />
                        <span>Déconnexion</span>
                    </button>
                </div>
            </aside>

            {/* ============ MAIN ============ */}
            <main className="rc-main">
                {/* ============ TOPBAR ============ */}
                <header className="rc-topbar">
                    <div className="rc-topbar-left">
                        <div className="rc-crumbs">
                            <span>{departementNom}</span>
                            <span className="rc-crumb-sep">/</span>
                            <span className="rc-crumb-current">{titles[activePage]}</span>
                        </div>
                        <h1 className="rc-page-title">{titles[activePage]}</h1>
                        <p className="rc-page-subtitle">{subtitles[activePage]}</p>
                    </div>

                    <div className="rc-topbar-right">
                        <div className={`rc-search ${searchFocused ? "focused" : ""}`}>
                            <FaSearch className="rc-search-icon" />
                            <input
                                type="text"
                                placeholder="Rechercher..."
                                onFocus={() => setSearchFocused(true)}
                                onBlur={() => setSearchFocused(false)}
                            />
                            <kbd className="rc-search-kbd">⌘K</kbd>
                        </div>

                        <div className="rc-time-pill">
                            <span className="rc-time-dot"></span>
                            <span className="rc-time-text">{formattedTime}</span>
                            <span className="rc-time-sep">·</span>
                            <span className="rc-date-text">{formattedDate}</span>
                        </div>

                        <div className="rc-notif-wrapper">
                            <button
                                className={`rc-notif-btn ${unreadCount > 0 ? "has-unread" : ""}`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setShowNotifs(!showNotifs);
                                    if (!showNotifs) markAllRead();
                                }}
                            >
                                <FaBell />
                                {unreadCount > 0 && (
                                    <span className="rc-notif-badge">
                                        {unreadCount > 9 ? "9+" : unreadCount}
                                    </span>
                                )}
                            </button>

                            {showNotifs && (
                                <div className="rc-notif-panel">
                                    <div className="rc-notif-header">
                                        <div>
                                            <h3>Notifications</h3>
                                            <p>{notifications.length} au total</p>
                                        </div>
                                    </div>

                                    {notifications.length === 0 ? (
                                        <div className="rc-notif-empty">
                                            <div className="rc-notif-empty-icon">
                                                <FaBell />
                                            </div>
                                            <p>Tout est calme</p>
                                            <span>Aucune notification pour le moment</span>
                                        </div>
                                    ) : (
                                        <div className="rc-notif-list">
                                            {notifications.map((n) => (
                                                <div key={n.id} className={`rc-notif-item ${!n.lu ? "unread" : ""}`}>
                                                    <div className={`rc-notif-icon rc-notif-${n.type}`}>
                                                        {n.type === "message" && <FaCommentDots size={12} />}
                                                        {n.type === "etudiant" && <FaUserGraduate size={12} />}
                                                        {(n.type === "reclamation" || n.type === "reclamation_interne") && <FaInbox size={12} />}
                                                    </div>
                                                    <div className="rc-notif-body">
                                                        <p className="rc-notif-title">{n.title}</p>
                                                        <p className="rc-notif-msg">{n.message}</p>
                                                    </div>
                                                    {!n.lu && <span className="rc-notif-unread-dot"></span>}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* ============ CONTENU ============ */}
                <section className="rc-content">
                    <div className="rc-content-surface" key={activePage}>
                        {renderContent()}
                    </div>
                </section>
            </main>

            {/* ============ MODAL PROFIL ============ */}
            {showProfile && (
                <div className="rc-modal-overlay" onClick={closeProfile}>
                    <div className="rc-modal" onClick={(e) => e.stopPropagation()}>
                        <button className="rc-modal-close" onClick={closeProfile} title="Fermer">
                            <FaTimes />
                        </button>

                        {/* ----- Colonne gauche : profil ----- */}
                        <div className="rc-modal-left">
                            <div className="rc-institut-header">
                                {institutLogo && !modalLogoError ? (
                                    <img
                                        src={`http://localhost:3000/uploads/logos/${institutLogo}`}
                                        alt={institutNom}
                                        className="rc-modal-logo"
                                        onError={() => setModalLogoError(true)}
                                    />
                                ) : (
                                    <div className="rc-modal-logo rc-modal-logo-fallback">
                                        <FaUniversity />
                                    </div>
                                )}
                                <div className="rc-institut-info">
                                    <span className="rc-eyebrow">Institut</span>
                                    <h2 className="rc-modal-institut">{institutNom}</h2>
                                </div>
                            </div>

                            <div className="rc-modal-id">
                                <div className="rc-modal-user-avatar">{userInitial}</div>
                                <h3 className="rc-modal-username">
                                    {infos.prenom} {infos.nom}
                                </h3>
                                {infos.username && (
                                    <p className="rc-modal-login">@{infos.username}</p>
                                )}
                                <span className="rc-modal-role">
                                    {role || "Responsable"}
                                </span>
                            </div>

                            <div className="rc-modal-infos">
                                <div className="rc-profile-row">
                                    <span>Département</span>
                                    <strong>{departementNom}</strong>
                                </div>
                                <div className="rc-profile-row">
                                    <span>Institut</span>
                                    <strong>{institutNom}</strong>
                                </div>
                                {infos.email && (
                                    <div className="rc-profile-row">
                                        <span>Email</span>
                                        <strong>{infos.email}</strong>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* ----- Colonne droite : paramètres ----- */}
                        <div className="rc-modal-right">
                            <div className="rc-modal-head">
                                <span className="rc-eyebrow">Compte</span>
                                <h2 className="rc-modal-title"><FaCog /> Paramètres</h2>
                            </div>

                            <div className="rc-acc-list">
                                {/* Informations personnelles */}
                                <div className={`rc-acc ${openSection === "infos" ? "open" : ""}`}>
                                    <button type="button" className="rc-acc-head" onClick={() => toggleSection("infos")}>
                                        <span className="rc-acc-icon"><FaUser /></span>
                                        <span className="rc-acc-text">
                                            <strong>Informations personnelles</strong>
                                            <small>Nom, prénom, email, téléphone</small>
                                        </span>
                                        <FaChevronDown className="rc-acc-chevron" />
                                    </button>
                                    {openSection === "infos" && (
                                        <form className="rc-acc-body" onSubmit={handleSaveInfos}>
                                            <input type="text" name="prenom" placeholder="Prénom"
                                                value={infos.prenom} onChange={handleInfoChange} required />
                                            <input type="text" name="nom" placeholder="Nom"
                                                value={infos.nom} onChange={handleInfoChange} required />
                                            <input type="email" name="email" placeholder="Email"
                                                value={infos.email} onChange={handleInfoChange} />
                                            <input type="tel" name="telephone" placeholder="Téléphone"
                                                value={infos.telephone} onChange={handleInfoChange} />
                                            <button type="submit" className="rc-settings-btn">Enregistrer</button>
                                            {infoMessage && <p className="rc-settings-msg">{infoMessage}</p>}
                                        </form>
                                    )}
                                </div>

                                {/* Mot de passe */}
                                <div className={`rc-acc ${openSection === "password" ? "open" : ""}`}>
                                    <button type="button" className="rc-acc-head" onClick={() => toggleSection("password")}>
                                        <span className="rc-acc-icon"><FaLock /></span>
                                        <span className="rc-acc-text">
                                            <strong>Changer le mot de passe</strong>
                                            <small>Modifiez votre mot de passe de connexion</small>
                                        </span>
                                        <FaChevronDown className="rc-acc-chevron" />
                                    </button>
                                    {openSection === "password" && (
                                        <form className="rc-acc-body rc-settings-form" onSubmit={handleChangePassword}>
                                            <input type="password" name="ancien" placeholder="Ancien mot de passe"
                                                value={pwd.ancien} onChange={handlePwdChange} required />
                                            <input type="password" name="nouveau" placeholder="Nouveau mot de passe"
                                                value={pwd.nouveau} onChange={handlePwdChange} required />
                                            <input type="password" name="confirmation" placeholder="Confirmer le mot de passe"
                                                value={pwd.confirmation} onChange={handlePwdChange} required />
                                            <button type="submit" className="rc-settings-btn">Enregistrer</button>
                                            {pwdMessage && <p className="rc-settings-msg">{pwdMessage}</p>}
                                        </form>
                                    )}
                                </div>

                                {/* Notifications */}
                                <div className={`rc-acc ${openSection === "notifs" ? "open" : ""}`}>
                                    <button type="button" className="rc-acc-head" onClick={() => toggleSection("notifs")}>
                                        <span className="rc-acc-icon"><FaBell /></span>
                                        <span className="rc-acc-text">
                                            <strong>Notifications</strong>
                                            <small>Gérez vos alertes</small>
                                        </span>
                                        <FaChevronDown className="rc-acc-chevron" />
                                    </button>
                                    {openSection === "notifs" && (
                                        <div className="rc-acc-body">
                                            <label className="rc-settings-toggle">
                                                <span>Recevoir les notifications</span>
                                                <input
                                                    type="checkbox"
                                                    checked={notifEnabled}
                                                    onChange={(e) => {
                                                        setNotifEnabled(e.target.checked);
                                                        localStorage.setItem("notifEnabled", e.target.checked);
                                                    }}
                                                />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <button className="rc-modal-logout" onClick={handleLogout}>
                                <FaSignOutAlt /> Se déconnecter
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function ResponsableDashboard() {
    return (
        <SocketProvider>
            <ResponsableDashboardContent />
        </SocketProvider>
    );
}

export default ResponsableDashboard;