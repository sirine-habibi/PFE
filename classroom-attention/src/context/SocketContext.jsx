
import React, {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    useRef,
} from "react";
import { io } from "socket.io-client";
import { createPortal } from "react-dom";
import {
    FaUserGraduate,
    FaExclamationTriangle,
    FaTimes,
    FaInbox,
    FaPaperPlane,
    FaMinus,
} from "react-icons/fa";
import "./SocketContext.css";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {

    /* ==========================================
       SOCKET
    ========================================== */

    const [socket, setSocket] = useState(null);
    const [onlineUsers, setOnlineUsers] = useState([]);

    /* ==========================================
       NOTIFICATIONS
    ========================================== */

    const [notifications, setNotifications] = useState([]);
    const [toasts, setToasts] = useState([]);

    /* ==========================================
       BULLES MESSENGER
    ========================================== */

    const [chatBubbles, setChatBubbles] = useState([]);

    /* ==========================================
       CHAT OUVERT
    ========================================== */

    const [openChat, setOpenChat] = useState(null);

    /* Messages de la conversation ouverte */
    const [chatMessages, setChatMessages] = useState([]);

    /* Texte du champ */
    const [chatInput, setChatInput] = useState("");

    /* Chargement historique */
    const [chatLoading, setChatLoading] = useState(false);

    /* ==========================================
       REFS
    ========================================== */

    const messagesEndRef = useRef(null);
    const openChatRef = useRef(null);

    /* ==========================================
       UTILISATEUR CONNECTÉ
    ========================================== */

    const userId = Number(localStorage.getItem("userId"));

    /*
     * On essaie plusieurs formats possibles
     * déjà utilisés dans l'application.
     */
    const getCurrentUser = useCallback(() => {

        let storedUser = null;

        try {
            const userData = localStorage.getItem("user");

            if (userData) {
                storedUser = JSON.parse(userData);
            }
        } catch (error) {
            console.warn(
                "Impossible de lire l'utilisateur depuis localStorage"
            );
        }

        const prenom =
            storedUser?.prenom ||
            localStorage.getItem("prenom") ||
            localStorage.getItem("userPrenom") ||
            "";

        const nom =
            storedUser?.nom ||
            localStorage.getItem("nom") ||
            localStorage.getItem("userNom") ||
            "";

        const role =
            storedUser?.role ||
            localStorage.getItem("role") ||
            "";

        return {
            id: userId,
            prenom,
            nom,
            role,
            name:
                `${prenom} ${nom} `.trim() ||
                storedUser?.username ||
                localStorage.getItem("username") ||
                "Moi",
        };
    }, [userId]);

    const currentUser = getCurrentUser();

    /* ==========================================
       REF CHAT OUVERT
    ========================================== */

    useEffect(() => {
        openChatRef.current = openChat;
    }, [openChat]);

    /* ==========================================
       SCROLL AUTOMATIQUE
    ========================================== */

    useEffect(() => {

        if (!openChat) {
            return;
        }

        setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({
                behavior: "smooth",
            });
        }, 50);

    }, [chatMessages, openChat]);

    /* ==========================================
       NORMALISER UN MESSAGE
    ========================================== */

    const normalizeMessage = useCallback(
        (msg, forcedSenderName = null) => {

            const senderId = Number(msg?.senderId);
            const receiverId = Number(msg?.receiverId);

            const isMine =
                senderId === Number(userId);

            const senderName =
                forcedSenderName ||
                msg?.senderName ||
                (
                    `${msg?.senderPrenom || ""} ${msg?.senderNom || ""} `
                ).trim() ||
                msg?.sender?.name ||
                (
                    `${msg?.sender?.prenom || ""} ${msg?.sender?.nom || ""} `
                ).trim() ||
                (
                    isMine
                        ? currentUser.name
                        : "Utilisateur"
                );

            return {
                id:
                    msg?.id ??
                    `${senderId} -${receiverId} -${Date.now()} -${Math.random()} `,

                type: "message",

                senderId,

                receiverId,

                senderName,

                senderAvatar:
                    msg?.senderAvatar ||
                    msg?.sender?.avatar ||
                    msg?.sender?.photo ||
                    null,

                message:
                    msg?.contenu ||
                    msg?.message ||
                    "",

                contenu:
                    msg?.contenu ||
                    msg?.message ||
                    "",

                date:
                    msg?.createdAt
                        ? new Date(msg.createdAt)
                        : msg?.date
                            ? new Date(msg.date)
                            : new Date(),

                lu:
                    msg?.lu ?? false,

                originalMessage: msg,
            };
        },
        [userId, currentUser.name]
    );

    /* ==========================================
       AJOUT NOTIFICATION
    ========================================== */

    const addNotification = useCallback((notif) => {

        const id =
            `${Date.now()} -${Math.random()} `;

        const fullNotif = {
            id,
            lu: false,
            date: new Date(),
            ...notif,
        };

        setNotifications((prev) => [
            fullNotif,
            ...prev,
        ]);

        /*
         * Les messages sont gérés par les
         * bulles Messenger et non les toasts.
         */
        if (notif.type !== "message") {

            setToasts((prev) => [
                ...prev,
                fullNotif,
            ]);

            setTimeout(() => {

                setToasts((prev) =>
                    prev.filter(
                        (toast) =>
                            toast.id !== id
                    )
                );

            }, 5000);
        }

        return fullNotif;

    }, []);

    /* ==========================================
       SUPPRIMER TOAST
    ========================================== */

    const removeToast = useCallback((id) => {

        setToasts((prev) =>
            prev.filter(
                (toast) =>
                    toast.id !== id
            )
        );

    }, []);

    /* ==========================================
       MARQUER NOTIFICATIONS LUES
    ========================================== */

    const markAllRead = useCallback(() => {

        setNotifications((prev) =>
            prev.map((notification) => ({
                ...notification,
                lu: true,
            }))
        );

    }, []);

    /* ==========================================
       SUPPRIMER NOTIFICATION
    ========================================== */

    const removeNotification = useCallback((id) => {

        setNotifications((prev) =>
            prev.filter(
                (notification) =>
                    notification.id !== id
            )
        );

    }, []);

    /* ==========================================
       FERMER BULLE
    ========================================== */

    const closeChatBubble = useCallback((senderId) => {

        setChatBubbles((prev) =>
            prev.filter(
                (bubble) =>
                    Number(bubble.senderId) !==
                    Number(senderId)
            )
        );

    }, []);

    /* ==========================================
       MARQUER CONVERSATION LUE
    ========================================== */

    const markConversationAsRead = useCallback(
        async (senderId) => {

            if (!userId || !senderId) {
                return;
            }

            try {

                await fetch(
                    `http://localhost:3000/messages/read/${senderId}/${userId}`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type":
                                "application/json",
                        },
                    }
                );

            } catch (error) {

                console.error(
                    "Erreur marquage message lu :",
                    error
                );
            }

            /*
             * Mettre à jour les notifications
             * locales.
             */
            setNotifications((prev) =>
                prev.map((notification) =>
                    Number(notification.senderId) ===
                        Number(senderId)
                        ? {
                            ...notification,
                            lu: true,
                        }
                        : notification
                )
            );
        },
        [userId]
    );

    /* ==========================================
       OUVRIR CONVERSATION
    ========================================== */

    const openConversation = useCallback(
        async (bubble) => {

            if (!bubble) {
                return;
            }

            const senderId =
                Number(bubble.senderId);

            if (!senderId) {
                return;
            }

            /*
             * Ouvrir immédiatement la fenêtre.
             */
            setOpenChat(bubble);

            /*
             * Supprimer la bulle.
             */
            setChatBubbles((prev) =>
                prev.filter(
                    (item) =>
                        Number(item.senderId) !==
                        senderId
                )
            );

            /*
             * Réinitialiser les anciens messages.
             */
            setChatMessages([]);

            setChatLoading(true);

            try {

                const response = await fetch(
                    `http://localhost:3000/messages/conversation/${userId}/${senderId}`
                );

                if (!response.ok) {
                    throw new Error(
                        `Erreur HTTP ${response.status}`
                    );
                }

                const data =
                    await response.json();

                const normalizedMessages =
                    Array.isArray(data)
                        ? data.map((message) =>
                            normalizeMessage(
                                message,
                                Number(message.senderId) ===
                                    senderId
                                    ? bubble.senderName
                                    : currentUser.name
                            )
                        )
                        : [];

                setChatMessages(
                    normalizedMessages
                );

                /*
                 * Marquer les messages reçus
                 * comme lus.
                 */
                await markConversationAsRead(
                    senderId
                );

            } catch (error) {

                console.error(
                    "❌ Erreur chargement conversation :",
                    error
                );

            } finally {

                setChatLoading(false);
            }
        },
        [
            userId,
            normalizeMessage,
            currentUser.name,
            markConversationAsRead,
        ]
    );

    /* ==========================================
       FERMER CONVERSATION
    ========================================== */

    const closeConversation = useCallback(() => {

        setOpenChat(null);
        setChatMessages([]);
        setChatInput("");

    }, []);
    /* ==========================================
       MINIMISER CONVERSATION
    ========================================== */

    const minimizeConversation = useCallback(() => {
        if (!openChat) {
            return;
        }

        /*
         * Remettre la bulle dans l'interface.
         * Elle reste visible même si la fenêtre est fermée.
         */
        setChatBubbles((prev) => {
            const exists = prev.some(
                (bubble) =>
                    Number(bubble.senderId) ===
                    Number(openChat.senderId)
            );

            if (exists) {
                return prev;
            }

            return [
                ...prev,
                {
                    ...openChat,
                    unread: 0,
                },
            ];
        });

        /*
         * Fermer uniquement la fenêtre.
         */
        setOpenChat(null);
        setChatMessages([]);
        setChatInput("");
    }, [openChat]);
    /* ==========================================
       ENVOYER MESSAGE
    ========================================== */

    const sendChatMessage = useCallback(() => {

        const contenu =
            chatInput.trim();

        if (!contenu) {
            return;
        }

        if (!socket) {
            console.warn(
                "⚠️ Socket non connecté"
            );
            return;
        }

        if (!openChat) {
            return;
        }

        const receiverId =
            Number(openChat.senderId);

        if (!receiverId) {
            return;
        }

        /*
         * Envoi au backend.
         *
         * Le backend va :
         * 1. sauvegarder en DB
         * 2. envoyer receive_message
         *    au destinataire
         * 3. envoyer message_sent
         *    à l'expéditeur
         */
        socket.emit("send_message", {

            senderId: Number(userId),

            receiverId,

            contenu,

        });

        /*
         * On vide immédiatement le champ.
         * Le message sera ajouté à la conversation
         * lorsque "message_sent" revient du serveur.
         */
        setChatInput("");

    }, [
        chatInput,
        socket,
        openChat,
        userId,
    ]);

    /* ==========================================
       SOCKET.IO
    ========================================== */

    useEffect(() => {

        if (!userId) {

            console.warn(
                "⚠️ Aucun userId trouvé dans localStorage"
            );

            return;
        }

        const s = io(
            "http://localhost:3000",
            {
                transports: [
                    "websocket",
                    "polling",
                ],
                withCredentials: true,
            }
        );

        const institutId =
            Number(
                localStorage.getItem(
                    "institutId"
                )
            );

        /* ======================================
           UTILISATEUR EN LIGNE
        ====================================== */

        s.emit(
            "user_online",
            {
                userId,
                institutId,
            }
        );

        /* ======================================
           ONLINE LIST
        ====================================== */

        s.on(
            "online_list",
            ({ users }) => {

                setOnlineUsers(
                    Array.isArray(users)
                        ? users
                        : []
                );
            }
        );

        /* ======================================
           USER ONLINE
        ====================================== */

        s.on(
            "user_online",
            ({ userId: id }) => {

                setOnlineUsers((prev) =>
                    prev.includes(id)
                        ? prev
                        : [
                            ...prev,
                            id,
                        ]
                );
            }
        );

        /* ======================================
           USER OFFLINE
        ====================================== */

        s.on(
            "user_offline",
            ({ userId: id }) => {

                setOnlineUsers((prev) =>
                    prev.filter(
                        (user) =>
                            user !== id
                    )
                );
            }
        );

        /* ======================================
           💬 MESSAGE REÇU
        ====================================== */

        s.on(
            "receive_message",
            async (msg) => {

                console.log(
                    "📩 Nouveau message reçu :",
                    msg
                );

                const normalized =
                    normalizeMessage(msg);

                const senderId =
                    Number(
                        normalized.senderId
                    );

                /*
                 * Vérifier si la conversation
                 * avec cet utilisateur est déjà
                 * ouverte.
                 */
                const currentChat =
                    openChatRef.current;

                const isCurrentConversation =
                    currentChat &&
                    Number(
                        currentChat.senderId
                    ) === senderId;

                /* =============================
                   SI CHAT OUVERT
                ============================= */

                if (
                    isCurrentConversation
                ) {

                    /*
                     * Ajouter directement le
                     * nouveau message dans la
                     * conversation.
                     */
                    setChatMessages(
                        (prev) => {

                            /*
                             * Éviter doublon.
                             */
                            const exists =
                                prev.some(
                                    (item) =>
                                        String(
                                            item.id
                                        ) ===
                                        String(
                                            normalized.id
                                        )
                                );

                            if (exists) {
                                return prev;
                            }

                            return [
                                ...prev,
                                normalized,
                            ];
                        }
                    );

                    /*
                     * Comme la conversation est
                     * ouverte, on marque directement
                     * le message comme lu.
                     */
                    try {

                        await fetch(
                            `http://localhost:3000/messages/read/${senderId}/${userId}`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type":
                                        "application/json",
                                },
                            }
                        );

                    } catch (error) {

                        console.error(
                            "Erreur lecture message :",
                            error
                        );
                    }

                    return;
                }

                /* =============================
                   NOTIFICATION
                ============================= */

                setNotifications((prev) => [
                    normalized,
                    ...prev,
                ]);

                /* =============================
                   BULLE MESSENGER
                ============================= */

                setChatBubbles((prev) => {

                    const existing =
                        prev.find(
                            (bubble) =>
                                Number(
                                    bubble.senderId
                                ) === senderId
                        );

                    /*
                     * Une bulle existe déjà.
                     */
                    if (existing) {

                        return prev.map(
                            (bubble) =>
                                Number(
                                    bubble.senderId
                                ) === senderId
                                    ? {
                                        ...bubble,

                                        ...normalized,

                                        unread:
                                            (
                                                bubble.unread ||
                                                0
                                            ) + 1,
                                    }
                                    : bubble
                        );
                    }

                    /*
                     * Nouvelle bulle.
                     */
                    return [
                        ...prev,
                        {
                            ...normalized,
                            unread: 1,
                        },
                    ];
                });
            }
        );

        /* ======================================
           💬 MESSAGE ENVOYÉ
        ====================================== */

        s.on(
            "message_sent",
            (msg) => {

                console.log(
                    "📤 Message envoyé :",
                    msg
                );

                const normalized =
                    normalizeMessage(
                        msg,
                        currentUser.name
                    );

                /*
                 * Ajouter le message à la
                 * conversation ouverte.
                 */
                setChatMessages((prev) => {

                    const exists =
                        prev.some(
                            (item) =>
                                String(
                                    item.id
                                ) ===
                                String(
                                    normalized.id
                                )
                        );

                    if (exists) {
                        return prev;
                    }

                    /*
                     * Vérifier que ce message
                     * appartient bien au chat
                     * actuellement ouvert.
                     */
                    const currentChat =
                        openChatRef.current;

                    if (
                        !currentChat ||
                        Number(
                            currentChat.senderId
                        ) !==
                        Number(
                            normalized.receiverId
                        )
                    ) {
                        return prev;
                    }

                    return [
                        ...prev,
                        normalized,
                    ];
                });
            }
        );

        /* ======================================
           NOUVEL ÉTUDIANT
        ====================================== */

        s.on(
            "nouvel_etudiant",
            (data) => {

                addNotification({
                    type: "etudiant",

                    title:
                        "Compte étudiant complété",

                    message:
                        data.message,
                });
            }
        );

        /* ======================================
           RÉCLAMATION SUPER ADMIN
        ====================================== */

        s.on(
            `reclamation_maj_${userId}`,
            (rec) => {

                addNotification({

                    type:
                        "reclamation",

                    title:
                        "Mise à jour de votre réclamation",

                    message:
                        rec.reponseSuperAdmin
                            ? `"${rec.titre}" : ${rec.reponseSuperAdmin}`
                            : `Statut de "${rec.titre}" changé en ${rec.statut}`,
                });
            }
        );

        /* ======================================
           RÉCLAMATION INTERNE
        ====================================== */

        s.on(
            `reclamation_interne_${userId}`,
            (rec) => {

                addNotification({

                    type:
                        "reclamation_interne",

                    title:
                        "Nouvelle réclamation reçue",

                    message:
                        `${rec.responsable?.nom ||
                        "Un responsable"
                        } : ${rec.titre}`,
                });
            }
        );

        /* ======================================
           RÉPONSE ADMIN
        ====================================== */

        s.on(
            `reclamation_interne_maj_${userId}`,
            (rec) => {

                addNotification({

                    type:
                        "reclamation_interne",

                    title:
                        "Mise à jour de votre réclamation",

                    message:
                        rec.reponseAdmin
                            ? `"${rec.titre}" : ${rec.reponseAdmin}`
                            : `Statut de "${rec.titre}" changé en ${rec.statut}`,
                });
            }
        );

        /* ======================================
           ALERTE CAPTEUR
        ====================================== */

        s.on(
            "alerte_capteur",
            (data) => {

                addNotification({

                    type: "capteur",

                    title:
                        `Alerte capteur — ${data.salleNom}`,

                    message:
                        data.message,
                });
            }
        );

        setSocket(s);

        /* ======================================
           CLEANUP
        ====================================== */

        return () => {

            s.removeAllListeners();

            s.disconnect();

            setSocket(null);
        };

    }, [
        userId,
        addNotification,
        normalizeMessage,
        currentUser.name,
    ]);

    /* ==========================================
       UNREAD COUNT
    ========================================== */

    const unreadCount =
        notifications.filter(
            (notification) =>
                !notification.lu
        ).length;

    /* ==========================================
       RENDER
    ========================================== */

    return (

        <SocketContext.Provider
            value={{

                socket,

                onlineUsers,

                notifications,

                unreadCount,

                addNotification,

                markAllRead,

                removeNotification,

                /*
                 * Chat
                 */
                chatBubbles,

                openChat,

                chatMessages,

                chatInput,

                setChatInput,

                chatLoading,

                openConversation,

                closeConversation,

                closeChatBubble,

                sendChatMessage,

            }}
        >

            {children}

            {/* =====================================
                🔔 TOASTS CLASSIQUES
            ====================================== */}

            {createPortal(

                <div className="global-toast-container">

                    {toasts.map(
                        (toast) => (

                            <div
                                key={toast.id}
                                className="global-toast"
                                onClick={() =>
                                    removeToast(
                                        toast.id
                                    )
                                }
                            >

                                <div
                                    className={`global-toast-icon toast-${toast.type}`}
                                >

                                    {toast.type ===
                                        "etudiant" && (
                                            <FaUserGraduate
                                                size={14}
                                            />
                                        )}

                                    {toast.type ===
                                        "reclamation" && (
                                            <FaExclamationTriangle
                                                size={14}
                                            />
                                        )}

                                    {toast.type ===
                                        "reclamation_interne" && (
                                            <FaInbox
                                                size={14}
                                            />
                                        )}

                                    {toast.type ===
                                        "capteur" && (
                                            <FaExclamationTriangle
                                                size={14}
                                            />
                                        )}

                                </div>

                                <div className="global-toast-content">

                                    <p className="global-toast-title">
                                        {toast.title}
                                    </p>

                                    <p className="global-toast-msg">
                                        {toast.message}
                                    </p>

                                </div>

                                <button
                                    className="global-toast-close"
                                    onClick={(e) => {

                                        e.stopPropagation();

                                        removeToast(
                                            toast.id
                                        );

                                    }}
                                >

                                    <FaTimes
                                        size={10}
                                    />

                                </button>

                            </div>
                        )
                    )}

                </div>,

                document.body
            )}

            {/* =====================================
                💬 BULLES MESSENGER
            ====================================== */}

            {createPortal(

                <div className="smartclass-chat-bubbles">

                    {chatBubbles.map(
                        (bubble) => (

                            <div
                                key={
                                    bubble.senderId
                                }
                                className="smartclass-chat-wrapper"
                            >

                                {/* BULLE */}

                                <button
                                    className="smartclass-chat-bubble"
                                    onClick={() =>
                                        openConversation(
                                            bubble
                                        )
                                    }
                                    title={
                                        bubble.senderName
                                    }
                                >

                                    {bubble.senderAvatar ? (

                                        <img
                                            src={
                                                bubble.senderAvatar
                                            }
                                            alt={
                                                bubble.senderName
                                            }
                                        />

                                    ) : (

                                        <div className="smartclass-avatar-letter">

                                            {bubble.senderName
                                                ?.charAt(
                                                    0
                                                )
                                                ?.toUpperCase() ||
                                                "U"}

                                        </div>
                                    )}

                                    {/* POINT EN LIGNE */}

                                    <span className="smartclass-online-dot" />

                                    {/* BADGE */}

                                    {bubble.unread >
                                        0 && (

                                            <span className="smartclass-message-count">

                                                {bubble.unread >
                                                    99
                                                    ? "99+"
                                                    : bubble.unread}

                                            </span>
                                        )}

                                </button>

                                {/* PETIT X */}

                                <button
                                    className="smartclass-bubble-close"
                                    onClick={() =>
                                        closeChatBubble(
                                            bubble.senderId
                                        )
                                    }
                                >

                                    <FaTimes
                                        size={9}
                                    />

                                </button>

                            </div>
                        )
                    )}

                </div>,

                document.body
            )}

            {/* =====================================
                💬 FENÊTRE CHAT
            ====================================== */}

            {createPortal(

                openChat && (

                    <div className="smartclass-chat-window">

                        {/* =================================
                            HEADER
                        ================================= */}

                        <div className="smartclass-chat-header">

                            <div className="smartclass-chat-user">

                                {openChat.senderAvatar ? (

                                    <img
                                        src={
                                            openChat.senderAvatar
                                        }
                                        alt={
                                            openChat.senderName
                                        }
                                    />

                                ) : (

                                    <div className="smartclass-chat-avatar-letter">

                                        {openChat.senderName
                                            ?.charAt(
                                                0
                                            )
                                            ?.toUpperCase() ||
                                            "U"}

                                    </div>

                                )}

                                <div>

                                    <div className="smartclass-chat-name">

                                        {
                                            openChat.senderName
                                        }

                                    </div>

                                    <div className="smartclass-chat-status">

                                        {onlineUsers.includes(
                                            Number(
                                                openChat.senderId
                                            )
                                        )
                                            ? "En ligne"
                                            : "Hors ligne"}

                                    </div>

                                </div>

                            </div>

                            <div className="smartclass-chat-actions">

                                {/* MINIMISER */}
                                <button
                                    className="smartclass-chat-minimize"
                                    onClick={minimizeConversation}
                                    title="Réduire la conversation"
                                >
                                    <FaMinus size={12} />
                                </button>

                                {/* FERMER */}
                                <button
                                    className="smartclass-chat-close"
                                    onClick={closeConversation}
                                    title="Fermer"
                                >
                                    <FaTimes size={13} />
                                </button>

                            </div>

                        </div>

                        {/* =================================
                            CORPS DES MESSAGES
                        ================================= */}

                        <div className="smartclass-chat-body">

                            {chatLoading ? (

                                <div className="smartclass-chat-loading">

                                    <div className="smartclass-chat-loader" />

                                    <span>
                                        Chargement de la conversation...
                                    </span>

                                </div>

                            ) : chatMessages.length ===
                                0 ? (

                                <div className="smartclass-chat-empty">

                                    <div className="smartclass-chat-empty-avatar">

                                        {openChat.senderName
                                            ?.charAt(
                                                0
                                            )
                                            ?.toUpperCase() ||
                                            "U"}

                                    </div>

                                    <strong>
                                        {
                                            openChat.senderName
                                        }
                                    </strong>

                                    <span>
                                        Aucun message précédent
                                    </span>

                                </div>

                            ) : (

                                <>

                                    {chatMessages.map(
                                        (message) => {

                                            const isMine =
                                                Number(
                                                    message.senderId
                                                ) ===
                                                Number(
                                                    userId
                                                );

                                            return (

                                                <div
                                                    key={
                                                        message.id
                                                    }
                                                    className={`smartclass-message-row ${isMine
                                                        ? "sent-row"
                                                        : "received-row"
                                                        }`}
                                                >

                                                    <div
                                                        className={`smartclass-message ${isMine
                                                            ? "sent"
                                                            : "received"
                                                            }`}
                                                    >

                                                        <div className="smartclass-message-text">

                                                            {message.message}

                                                        </div>

                                                        <div className="smartclass-message-time">

                                                            {message.date
                                                                ? new Date(
                                                                    message.date
                                                                ).toLocaleTimeString(
                                                                    "fr-FR",
                                                                    {
                                                                        hour: "2-digit",
                                                                        minute: "2-digit",
                                                                    }
                                                                )
                                                                : ""}

                                                        </div>

                                                    </div>

                                                </div>
                                            );
                                        }
                                    )}

                                    <div
                                        ref={
                                            messagesEndRef
                                        }
                                    />

                                </>
                            )}

                        </div>

                        {/* =================================
                            INPUT MESSAGE
                        ================================= */}

                        <div className="smartclass-chat-input">

                            <input
                                type="text"
                                value={
                                    chatInput
                                }
                                onChange={(e) =>
                                    setChatInput(
                                        e.target.value
                                    )
                                }
                                onKeyDown={(e) => {

                                    if (
                                        e.key ===
                                        "Enter"
                                    ) {

                                        e.preventDefault();

                                        sendChatMessage();
                                    }
                                }}
                                placeholder="Écrire un message..."
                            />

                            <button
                                onClick={
                                    sendChatMessage
                                }
                                disabled={
                                    !chatInput.trim() ||
                                    !socket
                                }
                                title="Envoyer"
                            >

                                <FaPaperPlane
                                    size={14}
                                />

                            </button>

                        </div>

                    </div>
                ),

                document.body
            )}

        </SocketContext.Provider>
    );
}

export function useSocketContext() {

    const ctx =
        useContext(SocketContext);

    if (!ctx) {

        throw new Error(
            "useSocketContext doit être utilisé dans un SocketProvider"
        );
    }

    return ctx;
}

