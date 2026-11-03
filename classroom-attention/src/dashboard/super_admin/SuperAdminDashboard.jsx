import React, { useState, useEffect } from "react";
import {
  Globe,
  School,
  Users,
  Settings,
  LogOut,
  Bell,
  Search,
  Crown,
  AlertTriangle,
  Cpu, Link2, Archive, Rocket
} from "lucide-react";
import "./SuperAdminDashboard.css";
import VueGlobaleSuper from "./VueGlobaleSuper";
import GestionInstituts from "./GestionInstituts";
import GestionAdmins from "./GestionAdmins";
import GestionReclamationsSuper from "./GestionReclamationsSuper";
import GestionDevicesIoT from "./GestionDevicesIoT";
import GestionAffectationDevices from "./GestionAffectationDevices";
import GestionDevicesArchives from "./GestionDevicesArchives";
import GestionFirmwareOTA from "./GestionFirmwareOTA";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import io from "socket.io-client";
import { getCapteursSocket } from "../../utils/capteursSocket"; // ⚠️ adapte le chemin si besoin

const API = "http://localhost:3000";

// Socket "racine" existant : réclamations
const socket = io(API);

const SuperAdminDashboard = () => {
  const navigate = useNavigate();

  const [activePage, setActivePage] = useState("overview");
  const [searchTerm, setSearchTerm] = useState("");
  const [newNotifications, setNewNotifications] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [stats, setStats] = useState({
    instituts: 0,
    admins: 0,
    onlineAdmins: 0,
    devicesNonAffectes: 0, // ★ badge sidebar "Devices IoT"
    escalades: 0,          // ★ alertes capteurs escaladées au super admin
    locations: undefined,
    reclamationsOuvertes: 0,
  });
  const [showNotifications, setShowNotifications] = useState(false);
  // ─────────────────────────── Horloge ───────────────────────────
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (date) =>
    date.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  const formatDate = (date) => {
    const str = date.toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  // ────────────────── Socket racine : réclamations ──────────────────
  useEffect(() => {
    const onNouvelle = () => setNewNotifications((prev) => prev + 1);
    socket.on("nouvelle_reclamation", onNouvelle);
    return () => socket.off("nouvelle_reclamation", onNouvelle);
  }, []);

  // ────────────── Socket /capteurs : devices + escalades ──────────────
  useEffect(() => {
    const s = getCapteursSocket();

    const onDetected = () =>
      setStats((p) => ({ ...p, devicesNonAffectes: p.devicesNonAffectes + 1 }));

    const onChanged = (d) =>
      setStats((p) => ({
        ...p,
        devicesNonAffectes: Math.max(
          0,
          p.devicesNonAffectes + (d.etat === "detecte" ? 1 : -1)
        ),
      }));

    const onEscalade = () => {
      setStats((p) => ({ ...p, escalades: p.escalades + 1 }));
      setNewNotifications((p) => p + 1);
    };

    s.on("device:detected", onDetected);
    s.on("device:changed", onChanged);
    s.on("alerte:escalade", onEscalade);

    return () => {
      s.off("device:detected", onDetected);
      s.off("device:changed", onChanged);
      s.off("alerte:escalade", onEscalade);
    };
  }, []);

  // ─────────────────────────── Stats ───────────────────────────
  useEffect(() => {
    const fetchStats = async () => {
      const token = localStorage.getItem("token");
      const auth = { headers: { Authorization: `Bearer ${token}` } };

      const [resUsers, resInstituts, resDevices, resReclamations] =
        await Promise.allSettled([
          axios.get(`${API}/users/stats`, auth),
          axios.get(`${API}/instituts/stats`, auth),
          axios.get(`${API}/superadmin/devices/stats`, auth),
          axios.get(`${API}/reclamations/stats`, auth),
        ]);

      setStats((prev) => ({
        ...prev,
        admins:
          resUsers.status === "fulfilled"
            ? resUsers.value.data.totalAdmins || 0
            : 0,
        onlineAdmins:
          resUsers.status === "fulfilled"
            ? resUsers.value.data.activeAdmins || 0
            : 0,
        instituts:
          resInstituts.status === "fulfilled"
            ? resInstituts.value.data.total || 0
            : 0,
        locations:
          resInstituts.status === "fulfilled"
            ? resInstituts.value.data.locations
            : undefined,

        devicesNonAffectes:
          resDevices.status === "fulfilled"
            ? resDevices.value.data.nonAffectes || 0
            : 0,

        reclamationsOuvertes:
          resReclamations.status === "fulfilled"
            ? resReclamations.value.data.ouvertes || 0
            : 0,
      }));

      if (resUsers.status === "rejected")
        console.error("Erreur users/stats:", resUsers.reason);
      if (resInstituts.status === "rejected")
        console.error("Erreur instituts/stats:", resInstituts.reason);
      if (resDevices.status === "rejected")
        console.error("Erreur superadmin/devices/stats:", resDevices.reason);
      if (resReclamations.status === "rejected")
        console.error("Erreur reclamations/stats:", resReclamations.reason);
    };

    fetchStats();
  }, []);

  // ─────────────────────────── Actions ───────────────────────────
  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/login";
  };

  const goTo = (page) => {
    setActivePage(page);
    setSearchTerm("");
  };

  const handleBellClick = () => {
    setShowNotifications((prev) => !prev);
  };

  const pageConfigs = {
    overview: { placeholder: "Recherche globale..." },
    instituts: { placeholder: "Rechercher un institut (nom, ville...)" },
    admins: { placeholder: "Rechercher un administrateur..." },
    devices: { placeholder: "Rechercher un capteur, un institut, une salle..." },
    affectation: { placeholder: "Rechercher..." },
    archives: { placeholder: "Rechercher..." },
    ota: { placeholder: "Rechercher un device pour la mise à jour..." },
    reclamations: { placeholder: "Rechercher une réclamation..." },
  };

  const renderPage = () => {
    switch (activePage) {
      case "overview":
        return <VueGlobaleSuper setActivePage={setActivePage} data={stats} />;
      case "instituts":
        return <GestionInstituts searchTerm={searchTerm} />;
      case "admins":
        return (
          <GestionAdmins searchTerm={searchTerm} setActivePage={setActivePage} />
        );
      case "devices":
        return <GestionDevicesIoT searchTerm={searchTerm} />;
      case "affectation":
        return <GestionAffectationDevices />;
      case "archives":
        return <GestionDevicesArchives />;
      case "ota":
        return <GestionFirmwareOTA searchTerm={searchTerm} />;
      case "reclamations":
        return <GestionReclamationsSuper />;
      default:
        return <VueGlobaleSuper setActivePage={setActivePage} data={stats} />;
    }
  };

  // ─────────────────────────── Rendu ───────────────────────────
  return (
    <div className="dark-dashboard theme-super-admin">
      {/* SIDEBAR */}
      <aside className="sidebar-dark">
        {/* BRAND */}
        <div className="brand-alt">
          <Crown size={24} />
          <div className="v-divider"></div>
          <div className="brand-text-alt">
            SMART<span className="weight-800">CLASS</span>
          </div>
        </div>

        <div className="sidebar-spacer"></div>

        {/* NAVIGATION PRINCIPALE */}
        <nav className="nav-list">
          <div className="nav-group-label">Menu principal</div>

          <div
            className={`nav-item ${activePage === "overview" ? "active" : ""}`}
            onClick={() => goTo("overview")}
          >
            <Globe size={18} />
            <span>Vue Globale</span>
          </div>

          <div
            className={`nav-item ${activePage === "instituts" ? "active" : ""}`}
            onClick={() => goTo("instituts")}
          >
            <School size={18} />
            <span>Instituts</span>
          </div>

          <div
            className={`nav-item ${activePage === "admins" ? "active" : ""}`}
            onClick={() => goTo("admins")}
          >
            <Users size={18} />
            <span>Admins</span>
          </div>


          <div
            className={`nav-item ${activePage === "affectation" ? "active" : ""}`}
            onClick={() => goTo("affectation")}
          >
            <Link2 size={18} />
            <span>Affectation Devices</span>
            {stats.devicesNonAffectes > 0 && (
              <span className="badge-reclamations badge-bronze">{stats.devicesNonAffectes}</span>
            )}
          </div>
          {/* ★ DEVICES IoT */}
          <div
            className={`nav-item ${activePage === "devices" ? "active" : ""}`}
            onClick={() => goTo("devices")}
          >
            <Cpu size={18} />
            <span>Devices IoT</span>
            {stats.devicesNonAffectes > 0 && (
              <span
                className="badge-reclamations badge-bronze"
                title="Devices détectés non affectés à une salle"
              >
                {stats.devicesNonAffectes}
              </span>
            )}
          </div>
          <div className={`nav-item ${activePage === "ota" ? "active" : ""}`} onClick={() => goTo("ota")}>
            <Rocket size={18} />
            <span>Gestion Firmware OTA</span>
          </div>
          <div className={`nav-item ${activePage === "archives" ? "active" : ""}`} onClick={() => goTo("archives")}>
            <Archive size={18} />
            <span>Devices archivés</span>
          </div>
          <div
            className={`nav-item ${activePage === "reclamations" ? "active" : ""}`}
            onClick={() => goTo("reclamations")}
          >
            <AlertTriangle size={18} />
            <span>Réclamations</span>
            {stats.reclamationsOuvertes > 0 && (
              <span className="badge-reclamations">
                {stats.reclamationsOuvertes}
              </span>
            )}
          </div>
        </nav>

        {/* FOOTER SYSTÈME */}
        <div className="sidebar-footer">
          <div className="nav-group-label">Système</div>

          <div
            className="nav-item"
            onClick={() => navigate("/super-admin/configuration")}
          >
            <Settings size={18} />
            <span>Configuration</span>
          </div>

          <div className="nav-item logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Quitter</span>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="content-area">
        {/* HEADER */}
        <header className="glass-header">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder={pageConfigs[activePage]?.placeholder || "Recherche..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="header-profile">
            {/* HORLOGE */}
            <div className="clock-widget">
              <div className="clock-time">{formatTime(currentTime)}</div>
              <div className="clock-date">{formatDate(currentTime)}</div>
            </div>

            <div className="header-divider"></div>

            {/* NOTIFICATIONS */}
            <div className="notification-container">
              <div
                className="notification-wrapper"
                onClick={handleBellClick}
                title="Notifications"
              >
                <Bell size={19} strokeWidth={1.6} />

                {newNotifications > 0 && (
                  <span className="notification-badge">
                    {newNotifications}
                  </span>
                )}
              </div>

              {showNotifications && (
                <div className="notification-panel">

                  <div className="notification-panel-header">
                    <h3>Notifications</h3>

                    {newNotifications > 0 && (
                      <span>{newNotifications} nouvelle(s)</span>
                    )}
                  </div>

                  {newNotifications === 0 && stats.escalades === 0 ? (
                    <div className="notification-empty">
                      Aucune nouvelle notification
                    </div>
                  ) : (
                    <>

                      {stats.escalades > 0 && (
                        <div
                          className="notification-item"
                          onClick={() => {
                            goTo("devices");
                            setShowNotifications(false);
                            setNewNotifications(0);
                            setStats((p) => ({
                              ...p,
                              escalades: 0,
                            }));
                          }}
                        >
                          <div className="notification-icon">
                            <AlertTriangle size={18} />
                          </div>

                          <div className="notification-content">
                            <strong>Alerte capteur</strong>
                            <p>
                              {stats.escalades} alerte(s) capteur
                              escaladée(s).
                            </p>
                          </div>
                        </div>
                      )}

                      {stats.reclamationsOuvertes > 0 && (
                        <div
                          className="notification-item"
                          onClick={() => {
                            goTo("reclamations");
                            setShowNotifications(false);
                            setNewNotifications(0);
                          }}
                        >
                          <div className="notification-icon">
                            <AlertTriangle size={18} />
                          </div>

                          <div className="notification-content">
                            <strong>Nouvelle réclamation</strong>
                            <p>
                              {stats.reclamationsOuvertes} réclamation(s)
                              en attente.
                            </p>
                          </div>
                        </div>
                      )}

                    </>
                  )}
                </div>
              )}
            </div>

            {/* PROFIL */}
            <div className="profile-details">
              <div className="avatar-container">
                <div className="avatar-initials">S</div>
                <div className="status-indicator"></div>
              </div>
              <div className="user-meta">
                <span className="user-status">Super Admin</span>
                <span className="user-role-tag">Accès total</span>
              </div>
            </div>
          </div>
        </header>

        {/* CONTENU DYNAMIQUE */}
        <div className="dashboard-body">{renderPage()}</div>
      </main>
    </div>
  );
};

export default SuperAdminDashboard;