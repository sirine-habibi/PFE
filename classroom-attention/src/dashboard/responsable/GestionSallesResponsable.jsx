import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    FaSchool, FaUsers, FaLayerGroup, FaVideo, FaInfoCircle,
    FaSearch, FaEdit, FaTrash, FaSort, FaSortUp, FaSortDown,
    FaTimes, FaDoorOpen, FaCamera, FaBan, FaWifi, FaEye, FaExclamationTriangle,
    FaThermometerHalf, FaTint, FaSun, FaVolumeUp,
} from "react-icons/fa";
import Swal from "sweetalert2";
import VideoPlayer from "../admin/VideoPlayer";
import "./GestionSallesResponsable.css";


const API_URL = "http://localhost:3000";


const swalTheme = {
    background: "#151A21",
    color: "#E8EBF0",
    confirmButtonColor: "#3B66E0",
};


const typeLabels = {
    cours: "Salle de cours",
    labo: "Laboratoire TP",
    amphi: "Amphithéâtre",
};


// Ton visuel par type (classes CSS). Repli sur "cours" si le type est inconnu.
const toneOf = (type) => (typeLabels[type] ? type : "cours");


const formatAlerte = (a) =>
    `${a.capteurLabel} : ${a.valeur} ${a.unite} (min ${a.seuilMin ?? "—"} / max ${a.seuilMax ?? "—"})`;


const ALERT_ICONS = {
    temperature: FaThermometerHalf,
    humidite: FaTint,
    luminosite: FaSun,
    audio_peak_to_peak: FaVolumeUp,
};


const timeAgoShort = (d) => {
    if (!d) return "";
    const s = Math.floor((Date.now() - new Date(d)) / 1000);
    if (s < 60) return "à l'instant";
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    return new Date(d).toLocaleDateString("fr-FR");
};


// Regroupe les alertes par capteur : on garde la plus récente + le nombre de relevés
const groupAlertes = (list) => {
    const map = new Map();
    list.forEach((a) => {
        const cur = map.get(a.capteur);
        if (!cur) return map.set(a.capteur, { ...a, count: 1 });
        const newer = new Date(a.createdAt || 0) >= new Date(cur.createdAt || 0);
        map.set(a.capteur, { ...(newer ? a : cur), count: cur.count + 1 });
    });
    return [...map.values()];
};


