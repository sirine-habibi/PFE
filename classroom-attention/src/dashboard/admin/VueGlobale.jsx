import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  FaUserTie, FaUserShield, FaVideo, FaDoorOpen,
  FaBuilding, FaLayerGroup, FaUserGraduate,
  FaPaperPlane, FaTimes, FaMinus,
  FaCircle, FaSearch, FaCommentDots, FaChartLine
} from "react-icons/fa";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useSocketContext } from "../../context/SocketContext";
import { motion, AnimatePresence } from "framer-motion";
import "./VueGlobale.css";

const CARD_CONFIG = [
  { key: "enseignants", label: "Enseignants", icon: <FaUserTie />, color: "#0284c7" },
  { key: "salles", label: "Salles", icon: <FaDoorOpen />, color: "#d97706" },
  { key: "cameras", label: "Caméras", icon: <FaVideo />, color: "#dc2626" },
  { key: "departements", label: "Départements", icon: <FaBuilding />, color: "#7c3aed" },
  { key: "classes", label: "Classes", icon: <FaLayerGroup />, color: "#0d9488" },
  { key: "etudiants", label: "Étudiants", icon: <FaUserGraduate />, color: "#0891b2" },
];

function VueGlobale({ onNavigate }) {

  const [personnel, setPersonnel] = useState([]);
  const [chatOuvert, setChatOuvert] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [toasts, setToasts] = useState([]);
  const [unreadCounts, setUnreadCounts] = useState({});
  const [lastMessageTime, setLastMessageTime] = useState(() => {
    try {
      const saved = localStorage.getItem("lastMessageTime");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const { socket, onlineUsers } = useSocketContext();
  const messagesEndRef = useRef(null);
  const chatOuvertRef = useRef(null);
  const personnelRef = useRef([]);
  const adminId = Number(localStorage.getItem("userId"));
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");

  useEffect(() => {
    chatOuvertRef.current = chatOuvert;
  }, [chatOuvert]);

  useEffect(() => {
    personnelRef.current = personnel;
  }, [personnel]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`http://localhost:3000/dashboard/stats/${institutId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error("Erreur stats:", err);
    } finally {
      setLoading(false);
    }
  }, [token, institutId]);

  const fetchPersonnel = useCallback(async () => {
    try {
      const [resEns, resResp] = await Promise.all([
        fetch(`http://localhost:3000/users/enseignants/institut/${institutId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`http://localhost:3000/users/responsables?institutId=${institutId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      const enseignants = await resEns.json();
      const responsables = await resResp.json();

      const allPersonnel = [
        ...(Array.isArray(enseignants) ? enseignants.map((e) => ({ ...e, role: "enseignant" })) : []),
        ...(Array.isArray(responsables) ? responsables.map((r) => ({ ...r, role: "responsable" })) : []),
      ];

      setPersonnel(allPersonnel);
    } catch (err) {
      console.error("Erreur fetch personnel:", err);
    }
  }, [token, institutId]);

  const fetchConversation = useCallback(async (userId) => {
    try {
      const res = await fetch(`http://localhost:3000/messages/conversation/${adminId}/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`);

      const data = await res.json();
      setMessages(Array.isArray(data) ? data : []);

      await fetch(`http://localhost:3000/messages/read/${userId}/${adminId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      console.error("Erreur fetch conversation:", err);
      setMessages([]);
    }
  }, [adminId, token]);

  const ouvrirChat = (user) => {
    setChatOuvert(user);
    setMinimized(false);
    setMessages([]);
    fetchConversation(user.id);

    setUnreadCounts((prev) => {
      const updated = { ...prev };
      delete updated[user.id];
      return updated;
    });
  };

  const envoyerMessage = () => {
    if (!newMessage.trim() || !chatOuvert || !socket) {
      console.warn("❌ Impossible d'envoyer le message");
      return;
    }

    const messageData = {
      senderId: adminId,
      receiverId: chatOuvert.id,
      contenu: newMessage.trim(),
    };

    socket.emit("send_message", messageData);
    setNewMessage("");
  };

  const removeToast = (toastId) => {
    setToasts((prev) => prev.filter((t) => t.id !== toastId));
  };

  const ouvrirChatDepuisToast = (userId) => {
    const user = personnelRef.current.find((p) => p.id === userId);
    if (user) {
      ouvrirChat(user);
    }
    setToasts((prev) => prev.filter((t) => t.senderId !== userId));
  };

  useEffect(() => {
    fetchStats();
    fetchPersonnel();
  }, [fetchStats, fetchPersonnel]);

  useEffect(() => {
    if (!socket) return;

    socket.on("receive_message", (msg) => {
      const current = chatOuvertRef.current;
      const isCurrentConversation =
        current && (msg.senderId === current.id || msg.receiverId === current.id);

      if (isCurrentConversation) {
        setMessages((prev) => [...prev, msg]);
      } else {
        const expediteur = personnelRef.current.find((p) => p.id === msg.senderId);

        setUnreadCounts((prev) => ({
          ...prev,
          [msg.senderId]: (prev[msg.senderId] || 0) + 1,
        }));
        setLastMessageTime((prev) => ({
          ...prev,
          [msg.senderId]: Date.now(),
        }));
        const toastId = `${msg.id}-${Date.now()}`;
        setToasts((prev) => [
          ...prev,
          {
            id: toastId,
            senderId: msg.senderId,
            nom: expediteur?.nom || "Utilisateur",
            prenom: expediteur?.prenom || "",
            role: expediteur?.role || "enseignant",
            contenu: msg.contenu,
          },
        ]);

        setTimeout(() => removeToast(toastId), 5000);
      }
    });

    socket.on("message_sent", (msg) => {
      const current = chatOuvertRef.current;
      if (current && (msg.senderId === current.id || msg.receiverId === current.id)) {
        setMessages((prev) => [...prev, msg]);
      }
      setLastMessageTime((prev) => ({
        ...prev,
        [msg.receiverId]: Date.now(),
      }));
    });

    return () => {
      socket.off("receive_message");
      socket.off("message_sent");
    };
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    localStorage.setItem("lastMessageTime", JSON.stringify(lastMessageTime));
  }, [lastMessageTime]);

  if (loading) return (
    <div className="vg-loading-screen">
      <div className="vg-loader-content">
        <div className="vg-loader-spinner" />
        <p>Chargement du tableau de bord...</p>
      </div>
    </div>
  );

  if (!stats) return null;

  const topCards = [
    { ...CARD_CONFIG[0], value: stats.enseignants.total },
    { ...CARD_CONFIG[1], value: stats.salles.total },
    { ...CARD_CONFIG[2], value: stats.cameras.total },
    { ...CARD_CONFIG[3], value: stats.departements.total },
    { ...CARD_CONFIG[4], value: stats.classes.total },
    { ...CARD_CONFIG[5], value: stats.etudiants.total },
  ];

  const filteredPersonnel = personnel
    .filter(user => `${user.nom} ${user.prenom}`.toLowerCase().includes(searchFilter.toLowerCase()))
    .sort((a, b) => (lastMessageTime[b.id] || 0) - (lastMessageTime[a.id] || 0));

  return (
    <div className="vg-page">

      {/* ── HEADER DASHBOARD ── */}
      <div className="vg-dashboard-header">
        <div className="vg-header-left">
          <div className="vg-header-icon">
            <FaChartLine />
          </div>
          <div>
            <h1 className="vg-dashboard-title">Tableau de bord</h1>
            <p className="vg-dashboard-subtitle">Aperçu global de votre institution</p>
          </div>
        </div>
      </div>

      {/* ── KPI CARDS HAUT ── */}
      <div className="vg-kpi-grid">
        {topCards.map((card, i) => (
          <motion.div
            key={i}
            className="vg-kpi-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ translateY: -4 }}
            style={{ "--card-color": card.color }}
            onClick={() => onNavigate?.(card.key)}
          >
            <div className="vg-kpi-top-line" style={{ background: card.color }} />
            <div
              className="vg-kpi-icon"
              style={{
                background: `${card.color}18`,
                color: card.color,
                border: `1px solid ${card.color}30`,
              }}
            >
              {card.icon}
            </div>
            <div className="vg-kpi-content">
              <div className="vg-kpi-label">{card.label}</div>
              <div className="vg-kpi-value">{card.value}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── CONTENU PRINCIPAL ── */}
      <div className="vg-content-grid">

        {/* COLONNE GAUCHE */}
        <div className="vg-col-main">

          {/* Graphique Classes */}
          <motion.div
            className="vg-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
          >
            <div className="vg-card-header">
              <div className="vg-card-header-icon" style={{ background: "#0d948818", color: "#0d9488" }}>
                <FaLayerGroup size={14} />
              </div>
              <div>
                <h3 className="vg-card-title">Distribution des classes par niveau</h3>
                <p className="vg-card-subtitle">{stats.classes.total} classes au total</p>
              </div>
            </div>
            <div className="vg-chart-container">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.classes.parNiveau} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                  <defs>
                    <linearGradient id="gradClass" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0d9488" stopOpacity={0.9} />
                      <stop offset="100%" stopColor="#0d9488" stopOpacity={0.15} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="niveau" stroke="#475569" fontSize={12} tickLine={false} />
                  <YAxis stroke="#475569" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "#161921",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "10px",
                      color: "#f1f5f9",
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}
                    cursor={{ fill: "rgba(13,148,136,0.08)" }}
                  />
                  <Bar dataKey="count" fill="url(#gradClass)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          {/* Statuts Caméras */}
          <motion.div
            className="vg-card"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className="vg-card-header">
              <div className="vg-card-header-icon" style={{ background: "#dc262618", color: "#dc2626" }}>
                <FaVideo size={14} />
              </div>
              <div>
                <h3 className="vg-card-title">État des caméras</h3>
                <p className="vg-card-subtitle">{stats.cameras.total} caméras au total</p>
              </div>
            </div>
            <div className="vg-camera-stats">
              <CameraStat label="Affectées" value={stats.cameras.affectees} total={stats.cameras.total} color="#0d9488" />
              <CameraStat label="Non affectées" value={stats.cameras.nonAffectees} total={stats.cameras.total} color="#d97706" />
              <CameraStat label="Fonctionnelles" value={stats.cameras.fonctionnelles} total={stats.cameras.total} color="#22c55e" />
              <CameraStat label="En panne" value={stats.cameras.enPanne} total={stats.cameras.total} color="#ef4444" />
            </div>
          </motion.div>

          {/* Personnel Cards */}
          <div className="vg-personnel-grid">
            <motion.div
              className="vg-card vg-personnel-card"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              <div className="vg-personnel-icon" style={{ background: "#0284c718", color: "#0284c7" }}>
                <FaUserTie />
              </div>
              <div className="vg-personnel-content">
                <div className="vg-personnel-label">Enseignants</div>
                <div className="vg-personnel-value">{stats.enseignants.total}</div>
                <div className="vg-personnel-stats">
                  <span className="vg-stat-actif">{stats.enseignants.actifs} actifs</span>
                  <span className="vg-stat-inactif">{stats.enseignants.inactifs} inactifs</span>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="vg-card vg-personnel-card"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45 }}
            >
              <div className="vg-personnel-icon" style={{ background: "#7c3aed18", color: "#7c3aed" }}>
                <FaUserShield />
              </div>
              <div className="vg-personnel-content">
                <div className="vg-personnel-label">Responsables</div>
                <div className="vg-personnel-value">{stats.responsables.total}</div>
                <div className="vg-personnel-stats">
                  <span className="vg-stat-actif">{stats.responsables.actifs} actifs</span>
                  <span className="vg-stat-inactif">{stats.responsables.inactifs} inactifs</span>
                </div>
              </div>
            </motion.div>

            <motion.div
              className="vg-card vg-personnel-card"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              <div className="vg-personnel-icon" style={{ background: "#0891b218", color: "#0891b2" }}>
                <FaUserGraduate />
              </div>
              <div className="vg-personnel-content">
                <div className="vg-personnel-label">Étudiants</div>
                <div className="vg-personnel-value">{stats.etudiants.total}</div>
                <div className="vg-personnel-stats">
                  <span className="vg-stat-general">Inscrits</span>
                </div>
              </div>
            </motion.div>
          </div>

        </div>

        {/* COLONNE DROITE - PRÉSENCE & CHAT */}
        <motion.div
          className="vg-col-sidebar"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="vg-card vg-presence-card">
            <div className="vg-presence-header">
              <h3 className="vg-presence-title">Personnel en ligne</h3>
              <span className="vg-online-badge">{onlineUsers.length}</span>
            </div>

            <div className="vg-search-box">
              <FaSearch className="vg-search-icon" />
              <input
                type="text"
                placeholder="Rechercher..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="vg-search-input"
              />
            </div>

            <div className="vg-user-list">
              {filteredPersonnel.length === 0 ? (
                <div className="vg-no-results">Aucun résultat trouvé</div>
              ) : (
                <AnimatePresence>
                  {filteredPersonnel.map((user) => {
                    const isOnline = onlineUsers.includes(user.id);
                    const isSelected = chatOuvert?.id === user.id;
                    const unread = unreadCounts[user.id] || 0;
                    return (
                      <motion.div
                        key={user.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        className={`vg-user-list-item ${isSelected ? "selected" : ""} ${!isOnline ? "offline" : ""}`}
                        onClick={() => ouvrirChat(user)}
                        whileHover={{ backgroundColor: "rgba(255,255,255,0.05)" }}
                      >
                        <div className={`vg-avatar ${user.role}`}>
                          {user.nom?.charAt(0).toUpperCase()}
                          {isOnline && <div className="vg-dot-online" />}
                        </div>
                        <div className="vg-user-card-content">
                          <div className="vg-user-card-name">{user.nom} {user.prenom}</div>
                          <div className="vg-user-card-role">
                            {user.role === "enseignant" ? "👨‍🏫 Enseignant" : "👔 Responsable"}
                          </div>
                        </div>
                        {unread > 0 ? (
                          <span className="vg-unread-badge">{unread}</span>
                        ) : (
                          <span className="vg-status-indicator" />
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </div>
        </motion.div>

      </div>

      {/* ── TOAST NOTIFICATIONS (via Portal) ── */}
      {createPortal(
        <div className="vg-toast-container">
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                className="vg-toast"
                initial={{ opacity: 0, x: 100, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 100, scale: 0.9 }}
                transition={{ type: "spring", damping: 20, stiffness: 300 }}
                onClick={() => ouvrirChatDepuisToast(toast.senderId)}
              >
                <div className={`vg-toast-avatar ${toast.role}`}>
                  {toast.nom?.charAt(0).toUpperCase()}
                </div>
                <div className="vg-toast-content">
                  <div className="vg-toast-header">
                    <FaCommentDots size={11} />
                    <span className="vg-toast-name">{toast.nom} {toast.prenom}</span>
                  </div>
                  <div className="vg-toast-message">{toast.contenu}</div>
                </div>
                <button
                  className="vg-toast-close"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeToast(toast.id);
                  }}
                >
                  <FaTimes size={10} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body
      )}

      {/* ── CHAT FLOTTANT (via Portal) ── */}
      {createPortal(
        <AnimatePresence>
          {chatOuvert && (
            <motion.div
              className="vg-chat-window"
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
            >
              <div className="vg-chat-header">
                <div className="vg-chat-user">
                  <div className={`vg-chat-avatar ${chatOuvert.role}`}>
                    {chatOuvert.nom?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="vg-chat-user-name">{chatOuvert.nom} {chatOuvert.prenom}</div>
                    <div className={`vg-chat-online ${onlineUsers.includes(chatOuvert.id) ? "online" : "offline"}`}>
                      <FaCircle size={5} />
                      {onlineUsers.includes(chatOuvert.id) ? "En ligne" : "Hors ligne"}
                    </div>
                  </div>
                </div>
                <div className="vg-chat-controls">
                  <button
                    onClick={() => setMinimized(!minimized)}
                    className="vg-chat-btn"
                    title="Minimiser"
                  >
                    <FaMinus size={12} />
                  </button>
                  <button
                    onClick={() => {
                      setChatOuvert(null);
                      setMessages([]);
                    }}
                    className="vg-chat-btn"
                    title="Fermer"
                  >
                    <FaTimes size={14} />
                  </button>
                </div>
              </div>

              {!minimized && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  <div className="vg-messages-container">
                    {messages.length === 0 ? (
                      <div className="vg-empty-messages">Aucun message. Commencez une conversation.</div>
                    ) : (
                      messages.map((msg, i) => {
                        const isMine = msg.senderId === adminId;
                        return (
                          <motion.div
                            key={i}
                            className={`vg-message ${isMine ? "sent" : "received"}`}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                          >
                            <div className={`vg-bubble ${isMine ? "sent" : "received"}`}>
                              {msg.contenu}
                              <div className="vg-time">
                                {new Date(msg.createdAt).toLocaleTimeString("fr-FR", {
                                  hour: "2-digit",
                                  minute: "2-digit"
                                })}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="vg-input-area">
                    <input
                      type="text"
                      placeholder="Message..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && envoyerMessage()}
                      className="vg-input-field"
                      autoFocus
                    />
                    <button onClick={envoyerMessage} className="vg-send-btn">
                      <FaPaperPlane size={12} />
                    </button>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

    </div>
  );
}

const CameraStat = ({ label, value, total, color }) => {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="vg-camera-stat-item">
      <div className="vg-stat-header-row">
        <span>{label}</span>
        <span className="vg-stat-value" style={{ color }}>{value}</span>
      </div>
      <div className="vg-progress-bar">
        <div className="vg-progress-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="vg-stat-percent">{pct}%</div>
    </div>
  );
};

export default VueGlobale;