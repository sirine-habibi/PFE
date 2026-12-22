import React, { useState, useEffect, useRef } from "react";

import GestionEnseignants from "./GestionEnseignants";
import GestionSalles from "./GestionSalles";
import GestionCameras from "./GestionCamera";
import GestionEmploi from "./GestionEmploi";
import VueGlobale from "./VueGlobale";
import GestionResponsable from "./GestionResponsable";
import GestionClasses from "./GestionClasses";
import GestionEtudiants from "./GestionEtudiants";
import GestionReclamations from "./GestionReclamations";
import GestionDepartements from "./GestionDepartements";

import { SocketProvider, useSocketContext } from "../../context/SocketContext";
import GestionReclamationsInternes from "./GestionReclamationsInternes";
import WelcomeScreen from "../../component/WelcomeScreen";
import SupervisionIA from "./SupervisionIA";
import GestionPresences from "./GestionPresences";

import {
  FaVideo, FaChartPie, FaUserTie, FaCalendarAlt,
  FaUserShield, FaSignOutAlt, FaUniversity, FaDoorOpen,
  FaExclamationTriangle, FaChalkboard, FaUserGraduate,
  FaBell, FaBuilding, FaSearch, FaBars, FaTimes,
  FaInbox, FaChevronRight, FaBrain, FaClipboardCheck
} from "react-icons/fa";

import { AnimatePresence, motion } from "framer-motion";
import "./AdminDashboard.css";

import useNotifications, { logoutKeepNotifications } from "../../notifications/useNotifications";
import NotificationBell from "../../notifications/NotificationBell";
import NotificationsPage from "../../notifications/NotificationsPage";

// Page à ouvrir selon le type de notification
const pageForType = (type) =>
  ({ reclamation: "reclamations_internes", etudiant: "etudiants" }[type] || "overview");

/* ============================================================
   MENU
   ============================================================ */

const menuGroups = [
  {
    label: "Tableau de bord",
    items: ["overview"]
  },
  {
    label: "Intelligence artificielle",
    items: ["supervision_ia"]
  },
  {
    label: "Structure",
    items: ["departements", "classes", "salles"]
  },
  {
    label: "Personnes",
    items: ["enseignants", "responsables", "etudiants"]
  },
  {
    label: "Outils",
    items: ["cameras", "emploi"]
  },
  {
    label: "Suivi pédagogique",
    items: ["presences"]
  },
  {
    label: "Gestion",
    items: ["reclamations", "reclamations_internes"]
  }
];

/* ============================================================
   TITRES
   ============================================================ */

const titles = {
  overview: "Vue globale",
  notifications: "Notifications",
  departements: "Départements",
  enseignants: "Enseignants",
  cameras: "Caméras",
  salles: "Salles",
  emploi: "Emploi du temps",
  responsables: "Responsables",
  classes: "Classes",
  etudiants: "Étudiants",
  reclamations: "Réclamations",
  reclamations_internes: "Réclamations reçues",
  supervision_ia: "Supervision IA",
  presences: "Gestion des présences",
};

const subtitles = {
  overview: "Tableau de bord général",
  notifications: "Historique de toutes vos notifications",
  departements: "Gestion des départements",
  enseignants: "Gestion du corps enseignant",
  cameras: "Surveillance et sécurité",
  salles: "Gestion des espaces",
  emploi: "Planning & horaires",
  responsables: "Administration",
  classes: "Gestion pédagogique",
  etudiants: "Suivi des étudiants",
  reclamations: "Tickets & demandes",
  reclamations_internes: "Messages internes",
  supervision_ia: "Suivi visuel de l’attention des séances",
  presences: "Suivi des présences et des retards des étudiants",
};

/* ============================================================
   ICÔNES
   ============================================================ */