function GestionSallesResponsable() {
    const [salles, setSalles] = useState([]);
    const [camerasDisponibles, setCamerasDisponibles] = useState([]);
    const [nom, setNom] = useState("");
    const [capacite, setCapacite] = useState("");
    const [type, setType] = useState("");
    const [selectedCameraId, setSelectedCameraId] = useState("");
    const [description, setDescription] = useState("");
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [filterType, setFilterType] = useState("all");
    const [editId, setEditId] = useState(null);
    const [selectedCamForLive, setSelectedCamForLive] = useState(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(5);
    const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
    const [isDispoModalOpen, setIsDispoModalOpen] = useState(false);
    const [sallesDisponibles, setSallesDisponibles] = useState([]);
    const [loadingDispo, setLoadingDispo] = useState(false);


    const token = localStorage.getItem("token");
    const institutId = localStorage.getItem("institutId");
    const videoRef = useRef(null);
    const [iotSalleId, setIotSalleId] = useState(null);
    const salleIot = salles.find((s) => s.id === iotSalleId);


    const [alertesActives, setAlertesActives] = useState([]);


    const fetchAlertes = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/capteurs/alertes?resolue=false`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setAlertesActives(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement alertes", err);
        }
    }, [token]);


    const getAlertes = (salle) => {
        if (salle.deviceStatus !== "online") return [];
        return groupAlertes(alertesActives.filter((a) => a.salleId === salle.id));
    };
    const alertesIot = salleIot ? getAlertes(salleIot) : [];


    const fetchSalles = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/responsable/salles`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.status === 401) {
                Swal.fire({
                    icon: "error",
                    title: "Session expirée",
                    text: "Veuillez vous reconnecter.",
                    ...swalTheme,
                }).then(() => {
                    localStorage.removeItem("token");
                    window.location.href = "/login";
                });
                return;
            }
            const data = await res.json();
            setSalles(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement salles", err);
        }
    }, [token]);


    const fetchCameras = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/cameras/institut/${institutId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            const dispos = Array.isArray(data)
                ? data.filter((cam) => !cam.salle || cam.salle === null)
                : [];
            setCamerasDisponibles(dispos);
        } catch (err) {
            console.error("Erreur chargement caméras", err);
        }
    }, [token, institutId]);


    useEffect(() => {
        fetchSalles();
        fetchCameras();
        fetchAlertes();
    }, [fetchSalles, fetchCameras, fetchAlertes]);


    useEffect(() => {
        const interval = setInterval(() => {
            fetchSalles();
            fetchAlertes();
        }, 30000);
        return () => clearInterval(interval);
    }, [fetchSalles, fetchAlertes]);



    const resetForm = () => {
        setNom(""); setCapacite(""); setType("");
        setSelectedCameraId(""); setDescription("");
        setEditId(null); setIsFormModalOpen(false);
        fetchCameras();
    };


    const validateForm = () => {
        if (!nom.trim()) {
            Swal.fire({ icon: "warning", title: "Nom requis", ...swalTheme });
            return false;
        }
        if (!capacite || parseInt(capacite) < 1) {
            Swal.fire({ icon: "warning", title: "Capacité invalide", text: "La capacité doit être supérieure à 0.", ...swalTheme });
            return false;
        }
        if (!type) {
            Swal.fire({ icon: "warning", title: "Type requis", ...swalTheme });
            return false;
        }
        return true;
    };


    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;
        setLoading(true);


        const method = editId ? "PUT" : "POST";
        const url = editId
            ? `${API_URL}/responsable/salles/${editId}`
            : `${API_URL}/responsable/salles`;


        const payload = {
            nom,
            capacite: parseInt(capacite),
            type,
            camera_id: selectedCameraId ? parseInt(selectedCameraId) : null,
            description,
        };


        try {
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(payload),
            });


            if (res.ok) {
                Swal.fire({
                    icon: "success",
                    title: editId ? "Salle mise à jour !" : "Salle créée !",
                    timer: 2000,
                    showConfirmButton: false,
                    ...swalTheme,
                });
                resetForm();
                fetchSalles();
            } else {
                const errorData = await res.json();
                Swal.fire({
                    icon: "error",
                    title: "Erreur",
                    text: errorData.message || "Une erreur est survenue.",
                    ...swalTheme,
                });
            }
        } catch (err) {
            Swal.fire({ icon: "error", title: "Erreur réseau", text: "Serveur injoignable.", ...swalTheme });
        } finally {
            setLoading(false);
        }
    };


    const handleEdit = (salle) => {
        setEditId(salle.id);
        setNom(salle.nom);
        setCapacite(salle.capacite);
        setType(salle.type || "");
        setDescription(salle.description || "");
        if (salle.camera) {
            setCamerasDisponibles((prev) => {
                const exists = prev.find((c) => c.id === salle.camera.id);
                return exists ? prev : [...prev, salle.camera];
            });
            setSelectedCameraId(salle.camera.id.toString());
        } else {
            setSelectedCameraId("");
        }
        setIsFormModalOpen(true);
    };


    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: "Retirer cette salle du département ?",
            text: "Elle redeviendra disponible pour être rattachée à un autre département, mais ne sera pas supprimée de l'institut.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#F26B63",
            cancelButtonColor: "#2A3340",
            confirmButtonText: "Oui, retirer",
            cancelButtonText: "Annuler",
            ...swalTheme,
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_URL}/responsable/salles/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    Swal.fire({
                        title: "Supprimée !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                        ...swalTheme,
                    });
                    fetchSalles();
                    fetchCameras();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        title: "Erreur",
                        text: errorData.message || "Échec de suppression",
                        icon: "error",
                        ...swalTheme,
                    });
                }
            } catch {
                Swal.fire({ title: "Erreur", text: "Échec de suppression", icon: "error", ...swalTheme });
            }
        }
    };


    const requestSort = (key) => {
        let direction = "asc";
        if (sortConfig.key === key && sortConfig.direction === "asc") direction = "desc";
        setSortConfig({ key, direction });
        setCurrentPage(1);
    };


    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="gs-sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="gs-sort-icon active" />
            : <FaSortDown className="gs-sort-icon active" />;
    };


    const sallesFiltrees = salles.filter((s) => {
        const matchSearch = `${s.nom} ${s.type} ${s.capacite}`
            .toLowerCase()
            .includes(search.toLowerCase());
        const matchType = filterType === "all" || s.type === filterType;
        return matchSearch && matchType;
    });


    const sortedSalles = [...sallesFiltrees].sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key])
            return sortConfig.direction === "asc" ? -1 : 1;
        if (a[sortConfig.key] > b[sortConfig.key])
            return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
    });


    const startWebcam = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (videoRef.current) videoRef.current.srcObject = stream;
        } catch (err) {
            console.error("Erreur d'accès à la webcam:", err);
        }
    };


    const openLiveModal = (camera) => {
        setSelectedCamForLive(camera);
        setIsLiveModalOpen(true);
        if (camera.type === "USB") setTimeout(startWebcam, 100);
    };


    const closeLiveModal = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            videoRef.current.srcObject.getTracks().forEach((t) => t.stop());
            videoRef.current.srcObject = null;
        }
        setIsLiveModalOpen(false);
        setSelectedCamForLive(null);
    };


    const fetchSallesDisponibles = async () => {
        setLoadingDispo(true);
        try {
            const res = await fetch(`${API_URL}/responsable/salles/disponibles`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setSallesDisponibles(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement salles disponibles", err);
        } finally {
            setLoadingDispo(false);
        }
    };


    const openDispoModal = () => {
        fetchSallesDisponibles();
        setIsDispoModalOpen(true);
    };


    const handleAssigner = async (id, ancienDepartementNom) => {
        const result = await Swal.fire({
            title: ancienDepartementNom
                ? "Transférer cette salle ?"
                : "Ajouter cette salle à votre département ?",
            html: ancienDepartementNom
                ? `Cette salle appartient actuellement à <b>${ancienDepartementNom}</b>. Elle sera retirée de ce département et rattachée au vôtre.`
                : undefined,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3B66E0",
            cancelButtonColor: "#2A3340",
            confirmButtonText: ancienDepartementNom ? "Oui, transférer" : "Oui, ajouter",
            cancelButtonText: "Annuler",
            ...swalTheme,
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_URL}/responsable/salles/${id}/assigner`, {
                    method: "PATCH",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    Swal.fire({
                        title: "Salle transférée !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                        ...swalTheme,
                    });
                    fetchSallesDisponibles();
                    fetchSalles();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        title: "Erreur",
                        text: errorData.message || "Échec de l'assignation",
                        icon: "error",
                        ...swalTheme,
                    });
                }
            } catch {
                Swal.fire({ title: "Erreur réseau", icon: "error", ...swalTheme });
            }
        }
    };


    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = sortedSalles.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(sortedSalles.length / itemsPerPage);
    const paginate = (pageNumber) => setCurrentPage(pageNumber);


    const stats = {
        total: salles.length,
        avecCamera: salles.filter((s) => s.camera).length,
        sansCamera: salles.filter((s) => !s.camera).length,
    };


    return (
        <div className="gs-container">


            {/* ============ STATS ============ */}
            <section className="gs-stats-row" aria-label="Indicateurs des salles">
                <article className="gs-stat-card">
                    <div className="gs-stat-icon">
                        <FaDoorOpen />
                    </div>
                    <div className="gs-stat-info">
                        <span className="gs-stat-number">{stats.total}</span>
                        <span className="gs-stat-label">Total Salles</span>
                    </div>
                </article>
                <article className="gs-stat-card">
                    <div className="gs-stat-icon">
                        <FaCamera />
                    </div>
                    <div className="gs-stat-info">
                        <span className="gs-stat-number">{stats.avecCamera}</span>
                        <span className="gs-stat-label">Avec Caméra</span>
                    </div>
                </article>
                <article className="gs-stat-card">
                    <div className="gs-stat-icon muted">
                        <FaBan />
                    </div>
                    <div className="gs-stat-info">
                        <span className="gs-stat-number">{stats.sansCamera}</span>
                        <span className="gs-stat-label">Sans Caméra</span>
                    </div>
                </article>
            </section>


            {/* ============ BARRE D'OUTILS ============ */}
            <div className="gs-toolbar">
                <div className={`gs-search-bar ${search ? "has-count" : ""}`}>
                    <FaSearch className="gs-search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher une salle..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                        className="gs-search-input"
                    />
                    {search && (
                        <span className="gs-search-count">{sallesFiltrees.length} résultat(s)</span>
                    )}
                </div>


                <select
                    className="gs-filter-select"
                    value={filterType}
                    onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1); }}
                >
                    <option value="all">Tous les types</option>
                    <option value="cours">Salle de cours</option>
                    <option value="labo">Laboratoire TP</option>
                    <option value="amphi">Amphithéâtre</option>
                </select>


                <button className="gs-btn-dispo" onClick={openDispoModal}>
                    <FaSchool />
                    <span>Salles disponibles</span>
                </button>
            </div>


            {/* ============ TABLEAU ============ */}
            <div className="gs-table-card">
                <div className="gs-table-scroll">
                    <table className="gs-table">
                        <colgroup>
                            <col />
                            <col />
                            <col />
                            <col />
                            <col />
                            <col />
                        </colgroup>
                        <thead>
                            <tr>
                                <th onClick={() => requestSort("nom")} className="gs-th-sort">
                                    <span className="gs-th-label">Salle</span> {getSortIcon("nom")}
                                </th>
                                <th onClick={() => requestSort("capacite")} className="gs-th-sort">
                                    <span className="gs-th-label">Capacité</span> {getSortIcon("capacite")}
                                </th>
                                <th onClick={() => requestSort("type")} className="gs-th-sort">
                                    <span className="gs-th-label">Type</span> {getSortIcon("type")}
                                </th>
                                <th>Caméra</th>
                                <th>Capteur IoT</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="gs-empty-state">
                                        <div className="gs-empty-icon"><FaDoorOpen /></div>
                                        <p>
                                            {search || filterType !== "all"
                                                ? "Aucune salle ne correspond à votre recherche"
                                                : "Aucune salle enregistrée dans votre département"}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map((salle) => {
                                    const tone = toneOf(salle.type);
                                    const alertes = getAlertes(salle);
                                    return (
                                        <tr key={salle.id} className="gs-tr">
                                            <td>
                                                <div className="gs-room-cell">
                                                    <div className={`gs-room-avatar gs-tone-${tone}`}>
                                                        {salle.nom.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="gs-room-info">
                                                        <span className="gs-room-name">{salle.nom}</span>
                                                        <span className="gs-room-sub">
                                                            {typeLabels[salle.type] || salle.type}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="gs-capacity">
                                                    <FaUsers className="gs-cap-icon" />
                                                    <span className="gs-mono">{salle.capacite}</span>
                                                    <span>places</span>
                                                </span>
                                            </td>
                                            <td>
                                                <span className={`gs-type-badge gs-tone-${tone}`}>
                                                    {typeLabels[salle.type] || salle.type}
                                                </span>
                                            </td>
                                            <td>
                                                {salle.camera ? (
                                                    <button
                                                        type="button"
                                                        className="gs-link-btn"
                                                        onClick={() => openLiveModal(salle.camera)}
                                                        title="Voir le flux en direct"
                                                    >
                                                        <span className={`gs-status-dot ${salle.camera.etat === "panne" ? "panne" : "ok"}`} />
                                                        <FaVideo className="gs-inline-icon" />
                                                        <span className="gs-cell-text">{salle.camera.nom}</span>
                                                        {salle.camera.etat === "panne" && (
                                                            <span className="gs-tag-critical">En panne</span>
                                                        )}
                                                    </button>
                                                ) : (
                                                    <span className="gs-muted-text">— Aucune</span>
                                                )}
                                            </td>
                                            <td>
                                                {salle.deviceId ? (
                                                    <div
                                                        className="gs-iot-cell"
                                                        title={salle.deviceStatus === "online" ? "En ligne" : "Hors ligne"}
                                                    >
                                                        <span className={`gs-status-dot ${salle.deviceStatus === "online" ? "ok" : "panne"}`} />
                                                        <FaWifi className="gs-inline-icon" />
                                                        <span className="gs-device-id gs-mono">{salle.deviceId}</span>
                                                        {salle.lastReadings?.temperature !== undefined && (
                                                            <span className="gs-iot-temp gs-mono">{salle.lastReadings.temperature}°C</span>
                                                        )}
                                                        {alertes.length > 0 && (
                                                            <span className="gs-alert-badge" title={alertes.map(formatAlerte).join(" · ")}>
                                                                <FaExclamationTriangle size={9} /> Alerte
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="gs-muted-text">— Non lié</span>
                                                )}
                                            </td>
                                            <td>
                                                <div className="gs-actions">
                                                    {salle.deviceId && (
                                                        <button
                                                            onClick={() => setIotSalleId(salle.id)}
                                                            className="gs-action-btn view"
                                                            title="Voir les mesures du capteur"
                                                        >
                                                            <FaEye />
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleEdit(salle)}
                                                        className="gs-action-btn edit"
                                                        title="Modifier"
                                                    >
                                                        <FaEdit />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(salle.id)}
                                                        className="gs-action-btn delete"
                                                        title="Supprimer"
                                                    >
                                                        <FaTrash />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>


            {/* ============ PAGINATION ============ */}
            {totalPages > 1 && (
                <nav className="gs-pagination" aria-label="Pagination">
                    <button
                        onClick={() => paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="gs-page-btn"
                    >
                        &lt;
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                        <button
                            key={i}
                            onClick={() => paginate(i + 1)}
                            className={`gs-page-btn ${currentPage === i + 1 ? "active" : ""}`}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        onClick={() => paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="gs-page-btn"
                    >
                        &gt;
                    </button>
                </nav>
            )}


            {/* ============ MODAL MODIFIER ============ */}
            {isFormModalOpen && editId && (
                <div
                    className="gs-overlay"
                    onClick={(e) => e.target.className === "gs-overlay" && resetForm()}
                >
                    <div className="gs-modal">
                        <header className="gs-modal-header">
                            <div className="gs-modal-title">
                                <div className="gs-modal-icon"><FaEdit /></div>
                                <div>
                                    <h3>Modifier la Salle</h3>
                                    <span className="gs-modal-subtitle">Mise à jour des informations</span>
                                </div>
                            </div>
                            <button className="gs-modal-close" onClick={resetForm} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        <form onSubmit={handleSubmit} className="gs-form">
                            <div className="gs-form-grid">
                                <div className="gs-field">
                                    <label>Nom Salle *</label>
                                    <div className="gs-input-wrap">
                                        <FaSchool className="gs-field-icon" />
                                        <input
                                            type="text"
                                            placeholder="ex: C102"
                                            value={nom}
                                            onChange={(e) => setNom(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="gs-field">
                                    <label>Capacité *</label>
                                    <div className="gs-input-wrap">
                                        <FaUsers className="gs-field-icon" />
                                        <input
                                            type="number"
                                            placeholder="Places"
                                            value={capacite}
                                            onChange={(e) => setCapacite(e.target.value)}
                                            required
                                            min="1"
                                        />
                                    </div>
                                </div>
                                <div className="gs-field">
                                    <label>Type Salle *</label>
                                    <div className="gs-input-wrap">
                                        <FaLayerGroup className="gs-field-icon" />
                                        <select
                                            value={type}
                                            onChange={(e) => setType(e.target.value)}
                                            required
                                        >
                                            <option value="" disabled hidden>Choisir</option>
                                            <option value="cours">Salle de cours</option>
                                            <option value="labo">Laboratoire TP</option>
                                            <option value="amphi">Amphithéâtre</option>
                                        </select>
                                    </div>
                                </div>
                            </div>


                            <div className="gs-field">
                                <label>Liaison Caméra</label>
                                <div className="gs-input-wrap">
                                    <FaVideo className="gs-field-icon" />
                                    <select
                                        value={selectedCameraId}
                                        onChange={(e) => setSelectedCameraId(e.target.value)}
                                    >
                                        <option value="">-- Assigner une caméra disponible --</option>
                                        {camerasDisponibles.map((cam) => (
                                            <option
                                                key={cam.id}
                                                value={cam.id}
                                                disabled={cam.etat === "panne"}
                                            >
                                                {cam.nom} ({cam.type}){cam.etat === "panne" ? " ⚠️ En panne" : ""}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>


                            <div className="gs-field">
                                <label>Description Complémentaire</label>
                                <div className="gs-input-wrap multiline">
                                    <FaInfoCircle className="gs-field-icon" />
                                    <textarea
                                        rows="2"
                                        placeholder="Informations sur la localisation ou matériels..."
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                    />
                                </div>
                            </div>


                            <div className="gs-form-actions">
                                <button type="button" className="gs-btn-cancel" onClick={resetForm}>
                                    Annuler
                                </button>
                                <button type="submit" className="gs-btn-submit" disabled={loading}>
                                    {loading ? "Traitement..." : "Sauvegarder"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {/* ============ MODAL SALLES DISPONIBLES ============ */}
            {isDispoModalOpen && (
                <div
                    className="gs-overlay"
                    onClick={(e) => e.target.className === "gs-overlay" && setIsDispoModalOpen(false)}
                >
                    <div className="gs-modal">
                        <header className="gs-modal-header">
                            <div className="gs-modal-title">
                                <div className="gs-modal-icon"><FaSchool /></div>
                                <div>
                                    <h3>Salles disponibles</h3>
                                    <span className="gs-modal-subtitle">Salles non assignées dans l'institut</span>
                                </div>
                            </div>
                            <button className="gs-modal-close" onClick={() => setIsDispoModalOpen(false)} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        {loadingDispo ? (
                            <div className="gs-modal-loading">
                                <div className="gs-spinner" />
                                <span>Chargement...</span>
                            </div>
                        ) : sallesDisponibles.length === 0 ? (
                            <div className="gs-empty-state-modal">
                                <FaDoorOpen className="gs-empty-icon-modal" />
                                <p>Toutes les salles de l'institut sont déjà assignées à un département.</p>
                            </div>
                        ) : (
                            <div className="gs-dispo-list">
                                {sallesDisponibles.map((salle) => {
                                    const tone = toneOf(salle.type);
                                    return (
                                        <div key={salle.id} className="gs-dispo-item">
                                            <div className="gs-room-cell">
                                                <div className={`gs-room-avatar gs-tone-${tone}`}>
                                                    {salle.nom.charAt(0).toUpperCase()}
                                                </div>
                                                <div className="gs-room-info">
                                                    <span className="gs-room-name">{salle.nom}</span>
                                                    <span className="gs-room-sub">
                                                        {typeLabels[salle.type] || salle.type} · {salle.capacite} places
                                                        {salle.departement && (
                                                            <> · <span className="gs-dispo-owner">Actuellement : {salle.departement.nom}</span></>
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                            <button
                                                className="gs-btn-assigner"
                                                onClick={() => handleAssigner(salle.id, salle.departement?.nom)}
                                            >
                                                {salle.departement ? "Transférer" : "Ajouter"}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}


            {/* ============ MODAL IOT ============ */}
            {salleIot && (
                <div
                    className="gs-overlay"
                    onClick={(e) => e.target.className === "gs-overlay" && setIotSalleId(null)}
                >
                    <div className="gs-modal">
                        <header className="gs-modal-header">
                            <div className="gs-modal-title">
                                <div className="gs-modal-icon"><FaWifi /></div>
                                <div>
                                    <h3>Capteur IoT</h3>
                                    <span className="gs-modal-subtitle">
                                        {salleIot.nom} · {salleIot.deviceId}
                                    </span>
                                </div>
                            </div>
                            <button className="gs-modal-close" onClick={() => setIotSalleId(null)} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>
                        {alertesIot.length > 0 && (
                            <div className="gs-iot-alertes">
                                <div className="gs-iot-alertes-title">
                                    <FaExclamationTriangle /> {alertesIot.length} capteur{alertesIot.length > 1 ? "s" : ""} hors seuil
                                </div>
                                {alertesIot.map((a) => {
                                    const Icon = ALERT_ICONS[a.capteur] || FaExclamationTriangle;
                                    const tropHaut = a.seuilMax != null && a.valeur > a.seuilMax;
                                    return (
                                        <div key={a.capteur} className="gs-alert-card">
                                            <div className="gs-alert-icon"><Icon /></div>
                                            <div className="gs-alert-main">
                                                <span className="gs-alert-name">{a.capteurLabel}</span>
                                                <span className="gs-alert-limit">
                                                    {tropHaut
                                                        ? `Au-dessus du max (${a.seuilMax} ${a.unite})`
                                                        : `En dessous du min (${a.seuilMin} ${a.unite})`}
                                                </span>
                                            </div>
                                            <div className="gs-alert-side">
                                                <span className="gs-alert-value">{a.valeur} {a.unite}</span>
                                                <span className="gs-alert-meta">
                                                    {a.count > 1 ? `${a.count} relevés · ` : ""}{timeAgoShort(a.createdAt)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        <div className="gs-iot-grid">
                            <div className="gs-iot-card">
                                <span className="gs-iot-label">Statut</span>
                                <span className={`gs-iot-value ${salleIot.deviceStatus === "online" ? "ok" : "panne"}`}>
                                    {salleIot.deviceStatus === "online" ? "En ligne" : "Hors ligne"}
                                </span>
                            </div>
                            <div className="gs-iot-card">
                                <span className="gs-iot-label">Température</span>
                                <span className="gs-iot-value">
                                    {salleIot.lastReadings?.temperature !== undefined
                                        ? `${salleIot.lastReadings.temperature} °C` : "—"}
                                </span>
                            </div>
                            <div className="gs-iot-card">
                                <span className="gs-iot-label">Humidité</span>
                                <span className="gs-iot-value">
                                    {salleIot.lastReadings?.humidite !== undefined
                                        ? `${salleIot.lastReadings.humidite} %` : "—"}
                                </span>
                            </div>
                            <div className="gs-iot-card">
                                <span className="gs-iot-label">Luminosité</span>
                                <span className="gs-iot-value">
                                    {salleIot.lastReadings?.luminosite !== undefined
                                        ? `${salleIot.lastReadings.luminosite} lux` : "—"}
                                </span>
                            </div>
                            <div className="gs-iot-card full">
                                <span className="gs-iot-label">Dernière activité</span>
                                <span className="gs-iot-value">
                                    {salleIot.deviceLastSeen
                                        ? new Date(salleIot.deviceLastSeen).toLocaleString("fr-FR")
                                        : "Jamais"}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}


            {/* ============ MODAL LIVE CAMERA ============ */}
            {isLiveModalOpen && selectedCamForLive && (
                <div className="gs-overlay" onClick={closeLiveModal}>
                    <div
                        className="gs-modal gs-modal-wide"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="gs-modal-header">
                            <div className="gs-modal-title">
                                <div className="gs-modal-icon ok">
                                    <FaVideo />
                                </div>
                                <div>
                                    <h3>Flux en direct</h3>
                                    <span className="gs-modal-subtitle">{selectedCamForLive.nom}</span>
                                </div>
                            </div>
                            <button className="gs-modal-close" onClick={closeLiveModal} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>
                        <div className="gs-live-body">
                            {selectedCamForLive.type === "USB" ? (
                                <video ref={videoRef} autoPlay playsInline className="gs-webcam-video" />
                            ) : (
                                <VideoPlayer camera={selectedCamForLive} />
                            )}
                        </div>
                        <div className="gs-form-actions">
                            <button onClick={closeLiveModal} className="gs-btn-cancel">
                                Arrêter le flux
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}


export default GestionSallesResponsable;