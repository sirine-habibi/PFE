import React, { useState, useEffect, useRef } from "react";
import {
    FaDoorOpen, FaLayerGroup, FaUserTie, FaUserGraduate,
    FaCalendarAlt, FaArrowRight, FaBuilding,
    FaPaperPlane, FaTimes, FaMinus, FaUserShield,
    FaComments, FaCircle, FaSearch,
} from "react-icons/fa";
import { useSocketContext } from "../../context/SocketContext";
import "./VueGlobaleResponsable.css";

const API_URL = "http://localhost:3000";

const STAT_CONFIG = [
    { key: "salles", label: "Salles", icon: <FaDoorOpen />, color: "#8AA8FF", page: "salles" },
    { key: "classes", label: "Classes", icon: <FaLayerGroup />, color: "#6B8FF0", page: "classes" },
    { key: "enseignants", label: "Enseignants", icon: <FaUserTie />, color: "#3B66E0", page: "enseignants" },
    { key: "etudiants", label: "Étudiants", icon: <FaUserGraduate />, color: "#C3D2FF", page: "etudiants" },
];

function VueGlobaleResponsable({ setActivePage }) {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [contacts, setContacts] = useState([]);
    const [chatOuvert, setChatOuvert] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState("");
    const [minimized, setMinimized] = useState(false);
    const [recherche, setRecherche] = useState("");
    const { socket, onlineUsers } = useSocketContext();
    const messagesEndRef = useRef(null);
    const chatOuvertRef = useRef(null);

    const token = localStorage.getItem("token");
    const userId = Number(localStorage.getItem("userId"));
    const departementNom = localStorage.getItem("departementNom") || "votre département";
    const institutNom = localStorage.getItem("institutNom") || "";

    useEffect(() => {
        chatOuvertRef.current = chatOuvert;
    }, [chatOuvert]);

    const fetchStats = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await fetch(`${API_URL}/responsable/stats`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!res.ok) throw new Error("Erreur lors du chargement des statistiques");
            const data = await res.json();
            setStats(data);
        } catch (err) {
            console.error(err);
            setError("Impossible de charger les statistiques.");
        } finally {
            setLoading(false);
        }
    };

    const fetchContacts = async () => {
        try {
            const res = await fetch(`${API_URL}/responsable/contacts`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setContacts(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement contacts", err);
        }
    };

    const fetchConversation = async (autreUserId) => {
        try {
            const res = await fetch(`${API_URL}/messages/conversation/${userId}/${autreUserId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setMessages(Array.isArray(data) ? data : []);

            await fetch(`${API_URL}/messages/read/${autreUserId}/${userId}`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
            });
        } catch (err) {
            console.error("Erreur fetch conversation", err);
        }
    };

    const ouvrirChat = (user) => {
        setChatOuvert(user);
        setMinimized(false);
        fetchConversation(user.id);
    };

    const envoyerMessage = () => {
        if (!newMessage.trim() || !chatOuvert || !socket) return;
        socket.emit("send_message", {
            senderId: userId,
            receiverId: chatOuvert.id,
            contenu: newMessage.trim(),
        });
        setNewMessage("");
    };

    useEffect(() => {
        fetchStats();
        fetchContacts();
        // eslint-disable-next-line
    }, []);

    useEffect(() => {
        if (!socket) return;

        const handleReceive = (msg) => {
            const current = chatOuvertRef.current;
            if (current && (msg.senderId === current.id || msg.receiverId === current.id)) {
                setMessages((prev) => [...prev, msg]);
            }
        };

        const handleSent = (msg) => {
            const current = chatOuvertRef.current;
            if (current && (msg.senderId === current.id || msg.receiverId === current.id)) {
                setMessages((prev) => [...prev, msg]);
            }
        };

        socket.on("receive_message", handleReceive);
        socket.on("message_sent", handleSent);

        return () => {
            socket.off("receive_message", handleReceive);
            socket.off("message_sent", handleSent);
        };
    }, [socket]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const dateAujourdhui = new Date().toLocaleDateString("fr-FR", {
        weekday: "long", day: "numeric", month: "long", year: "numeric",
    });

    if (loading) {
        return (
            <div className="resp-vg-loading">
                <div className="resp-vg-spinner" />
                <span>Chargement du tableau de bord...</span>
            </div>
        );
    }
    if (error) return <p className="resp-error-text">{error}</p>;
    if (!stats) return null;

    const totalRessources = (stats.salles ?? 0) + (stats.classes ?? 0) + (stats.enseignants ?? 0) + (stats.etudiants ?? 0);

    // Recherche insensible à la casse et aux accents (nom, prénom, rôle)
    const normaliser = (t) =>
        (t ?? "").toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const terme = normaliser(recherche.trim());
    const roleLabel = (c) => (c.role === "admin" ? "Administrateur" : "Enseignant");

    // Contacts filtrés, puis en ligne en premier
    const contactsTries = contacts
        .filter((c) => !terme || normaliser(`${c.nom} ${c.prenom} ${roleLabel(c)}`).includes(terme))
        .sort((a, b) => Number(onlineUsers.includes(b.id)) - Number(onlineUsers.includes(a.id)));

    return (
        <div className="resp-vg-page">
            {/* ============ HERO ============ */}
            <header className="resp-vg-hero">
                <div className="resp-vg-hero-left">
                    <div className="resp-vg-hero-icon">
                        <FaBuilding />
                    </div>
                    <div className="resp-vg-hero-text">
                        <span className="resp-vg-eyebrow">Département</span>
                        <h1>{departementNom}</h1>
                        <p className="resp-vg-hero-sub">
                            {institutNom && <span className="resp-vg-hero-inst">{institutNom}</span>}
                            <span className="resp-vg-hero-date">{dateAujourdhui}</span>
                        </p>
                    </div>
                </div>

                <div className="resp-vg-hero-total">
                    <span className="resp-vg-eyebrow">Ressources gérées</span>
                    <div className="resp-vg-hero-total-row">
                        <span className="resp-vg-hero-total-value">{totalRessources}</span>
                    </div>
                    {totalRessources > 0 && (
                        <div className="resp-vg-split" aria-hidden="true">
                            {STAT_CONFIG.map((c) =>
                                (stats[c.key] ?? 0) > 0 ? (
                                    <span
                                        key={c.key}
                                        title={`${c.label} : ${stats[c.key]}`}
                                        style={{ flexGrow: stats[c.key], background: c.color }}
                                    />
                                ) : null
                            )}
                        </div>
                    )}
                </div>
            </header>

            {totalRessources === 0 && (
                <div className="resp-vg-empty-notice" role="status">
                    <span className="resp-vg-empty-icon">⚠</span>
                    <span>
                        Aucune ressource n'est encore assignée à votre département. Contactez
                        l'administrateur de votre institut pour qu'il rattache des salles, classes,
                        enseignants ou étudiants à votre département.
                    </span>
                </div>
            )}

            <div className="resp-vg-layout">
                {/* ============ COLONNE PRINCIPALE ============ */}
                <div className="resp-vg-main">
                    <section className="resp-vg-stats" aria-label="Ressources du département">
                        {STAT_CONFIG.map((card) => {
                            const value = stats[card.key] ?? 0;
                            return (
                                <button
                                    key={card.key}
                                    type="button"
                                    className="resp-vg-stat"
                                    style={{ "--card-color": card.color }}
                                    onClick={() => setActivePage?.(card.page)}
                                >
                                    <span className="resp-vg-stat-icon">{card.icon}</span>
                                    <span className="resp-vg-stat-body">
                                        <span className={`resp-vg-stat-value ${value === 0 ? "is-zero" : ""}`}>
                                            {value}
                                        </span>
                                        <span className="resp-vg-stat-label">{card.label}</span>
                                    </span>
                                    <span className="resp-vg-stat-go" aria-hidden="true">
                                        <FaArrowRight />
                                    </span>
                                </button>
                            );
                        })}
                    </section>

                    <button
                        type="button"
                        className="resp-vg-quicklink"
                        onClick={() => setActivePage?.("emploi")}
                    >
                        <span className="resp-vg-quicklink-icon">
                            <FaCalendarAlt />
                        </span>
                        <span className="resp-vg-quicklink-text">
                            <strong>Emploi du temps</strong>
                            <span>Consultez et gérez les créneaux par enseignant et par salle.</span>
                        </span>
                        <span className="resp-vg-quicklink-cta">
                            Accéder <FaArrowRight />
                        </span>
                    </button>
                </div>

                {/* ============ CONTACTS ============ */}
                <aside className="resp-vg-presence-panel">
                    <div className="resp-vg-presence-header">
                        <div className="resp-vg-presence-title">
                            <span className="resp-vg-presence-title-icon-wrapper">
                                <FaComments />
                            </span>
                            <div>
                                <span className="resp-vg-presence-title-text">Mes contacts</span>
                                <span className="resp-vg-presence-title-sub">
                                    {contacts.length} personne{contacts.length > 1 ? "s" : ""}
                                </span>
                            </div>
                        </div>
                        <span className="resp-vg-online-badge">
                            <FaCircle className="resp-vg-online-dot" />
                            {onlineUsers.length} en ligne
                        </span>
                    </div>

                    <div className="resp-vg-search">
                        <FaSearch className="resp-vg-search-icon" aria-hidden="true" />
                        <input
                            type="search"
                            className="resp-vg-search-input"
                            placeholder="Rechercher un contact..."
                            aria-label="Rechercher un contact"
                            value={recherche}
                            onChange={(e) => setRecherche(e.target.value)}
                            onKeyDown={(e) => e.key === "Escape" && setRecherche("")}
                        />
                        {recherche && (
                            <button
                                type="button"
                                className="resp-vg-search-clear"
                                onClick={() => setRecherche("")}
                                aria-label="Effacer la recherche"
                            >
                                <FaTimes size={10} />
                            </button>
                        )}
                    </div>

                    <div className="resp-vg-presence-list">
                        {contacts.length === 0 ? (
                            <p className="resp-vg-presence-empty">Aucun contact disponible.</p>
                        ) : contactsTries.length === 0 ? (
                            <p className="resp-vg-presence-empty">
                                Aucun résultat pour « {recherche.trim()} ».
                            </p>
                        ) : (
                            contactsTries.map((c) => {
                                const isOnline = onlineUsers.includes(c.id);
                                const isSelected = chatOuvert?.id === c.id;
                                return (
                                    <button
                                        type="button"
                                        key={c.id}
                                        onClick={() => ouvrirChat(c)}
                                        className={`resp-vg-presence-item ${isSelected ? "selected" : ""} ${isOnline ? "online" : ""}`}
                                    >
                                        <span className="resp-vg-presence-avatar">
                                            {c.nom?.charAt(0).toUpperCase()}
                                            <span className={`resp-vg-status-dot ${isOnline ? "online" : ""}`} />
                                        </span>
                                        <span className="resp-vg-presence-info">
                                            <span className="resp-vg-presence-name">{c.nom} {c.prenom}</span>
                                            <span className="resp-vg-presence-role">{roleLabel(c)}</span>
                                        </span>
                                        {c.role === "admin" && <FaUserShield className="resp-vg-shield-icon" />}
                                        <span className={`resp-vg-presence-state ${isOnline ? "online" : ""}`}>
                                            {isOnline ? "En ligne" : "Hors ligne"}
                                        </span>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>
            </div>

            {/* ============ CHAT FLOTTANT ============ */}
            {chatOuvert && (
                <div className={`resp-vg-chat-window ${minimized ? "minimized" : ""}`}>
                    <div className="resp-vg-chat-header">
                        <div className="resp-vg-chat-header-left">
                            <div className="resp-vg-presence-avatar">
                                {chatOuvert.nom?.charAt(0).toUpperCase()}
                                <span className={`resp-vg-status-dot ${onlineUsers.includes(chatOuvert.id) ? "online" : ""}`} />
                            </div>
                            <div className="resp-vg-chat-title">
                                <div className="resp-vg-chat-name">{chatOuvert.nom} {chatOuvert.prenom}</div>
                                <div className={`resp-vg-chat-status ${onlineUsers.includes(chatOuvert.id) ? "online" : ""}`}>
                                    {onlineUsers.includes(chatOuvert.id) ? "En ligne" : "Hors ligne"}
                                </div>
                            </div>
                        </div>
                        <div className="resp-vg-chat-actions">
                            <button
                                type="button"
                                onClick={() => setMinimized(!minimized)}
                                className="resp-vg-chat-btn"
                                aria-label={minimized ? "Agrandir" : "Réduire"}
                            >
                                <FaMinus size={10} />
                            </button>
                            <button
                                type="button"
                                onClick={() => { setChatOuvert(null); setMessages([]); }}
                                className="resp-vg-chat-btn resp-vg-chat-btn-close"
                                aria-label="Fermer"
                            >
                                <FaTimes size={10} />
                            </button>
                        </div>
                    </div>

                    {!minimized && (
                        <>
                            <div className="resp-vg-chat-body">
                                {messages.length === 0 && (
                                    <div className="resp-vg-chat-empty">
                                        <FaComments className="resp-vg-chat-empty-icon" />
                                        Aucun message. Commencez l'échange.
                                    </div>
                                )}
                                {messages.map((msg, i) => {
                                    const isMine = msg.senderId === userId;
                                    return (
                                        <div key={i} className={`resp-vg-msg-row ${isMine ? "mine" : ""}`}>
                                            <div className={`resp-vg-msg-bubble ${isMine ? "mine" : ""}`}>
                                                {msg.contenu}
                                                <div className="resp-vg-msg-time">
                                                    {new Date(msg.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={messagesEndRef} />
                            </div>

                            <div className="resp-vg-chat-input-zone">
                                <input
                                    type="text"
                                    placeholder="Écrire un message..."
                                    value={newMessage}
                                    onChange={(e) => setNewMessage(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && envoyerMessage()}
                                    className="resp-vg-chat-input"
                                />
                                <button
                                    type="button"
                                    onClick={envoyerMessage}
                                    className="resp-vg-chat-send"
                                    aria-label="Envoyer"
                                >
                                    <FaPaperPlane size={11} />
                                </button>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

export default VueGlobaleResponsable;