const icons = {
  overview: <FaChartPie />,
  notifications: <FaBell />,
  departements: <FaBuilding />,
  enseignants: <FaUserTie />,
  cameras: <FaVideo />,
  salles: <FaDoorOpen />,
  emploi: <FaCalendarAlt />,
  responsables: <FaUserShield />,
  classes: <FaChalkboard />,
  etudiants: <FaUserGraduate />,
  reclamations: <FaExclamationTriangle />,
  reclamations_internes: <FaInbox />,
  supervision_ia: <FaBrain />,
  presences: <FaClipboardCheck />,
};

/* ============================================================
   INK & SIGNAL — COULEUR UNIQUE POUR LES ACTIONS
   ============================================================ */

const iconColors = {
  overview: "#3B66E0",
  notifications: "#3B66E0",
  departements: "#3B66E0",
  enseignants: "#3B66E0",
  cameras: "#3B66E0",
  salles: "#3B66E0",
  emploi: "#3B66E0",
  responsables: "#3B66E0",
  classes: "#3B66E0",
  etudiants: "#3B66E0",
  reclamations: "#3B66E0",
  reclamations_internes: "#3B66E0",
  supervision_ia: "#3B66E0",
  presences: "#3B66E0",
};

/* ============================================================
   ADMIN DASHBOARD CONTENT
   ============================================================ */

