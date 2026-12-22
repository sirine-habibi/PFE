
import React, { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  FaUserTie, FaUserShield, FaVideo, FaDoorOpen,
  FaBuilding, FaLayerGroup, FaUserGraduate,
  FaPaperPlane, FaTimes, FaMinus, FaCircle,
  FaSearch, FaCommentDots, FaChartLine
} from "react-icons/fa";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useSocketContext } from "../../context/SocketContext";
import { motion, AnimatePresence } from "framer-motion";
import "./VueGlobale.css";

const CARD_CONFIG = [
  { key: "enseignants", label: "Enseignants", icon: <FaUserTie /> },
  { key: "salles", label: "Salles", icon: <FaDoorOpen /> },
  { key: "cameras", label: "Caméras", icon: <FaVideo /> },
  { key: "departements", label: "Départements", icon: <FaBuilding /> },
  { key: "classes", label: "Classes", icon: <FaLayerGroup /> },
  { key: "etudiants", label: "Étudiants", icon: <FaUserGraduate /> },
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
      const res = await fetch(
        `http://localhost:3000/dashboard/stats/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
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
        fetch(
          `http://localhost:3000/users/enseignants/institut/${institutId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        fetch(
          `http://localhost:3000/users/responsables?institutId=${institutId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        ),
      ]);

      const enseignants = await resEns.json();
      const responsables = await resResp.json();

      const allPersonnel = [
        ...(Array.isArray(enseignants)
          ? enseignants.map(e => ({ ...e, role: "enseignant" }))
          : []),
        ...(Array.isArray(responsables)
          ? responsables.map(r => ({ ...r, role: "responsable" }))
          : []),
      ];

      setPersonnel(allPersonnel);
    } catch (err) {
      console.error("Erreur fetch personnel:", err);
    }
  }, [token, institutId]);

  const fetchConversation = useCallback(async (userId) => {
    try {
      const res = await fetch(
        `http://localhost:3000/messages/conversation/${adminId}/${userId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`);

      const data = await res.json();
      setMessages(Array.isArray(data) ? data : []);

      await fetch(
        `http://localhost:3000/messages/read/${userId}/${adminId}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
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

    setUnreadCounts(prev => {
      const updated = { ...prev };
      delete updated[user.id];
      return updated;
    });
  };

  const envoyerMessage = () => {
    if (!newMessage.trim() || !chatOuvert || !socket) return;

    socket.emit("send_message", {
      senderId: adminId,
      receiverId: chatOuvert.id,
      contenu: newMessage.trim(),
    });

    setNewMessage("");
  };

  const removeToast = (toastId) => {
    setToasts(prev => prev.filter(t => t.id !== toastId));
  };

  const ouvrirChatDepuisToast = (userId) => {
    const user = personnelRef.current.find(p => p.id === userId);
    if (user) ouvrirChat(user);
    setToasts(prev => prev.filter(t => t.senderId !== userId));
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
        current &&
        (msg.senderId === current.id || msg.receiverId === current.id);

      if (isCurrentConversation) {
        setMessages(prev => [...prev, msg]);
      } else {
        const expediteur = personnelRef.current.find(
          p => p.id === msg.senderId
        );

        setUnreadCounts(prev => ({
          ...prev,
          [msg.senderId]: (prev[msg.senderId] || 0) + 1,
        }));

        setLastMessageTime(prev => ({
          ...prev,
          [msg.senderId]: Date.now(),
        }));

        const toastId = `${msg.id}-${Date.now()}`;

        setToasts(prev => [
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

      if (
        current &&
        (msg.senderId === current.id || msg.receiverId === current.id)
      ) {
        setMessages(prev => [...prev, msg]);
      }

      setLastMessageTime(prev => ({
        ...prev,
        [msg.receiverId]: Date.now(),
      }));
    });

    return () => {
      socket.off("receive_message");
      socket.off("message_sent");
    };
  }, [socket]);

  // Fait défiler uniquement la zone des messages, pas toute la page
  useEffect(() => {
    const zone = messagesEndRef.current?.parentElement;
    if (zone) zone.scrollTop = zone.scrollHeight;
  }, [messages, minimized]);

  useEffect(() => {
    localStorage.setItem(
      "lastMessageTime",
      JSON.stringify(lastMessageTime)
    );
  }, [lastMessageTime]);

  if (loading) {
    return (
      <div className="vg-loading-screen">
        <div className="vg-loader-content">
          <div className="vg-loader-spinner" />
          <p>Chargement du tableau de bord...</p>
        </div>
      </div>
    );
  }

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
    .filter(user =>
      `${user.nom} ${user.prenom}`
        .toLowerCase()
        .includes(searchFilter.toLowerCase())
    )
    .sort(
      (a, b) =>
        (lastMessageTime[b.id] || 0) -
        (lastMessageTime[a.id] || 0)
    );
  // Identifiants des utilisateurs connectés (convertis en nombres)
  const onlineIds = new Set(onlineUsers.map(Number));
  const isUserOnline = (id) => onlineIds.has(Number(id));

  // On compte uniquement le personnel affiché, sans l'admin lui-même
  const onlineCount = personnel.filter(
    (p) => Number(p.id) !== adminId && isUserOnline(p.id)
  ).length;
  return (
    <div className="vg-page">

      {/* HEADER */}
      <header className="vg-dashboard-header">
        <div className="vg-header-left">
          <div className="vg-header-icon">
            <FaChartLine />
          </div>
          <div>
            <div className="vg-header-eyebrow">SMARTCLASS / OVERVIEW</div>
            <h1 className="vg-dashboard-title">Tableau de bord</h1>
            <p className="vg-dashboard-subtitle">
              Vue d'ensemble de votre institution
            </p>
          </div>
        </div>

        <div className="vg-header-status">
          <span className="vg-live-dot" />
          Système opérationnel
        </div>
      </header>

      {/* KPI */}
      <section className="vg-kpi-section">
        <div className="vg-section-heading">
          <span>INDICATEURS CLÉS</span>
          <span className="vg-section-line" />
          <span className="vg-section-caption">DONNÉES GLOBALES</span>
        </div>

        <div className="vg-kpi-grid">
          {topCards.map((card, i) => (
            <motion.div
              key={card.key}
              className={`vg-kpi-card ${i === 5 ? "vg-kpi-featured" : ""}`}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ y: -3 }}
              onClick={() => onNavigate?.(card.key)}
            >
              <div className="vg-kpi-icon">{card.icon}</div>
              <div className="vg-kpi-content">
                <span className="vg-kpi-label">{card.label}</span>
                <strong className="vg-kpi-value">{card.value}</strong>
              </div>
              <span className="vg-kpi-arrow">↗</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ANALYSE PRINCIPALE */}
      <section className="vg-analytics-layout">

        <motion.div
          className="vg-card vg-chart-card"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="vg-panel-heading">
            <div>
              <span className="vg-panel-eyebrow">ANALYSE ACADÉMIQUE</span>
              <h3 className="vg-card-title">
                Distribution des classes
              </h3>
              <p className="vg-card-subtitle">
                Répartition des classes par niveau
              </p>
            </div>
            <div className="vg-panel-icon">
              <FaLayerGroup />
            </div>
          </div>

          <div className="vg-chart-total">
            <strong>{stats.classes.total}</strong>
            <span>classes enregistrées</span>
          </div>

          <div className="vg-chart-container">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={stats.classes.parNiveau}
                margin={{ top: 15, right: 12, left: -15, bottom: 5 }}
              >
                <defs>
                  <linearGradient
                    id="gradClass"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#6F9BFF" stopOpacity={1} />
                    <stop offset="100%" stopColor="#6F9BFF" stopOpacity={0.25} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 5"
                  stroke="rgba(164,184,212,.09)"
                  vertical={false}
                />

                <XAxis
                  dataKey="niveau"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#91A2BA", fontSize: 11 }}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#71819A", fontSize: 11 }}
                />

                <Tooltip
                  contentStyle={{
                    background: "#152238",
                    border: "1px solid rgba(164,184,212,.18)",
                    borderRadius: "9px",
                    color: "#E8EEF8",
                    fontSize: "12px",
                  }}
                  cursor={{ fill: "rgba(111,155,255,.07)" }}
                />

                <Bar
                  dataKey="count"
                  name="Classes"
                  fill="url(#gradClass)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* CAMERAS */}
        <motion.div
          className="vg-card vg-camera-panel"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22 }}
        >
          <div className="vg-panel-heading">
            <div>
              <span className="vg-panel-eyebrow">SURVEILLANCE</span>
              <h3 className="vg-card-title">État des caméras</h3>
              <p className="vg-card-subtitle">
                État du parc de surveillance
              </p>
            </div>
            <div className="vg-panel-icon">
              <FaVideo />
            </div>
          </div>

          <div className="vg-camera-total">
            <strong>{stats.cameras.total}</strong>
            <span>caméras au total</span>
          </div>

          <div className="vg-camera-stats">
            <CameraStat
              label="Fonctionnelles"
              value={stats.cameras.fonctionnelles}
              total={stats.cameras.total}
              color="#45C99A"
            />
            <CameraStat
              label="En panne"
              value={stats.cameras.enPanne}
              total={stats.cameras.total}
              color="#F07878"
            />
            <CameraStat
              label="Affectées"
              value={stats.cameras.affectees}
              total={stats.cameras.total}
              color="#6F9BFF"
            />
            <CameraStat
              label="Non affectées"
              value={stats.cameras.nonAffectees}
              total={stats.cameras.total}
              color="#E6AD63"
            />
          </div>
        </motion.div>
      </section>

      {/* PERSONNEL */}
      <section className="vg-personnel-section">
        <div className="vg-section-heading">
          <span>RESSOURCES HUMAINES</span>
          <span className="vg-section-line" />
          <span className="vg-section-caption">EFFECTIFS</span>
        </div>

        <div className="vg-personnel-grid">

          <PersonnelCard
            icon={<FaUserTie />}
            label="Enseignants"
            value={stats.enseignants.total}
            active={stats.enseignants.actifs}
            inactive={stats.enseignants.inactifs}
          />

          <PersonnelCard
            icon={<FaUserShield />}
            label="Responsables"
            value={stats.responsables.total}
            active={stats.responsables.actifs}
            inactive={stats.responsables.inactifs}
          />

          <PersonnelCard
            icon={<FaUserGraduate />}
            label="Étudiants"
            value={stats.etudiants.total}
            description="Étudiants inscrits"
          />

        </div>
      </section>

      {/* COMMUNICATION */}
      <section className="vg-communication-section">
        <div className="vg-section-heading">
          <span>ESPACE COMMUNICATION</span>
          <span className="vg-section-line" />
          <span className="vg-section-caption">MESSAGERIE INTERNE</span>
        </div>

        <div className="vg-communication-grid">

          {/* CONTACTS */}
          <div className="vg-card vg-presence-card">
            <div className="vg-presence-header">
              <div>
                <span className="vg-panel-eyebrow">CONTACTS</span>
                <h3 className="vg-presence-title">
                  Personnel en ligne
                </h3>
              </div>

              <span className="vg-online-badge">
                <span className="vg-live-dot" />
                {onlineCount}
              </span>
            </div>

            <div className="vg-search-box">
              <FaSearch className="vg-search-icon" />
              <input
                type="text"
                placeholder="Rechercher un membre..."
                value={searchFilter}
                onChange={e => setSearchFilter(e.target.value)}
                className="vg-search-input"
              />
            </div>

            <div className="vg-user-list">
              {filteredPersonnel.length === 0 ? (
                <div className="vg-no-results">
                  Aucun résultat trouvé
                </div>
              ) : (
                <AnimatePresence>
                  {filteredPersonnel.map(user => {
                    const isOnline = isUserOnline(user.id);
                    const isSelected = chatOuvert?.id === user.id;
                    const unread = unreadCounts[user.id] || 0;

                    return (
                      <motion.div
                        key={user.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -8 }}
                        className={`vg-user-list-item ${isSelected ? "selected" : ""
                          } ${!isOnline ? "offline" : ""}`}
                        onClick={() => ouvrirChat(user)}
                      >
                        <div className={`vg-avatar ${user.role}`}>
                          {user.nom?.charAt(0).toUpperCase()}
                          {isOnline && <span className="vg-dot-online" />}
                        </div>

                        <div className="vg-user-card-content">
                          <div className="vg-user-card-name">
                            {user.nom} {user.prenom}
                          </div>
                          <div className="vg-user-card-role">
                            {user.role === "enseignant"
                              ? "Enseignant"
                              : "Responsable"}
                          </div>
                        </div>

                        {unread > 0 ? (
                          <span className="vg-unread-badge">{unread}</span>
                        ) : (
                          <span
                            className={`vg-status-indicator ${isOnline ? "is-online" : "is-offline"
                              }`}
                          />
                        )}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* CONVERSATION */}
          <div className="vg-card vg-conversation-panel">
            {chatOuvert ? (
              <>
                <div className="vg-conversation-header">
                  <div className="vg-chat-user">
                    <div className={`vg-chat-avatar ${chatOuvert.role}`}>
                      {chatOuvert.nom?.charAt(0).toUpperCase()}
                    </div>

                    <div>
                      <div className="vg-chat-user-name">
                        {chatOuvert.nom} {chatOuvert.prenom}
                      </div>

                      <div
                        className={`vg-chat-online ${isUserOnline(chatOuvert.id)
                          ? "online"
                          : "offline"
                          }`}
                      >
                        <FaCircle size={6} />
                        {isUserOnline(chatOuvert.id)
                          ? "En ligne"
                          : "Hors ligne"}
                      </div>
                    </div>
                  </div>

                  <div className="vg-chat-controls">
                    <button
                      onClick={() => setMinimized(!minimized)}
                      className="vg-chat-btn"
                      title={minimized ? "Afficher" : "Réduire"}
                    >
                      <FaMinus size={12} />
                    </button>

                    <button
                      onClick={() => {
                        setChatOuvert(null);
                        setMessages([]);
                      }}
                      className="vg-chat-btn"
                      title="Fermer la conversation"
                    >
                      <FaTimes size={13} />
                    </button>
                  </div>
                </div>

                {!minimized && (
                  <motion.div
                    className="vg-conversation-body"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <div className="vg-messages-container">
                      {messages.length === 0 ? (
                        <div className="vg-empty-messages">
                          <FaCommentDots />
                          <span>
                            Aucun message pour le moment.
                          </span>
                          <small>
                            Commencez votre conversation.
                          </small>
                        </div>
                      ) : (
                        messages.map((msg, i) => {
                          const isMine = msg.senderId === adminId;

                          return (
                            <motion.div
                              key={i}
                              className={`vg-message ${isMine ? "sent" : "received"
                                }`}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                            >
                              <div
                                className={`vg-bubble ${isMine ? "sent" : "received"
                                  }`}
                              >
                                {msg.contenu}
                                <div className="vg-time">
                                  {new Date(msg.createdAt).toLocaleTimeString(
                                    "fr-FR",
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    }
                                  )}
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
                        placeholder="Écrire un message..."
                        value={newMessage}
                        onChange={e => setNewMessage(e.target.value)}
                        onKeyDown={e =>
                          e.key === "Enter" && envoyerMessage()
                        }
                        className="vg-input-field"
                      />

                      <button
                        onClick={envoyerMessage}
                        className="vg-send-btn"
                        disabled={!newMessage.trim()}
                      >
                        <FaPaperPlane size={12} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </>
            ) : (
              <div className="vg-conversation-empty">
                <div className="vg-empty-chat-icon">
                  <FaCommentDots />
                </div>
                <h3>Votre espace de discussion</h3>
                <p>
                  Sélectionnez un membre du personnel pour afficher
                  votre conversation ici.
                </p>
                <span className="vg-empty-chat-hint">
                  <FaCircle size={6} />
                  {onlineCount} membre(s) en ligne
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* NOTIFICATIONS TOAST */}
      {createPortal(
        <div className="vg-toast-container">
          <AnimatePresence>
            {toasts.map(toast => (
              <motion.div
                key={toast.id}
                className="vg-toast"
                initial={{ opacity: 0, x: 80 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 80 }}
                onClick={() => ouvrirChatDepuisToast(toast.senderId)}
              >
                <div className={`vg-toast-avatar ${toast.role}`}>
                  {toast.nom?.charAt(0).toUpperCase()}
                </div>

                <div className="vg-toast-content">
                  <div className="vg-toast-header">
                    <FaCommentDots size={11} />
                    <span className="vg-toast-name">
                      {toast.nom} {toast.prenom}
                    </span>
                  </div>
                  <div className="vg-toast-message">
                    {toast.contenu}
                  </div>
                </div>

                <button
                  className="vg-toast-close"
                  onClick={e => {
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
    </div>
  );
}

const CameraStat = ({ label, value, total, color }) => {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;

  return (
    <div className="vg-camera-stat-item">
      <div className="vg-stat-header-row">
        <span>{label}</span>
        <strong className="vg-stat-value" style={{ color }}>
          {value}
        </strong>
      </div>

      <div className="vg-progress-bar">
        <div
          className="vg-progress-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>

      <div className="vg-stat-percent">{pct}%</div>
    </div>
  );
};

const PersonnelCard = ({
  icon,
  label,
  value,
  active,
  inactive,
  description,
}) => (
  <motion.div
    className="vg-card vg-personnel-card"
    whileHover={{ y: -3 }}
  >
    <div className="vg-personnel-icon">{icon}</div>

    <div className="vg-personnel-content">
      <span className="vg-personnel-label">{label}</span>
      <strong className="vg-personnel-value">{value}</strong>

      {description ? (
        <span className="vg-personnel-description">{description}</span>
      ) : (
        <div className="vg-personnel-stats">
          <span className="vg-stat-actif">{active} actifs</span>
          <span className="vg-stat-inactif">{inactive} inactifs</span>
        </div>
      )}
    </div>
  </motion.div>
);

export default VueGlobale;