function AdminDashboardContent() {
  const [activePage, setActivePage] = useState("overview");
  const [isLoading, setIsLoading] = useState(false);

  // Notifications reçues en temps réel (contexte socket)
  const { notifications: liveNotifs = [] } = useSocketContext();

  // Historique persistant (reste après F5)
  const { notifications, unreadCount, addNotification, markAsRead, markAllAsRead } =
    useNotifications("admin");

  // Copie chaque nouvelle notification reçue dans l'historique
  const seenIds = useRef(new Set());
  useEffect(() => {
    liveNotifs.forEach((n) => {
      if (seenIds.current.has(n.id)) return;
      seenIds.current.add(n.id);
      addNotification({
        type: n.type,
        page: pageForType(n.type),
        titre: n.title,
        message: n.message,
      });
    });
  }, [liveNotifs, addNotification]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [currentTime, setCurrentTime] = useState(new Date());

  const [showWelcome, setShowWelcome] = useState(
    sessionStorage.getItem("showWelcome") === "true"
  );

  const institutNom =
    localStorage.getItem("institutNom") || "Mon Institut";

  /* AUTHENTIFICATION */
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      window.location.href = "/login";
    }
  }, []);

  /* HORLOGE */
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  /* DATE ET HEURE */
  const formattedTime = currentTime.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  const formattedDate = currentTime.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });

  /* CHANGEMENT DE PAGE */
  const changePage = (key) => {
    if (key === activePage) return;

    setSidebarOpen(false);
    setIsLoading(true);

    setTimeout(() => {
      setActivePage(key);
      setIsLoading(false);
    }, 250);
  };

  const openNotification = (n) => {
    markAsRead(n.id);
    changePage(n.page || "overview");
  };

  /* DÉCONNEXION */
  const handleLogout = () => {
    if (window.confirm("Voulez-vous vraiment vous déconnecter ?")) {
      logoutKeepNotifications();
      window.location.href = "/login";
    }
  };

  /* CONTENU DES PAGES */
  const renderContent = () => {
    switch (activePage) {
      case "overview":
        return <VueGlobale onNavigate={changePage} />;

      case "departements":
        return <GestionDepartements />;

      case "enseignants":
        return <GestionEnseignants />;

      case "cameras":
        return <GestionCameras />;

      case "salles":
        return <GestionSalles />;

      case "emploi":
        return <GestionEmploi />;

      case "responsables":
        return <GestionResponsable />;

      case "classes":
        return <GestionClasses />;

      case "etudiants":
        return <GestionEtudiants />;

      case "reclamations":
        return <GestionReclamations />;

      case "reclamations_internes":
        return <GestionReclamationsInternes />;

      case "supervision_ia":
        return <SupervisionIA />;

      case "presences":
        return <GestionPresences />;

      case "notifications":
        return (
          <NotificationsPage
            notifications={notifications}
            onOpen={openNotification}
            onReadAll={markAllAsRead}
          />
        );

      default:
        return <VueGlobale />;
    }
  };

  const activeColor = iconColors[activePage];

  /* ÉCRAN DE BIENVENUE */
  if (showWelcome) {
    return (
      <WelcomeScreen
        nom={localStorage.getItem("nom")}
        prenom={localStorage.getItem("prenom")}
        institutNom={localStorage.getItem("institutNom")}
        institutLogo={localStorage.getItem("institutLogo")}
        role={localStorage.getItem("role")}
        onFinish={() => {
          sessionStorage.removeItem("showWelcome");
          setShowWelcome(false);
        }}
      />
    );
  }

  return (
    <div className="layout">

      {/* =====================================================
          OVERLAY MOBILE
      ===================================================== */}

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* =====================================================
          SIDEBAR
      ===================================================== */}

      <aside
        className={`sidebar ${sidebarCollapsed ? "collapsed" : ""
          } ${sidebarOpen ? "mobile-open" : ""}`}
      >

        {/* LOGO */}

        <div className="sb-logo">

          <div className="sb-logo-icon">
            <FaUniversity />
          </div>

          {!sidebarCollapsed && (
            <div className="sb-logo-text">
              <span className="sb-logo-name">EduAdmin</span>
              <span className="sb-logo-sub">{institutNom}</span>
            </div>
          )}

          <button
            className="sb-collapse-btn"
            onClick={() =>
              setSidebarCollapsed(!sidebarCollapsed)
            }
            title={sidebarCollapsed ? "Agrandir" : "Réduire"}
          >
            <motion.span
              animate={{ rotate: sidebarCollapsed ? 0 : 180 }}
              transition={{ duration: 0.3 }}
              style={{
                display: "flex",
                alignItems: "center"
              }}
            >
              <FaChevronRight size={10} />
            </motion.span>
          </button>
        </div>

        {/* NAVIGATION */}

        <nav className="sb-nav">

          {menuGroups.map((group) => (
            <div key={group.label} className="sb-group">

              {!sidebarCollapsed && (
                <p className="sb-group-label">
                  {group.label}
                </p>
              )}

              {group.items.map((key) => {
                const isActive = activePage === key;
                const color = iconColors[key];

                return (
                  <motion.button
                    key={key}
                    className={`sb-item ${isActive ? "sb-item--active" : ""
                      }`}
                    onClick={() => changePage(key)}
                    style={
                      isActive
                        ? {
                          "--item-color": color,
                          background: `${color}18`,
                          borderColor: `${color}40`,
                        }
                        : {
                          "--item-color": color
                        }
                    }
                    whileHover={{
                      x: sidebarCollapsed ? 0 : 4
                    }}
                    whileTap={{ scale: 0.97 }}
                    title={
                      sidebarCollapsed ? titles[key] : ""
                    }
                  >
                    <span
                      className="sb-item-icon"
                      style={
                        isActive
                          ? {
                            background: color,
                            color: "#FFFFFF",
                            boxShadow: "none",
                          }
                          : {
                            color
                          }
                      }
                    >
                      {icons[key]}
                    </span>

                    {!sidebarCollapsed && (
                      <>
                        <span className="sb-item-label">
                          {titles[key]}
                        </span>

                        {isActive && (
                          <motion.span
                            className="sb-item-pip"
                            layoutId="pip"
                            style={{ background: color }}
                            transition={{
                              type: "spring",
                              stiffness: 500,
                              damping: 35
                            }}
                          />
                        )}
                      </>
                    )}

                    {sidebarCollapsed && isActive && (
                      <span
                        className="sb-item-bar"
                        style={{ background: color }}
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* FOOTER */}

        <div className="sb-footer">

          <div className="sb-user">
            <div className="sb-avatar">AD</div>

            {!sidebarCollapsed && (
              <div className="sb-user-info">
                <span className="sb-user-name">
                  Administrateur
                </span>

                <span className="sb-user-role">

                </span>
              </div>
            )}
          </div>

          <button
            className="sb-logout"
            onClick={handleLogout}
            title="Déconnexion"
          >
            <FaSignOutAlt />
          </button>
        </div>
      </aside>

      {/* =====================================================
          MAIN
      ===================================================== */}

      <div
        className={`main ${sidebarCollapsed ? "main-collapsed" : ""
          }`}
      >

        {/* =================================================
            TOPBAR
        ================================================= */}

        <header className="topbar">

          <div className="tb-left">

            <button
              className="tb-hamburger"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <FaBars />
            </button>

            <div className="tb-breadcrumb">
              <span className="tb-bc-root">
                Dashboard
              </span>

              <FaChevronRight
                size={9}
                className="tb-bc-sep"
              />

              <span className="tb-bc-page">
                {titles[activePage]}
              </span>
            </div>
          </div>

          {/* RECHERCHE */}

          <div className="tb-search">
            <FaSearch className="tb-search-ico" />

            <input
              type="text"
              placeholder="Rechercher une ressource..."
              className="tb-search-inp"
            />

            <kbd className="tb-search-kbd">⌘K</kbd>
          </div>

          <div className="tb-right">

            {/* HORLOGE */}

            <div className="tb-clock">
              <span className="tb-clock-time">
                {formattedTime}
              </span>

              <span className="tb-clock-date">
                {formattedDate}
              </span>
            </div>

            <div className="tb-divider" />

            {/* NOTIFICATIONS */}

            <NotificationBell
              notifications={notifications}
              unreadCount={unreadCount}
              onOpen={openNotification}
              onReadAll={markAllAsRead}
              onSeeAll={() => changePage("notifications")}
            />

            <div className="tb-divider" />

            {/* UTILISATEUR */}

            <div className="tb-user-chip">

              <div className="tb-chip-avatar">
                AD
              </div>

              <div className="tb-chip-info">
                <span className="tb-chip-name">
                  Administrateur
                </span>

                <span className="tb-chip-role">

                </span>
              </div>
            </div>
          </div>
        </header>

        {/* =================================================
            PAGE HERO
        ================================================= */}

        <div className="page-hero">

          <div className="page-hero-bg" />

          <div className="page-hero-content">

            <motion.div
              className="page-hero-icon"
              key={activePage}
              initial={{
                scale: 0.7,
                rotate: -10
              }}
              animate={{
                scale: 1,
                rotate: 0
              }}
              transition={{
                type: "spring",
                stiffness: 400,
                damping: 25
              }}
            >
              {icons[activePage]}
            </motion.div>

            <div>
              <motion.h1
                className="page-hero-title"
                key={`title-${activePage}`}
                initial={{
                  opacity: 0,
                  y: 8
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}
                transition={{ delay: 0.05 }}
              >
                {titles[activePage]}
              </motion.h1>

              <motion.p
                className="page-hero-sub"
                key={`sub-${activePage}`}
                initial={{
                  opacity: 0,
                  y: 6
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}
                transition={{ delay: 0.1 }}
              >
                {subtitles[activePage]}
              </motion.p>
            </div>
          </div>

          <div className="page-hero-pills">
            <span className="pill pill--ghost">
              Dashboard
            </span>

            <FaChevronRight
              size={9}
              className="page-hero-separator"
            />

            <span className="pill pill--active">
              {titles[activePage]}
            </span>
          </div>
        </div>

        {/* =================================================
            CONTENT
        ================================================= */}

        <div className="content">

          {isLoading ? (
            <div className="loading-wrap">
              <div className="loading-spinner" />
              <p className="loading-label">
                Chargement…
              </p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{
                  opacity: 0,
                  y: 16
                }}
                animate={{
                  opacity: 1,
                  y: 0
                }}
                exit={{
                  opacity: 0,
                  y: -16
                }}
                transition={{
                  duration: 0.22,
                  ease: "easeOut"
                }}
                className="content-inner"
              >
                {renderContent()}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   ADMIN DASHBOARD
   ============================================================ */

function AdminDashboard() {
  return (
    <SocketProvider>
      <AdminDashboardContent />
    </SocketProvider>
  );
}

export default AdminDashboard;