import { useEffect, useState, useMemo, useRef } from "react";
import axios from "axios";
import {
    FaExclamationTriangle, FaPlus, FaTimes, FaSearch,
    FaEye, FaSort, FaSortUp, FaSortDown, FaFilePdf,
    FaFileExcel, FaFilter, FaCheckCircle, FaClock,
    FaTimesCircle, FaSpinner, FaTag, FaAlignLeft,
    FaBolt, FaInbox, FaPaperPlane, FaChevronDown
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
import { useSocketContext } from "../../context/SocketContext";
import "./GestionReclamationsResponsable.css";

const API_URL = "http://localhost:3000";
const SWAL_DARK = { background: "#1a1d2e", color: "#f1f5f9" };

const STATUT_CONFIG = {
    ouverte: { label: "En attente", color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.25)", icon: <FaClock /> },
    en_cours: { label: "En cours", color: "#2563eb", bg: "rgba(37,99,235,0.12)", border: "rgba(37,99,235,0.25)", icon: <FaSpinner /> },
    resolue: { label: "Résolue", color: "#10b981", bg: "rgba(16,185,129,0.12)", border: "rgba(16,185,129,0.25)", icon: <FaCheckCircle /> },
    rejetee: { label: "Rejetée", color: "#f87171", bg: "rgba(248,113,113,0.12)", border: "rgba(248,113,113,0.25)", icon: <FaTimesCircle /> },
    transferee: { label: "Transférée au Super Admin", color: "#818cf8", bg: "rgba(129,140,248,0.12)", border: "rgba(129,140,248,0.25)", icon: <FaExclamationTriangle /> },
};

const PRIORITE_CONFIG = {
    basse: { label: "Basse", color: "#10b981", bg: "rgba(16,185,129,0.1)" },
    moyenne: { label: "Moyenne", color: "#2563eb", bg: "rgba(37,99,235,0.1)" },
    haute: { label: "Haute", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
    urgente: { label: "Urgente", color: "#f87171", bg: "rgba(248,113,113,0.1)" },
};

const CATEGORIES = ["technique", "compte", "materiel", "autre"];
const PRIORITES = ["basse", "moyenne", "haute", "urgente"];

const INITIAL_FORM = {
    titre: "", description: "", categorie: "technique", priorite: "moyenne",
};

function CustomSelect({ value, onChange, options, icon: Icon, className = "" }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const current = options.find((o) => o.value === value);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (ref.current && !ref.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className={`rec-select-wrapper ${className}`} ref={ref}>
            <button
                type="button"
                className={`rec-select-trigger ${open ? "open" : ""}`}
                onClick={() => setOpen((o) => !o)}
            >
                {Icon && <Icon className="rec-select-icon" />}
                <span className="rec-select-value">
                    {current?.label || "Sélectionner"}
                </span>
                <FaChevronDown className={`rec-select-chevron ${open ? "rotated" : ""}`} />
            </button>
            <AnimatePresence>
                {open && (
                    <motion.ul
                        className="rec-select-list"
                        initial={{ opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={{ duration: 0.15 }}
                    >
                        {options.map((o) => (
                            <li
                                key={o.value}
                                className={`rec-select-option ${o.value === value ? "active" : ""}`}
                                onClick={() => {
                                    onChange(o.value);
                                    setOpen(false);
                                }}
                            >
                                {o.color && (
                                    <span
                                        className="rec-select-dot"
                                        style={{ background: o.color }}
                                    />
                                )}
                                {o.label}
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function GestionReclamationsResponsable() {
    const [reclamations, setReclamations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showFormModal, setShowFormModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedRec, setSelectedRec] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [filterStatut, setFilterStatut] = useState("tous");
    const [filterPriorite, setFilterPriorite] = useState("tous");
    const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    const token = localStorage.getItem("token");
    const { socket } = useSocketContext();
    const responsableId = Number(localStorage.getItem("userId"));

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/reclamations-internes/mine`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setReclamations(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error(err);
            Swal.fire({
                icon: "error", title: "Erreur de chargement",
                text: "Impossible de charger vos réclamations.",
                ...SWAL_DARK, confirmButtonColor: "#2563eb",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    useEffect(() => {
        if (!socket || !responsableId) return;

        const handler = (recMiseAJour) => {
            setReclamations((prev) =>
                prev.map((r) => (r.id === recMiseAJour.id ? recMiseAJour : r))
            );
        };

        socket.on(`reclamation_interne_maj_${responsableId}`, handler);

        return () => { socket.off(`reclamation_interne_maj_${responsableId}`, handler); };
    }, [socket, responsableId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");
        if (!form.titre.trim()) {
            setFormError("Le titre est obligatoire.");
            return;
        }
        if (form.description.trim().length < 10) {
            setFormError("La description doit contenir au moins 10 caractères.");
            return;
        }
        setSubmitting(true);
        try {
            await axios.post(`${API_URL}/reclamations-internes`, form, {
                headers: { Authorization: `Bearer ${token}` },
            });
            Swal.fire({
                icon: "success", title: "Réclamation envoyée !",
                text: "Votre réclamation a été transmise à l'administrateur.",
                ...SWAL_DARK, confirmButtonColor: "#2563eb",
                timer: 2500, timerProgressBar: true,
            });
            closeFormModal();
            fetchData();
        } catch (err) {
            setFormError(err.response?.data?.message || "Erreur lors de l'envoi.");
        } finally {
            setSubmitting(false);
        }
    };

    const closeFormModal = () => {
        setForm(INITIAL_FORM);
        setFormError("");
        setShowFormModal(false);
    };

    const viewDetails = (rec) => {
        setSelectedRec(rec);
        setShowDetailModal(true);
    };

    const requestSort = (key) => {
        setSortConfig((prev) => ({
            key,
            direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
        }));
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="rec-sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="rec-sort-icon active" />
            : <FaSortDown className="rec-sort-icon active" />;
    };

    const processed = useMemo(() => {
        let data = [...reclamations];
        if (searchTerm)
            data = data.filter((r) =>
                `${r.titre} ${r.description} ${r.categorie}`
                    .toLowerCase().includes(searchTerm.toLowerCase())
            );
        if (filterStatut !== "tous")
            data = data.filter((r) => r.statut === filterStatut);
        if (filterPriorite !== "tous")
            data = data.filter((r) => r.priorite === filterPriorite);
        data.sort((a, b) => {
            const vA = a[sortConfig.key] ?? "";
            const vB = b[sortConfig.key] ?? "";
            if (vA < vB) return sortConfig.direction === "asc" ? -1 : 1;
            if (vA > vB) return sortConfig.direction === "asc" ? 1 : -1;
            return 0;
        });
        return data;
    }, [reclamations, searchTerm, filterStatut, filterPriorite, sortConfig]);

    const totalPages = Math.ceil(processed.length / ITEMS_PER_PAGE);
    const paginated = processed.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const stats = useMemo(() => ({
        total: reclamations.length,
        ouverte: reclamations.filter((r) => r.statut === "ouverte").length,
        en_cours: reclamations.filter((r) => r.statut === "en_cours").length,
        resolue: reclamations.filter((r) => r.statut === "resolue").length,
        rejetee: reclamations.filter((r) => r.statut === "rejetee").length,
    }), [reclamations]);

    const exportPDF = () => {
        const doc = new jsPDF();
        doc.text("SmartClass - Mes Réclamations", 14, 20);
        autoTable(doc, {
            head: [["Titre", "Catégorie", "Priorité", "Statut", "Date"]],
            body: processed.map((r) => [
                r.titre,
                r.categorie,
                PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                STATUT_CONFIG[r.statut]?.label || r.statut,
                new Date(r.createdAt).toLocaleDateString("fr-FR"),
            ]),
            startY: 30,
            headStyles: { fillColor: [37, 99, 235] },
        });
        doc.save("Reclamations.pdf");
    };

    const exportExcel = () => {
        const ws = XLSX.utils.json_to_sheet(
            processed.map((r) => ({
                Titre: r.titre,
                Catégorie: r.categorie,
                Priorité: PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                Statut: STATUT_CONFIG[r.statut]?.label || r.statut,
                Description: r.description,
                Date: new Date(r.createdAt).toLocaleDateString("fr-FR"),
            }))
        );
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Reclamations");
        XLSX.writeFile(wb, "Reclamations.xlsx");
    };

    return (
        <div className="rec-page">
            <div className="rec-stats-row">
                {[
                    { label: "Total", value: stats.total, color: "#2563eb", key: "tous" },
                    { label: "En attente", value: stats.ouverte, color: "#f59e0b", key: "ouverte" },
                    { label: "En cours", value: stats.en_cours, color: "#2563eb", key: "en_cours" },
                    { label: "Résolues", value: stats.resolue, color: "#10b981", key: "resolue" },
                    { label: "Rejetées", value: stats.rejetee, color: "#f87171", key: "rejetee" },
                ].map((s) => (
                    <motion.div
                        key={s.key}
                        className={`rec-stat-card ${filterStatut === s.key ? "active" : ""}`}
                        onClick={() => { setFilterStatut(s.key); setCurrentPage(1); }}
                        whileHover={{ translateY: -3 }}
                        style={filterStatut === s.key
                            ? { borderColor: s.color, boxShadow: `0 0 16px ${s.color}22` }
                            : {}
                        }
                    >
                        <div className="rec-stat-value" style={{ color: s.color }}>{s.value}</div>
                        <div className="rec-stat-label">{s.label}</div>
                    </motion.div>
                ))}
            </div>

            <div className="rec-controls">
                <div className="rec-search-wrapper">
                    <FaSearch className="rec-search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher une réclamation..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        className="rec-search-input"
                    />
                    {searchTerm && (
                        <button className="rec-search-clear-btn" onClick={() => setSearchTerm("")}>
                            <FaTimes />
                        </button>
                    )}
                </div>

                <div className="rec-actions-group">
                    <CustomSelect
                        icon={FaFilter}
                        value={filterPriorite}
                        onChange={(val) => { setFilterPriorite(val); setCurrentPage(1); }}
                        className="rec-select-priorite"
                        options={[
                            { value: "tous", label: "Toutes priorités" },
                            ...PRIORITES.map((p) => ({
                                value: p,
                                label: PRIORITE_CONFIG[p].label,
                                color: PRIORITE_CONFIG[p].color,
                            })),
                        ]}
                    />

                    <button className="rec-btn-add" onClick={() => setShowFormModal(true)}>
                        <FaPlus /> <span>Signaler un problème</span>
                    </button>
                    <button className="rec-export-btn pdf" onClick={exportPDF} disabled={processed.length === 0}>
                        <FaFilePdf /> <span>PDF</span>
                    </button>
                    <button className="rec-export-btn excel" onClick={exportExcel} disabled={processed.length === 0}>
                        <FaFileExcel /> <span>Excel</span>
                    </button>
                </div>
            </div>

            <div className="rec-table-wrapper">
                <table className="rec-table">
                    <thead>
                        <tr>
                            <th onClick={() => requestSort("titre")} className="rec-th-sort">
                                Titre {getSortIcon("titre")}
                            </th>
                            <th onClick={() => requestSort("categorie")} className="rec-th-sort">
                                Catégorie {getSortIcon("categorie")}
                            </th>
                            <th onClick={() => requestSort("priorite")} className="rec-th-sort">
                                Priorité {getSortIcon("priorite")}
                            </th>
                            <th onClick={() => requestSort("statut")} className="rec-th-sort">
                                Statut {getSortIcon("statut")}
                            </th>
                            <th onClick={() => requestSort("createdAt")} className="rec-th-sort">
                                Date {getSortIcon("createdAt")}
                            </th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            [...Array(3)].map((_, i) => (
                                <tr key={i} className="rec-skeleton-row">
                                    <td><div className="rec-skeleton-cell user-skeleton" /></td>
                                    <td><div className="rec-skeleton-cell short" /></td>
                                    <td><div className="rec-skeleton-cell short" /></td>
                                    <td><div className="rec-skeleton-cell short" /></td>
                                    <td><div className="rec-skeleton-cell short" /></td>
                                    <td><div className="rec-skeleton-cell actions-skeleton" /></td>
                                </tr>
                            ))
                        ) : paginated.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="rec-empty-state">
                                    <div className="rec-empty-inner">
                                        <FaInbox className="rec-empty-icon" />
                                        <p>{searchTerm || filterStatut !== "tous"
                                            ? "Aucune réclamation ne correspond à vos filtres"
                                            : "Aucune réclamation envoyée pour le moment"
                                        }</p>
                                        {!searchTerm && filterStatut === "tous" && (
                                            <button className="rec-btn-add" onClick={() => setShowFormModal(true)}>
                                                <FaPlus /> Signaler un problème
                                            </button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            <AnimatePresence>
                                {paginated.map((rec) => {
                                    const sc = STATUT_CONFIG[rec.statut] || STATUT_CONFIG.ouverte;
                                    const pc = PRIORITE_CONFIG[rec.priorite] || PRIORITE_CONFIG.moyenne;
                                    return (
                                        <motion.tr
                                            key={rec.id}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            exit={{ opacity: 0 }}
                                        >
                                            <td>
                                                <div className="rec-user-cell">
                                                    <div className="rec-avatar">
                                                        <FaExclamationTriangle />
                                                    </div>
                                                    <div className="rec-user-info">
                                                        <span className="rec-user-name">{rec.titre}</span>
                                                        <span className="rec-user-sub">
                                                            {rec.description.length > 45
                                                                ? rec.description.substring(0, 45) + "…"
                                                                : rec.description}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span className="rec-categorie-tag">{rec.categorie}</span>
                                            </td>
                                            <td>
                                                <span
                                                    className="rec-priorite-badge"
                                                    style={{ color: pc.color, background: pc.bg }}
                                                >
                                                    <FaBolt size={9} /> {pc.label}
                                                </span>
                                            </td>
                                            <td>
                                                <span
                                                    className="rec-statut-badge"
                                                    style={{
                                                        color: sc.color,
                                                        background: sc.bg,
                                                        borderColor: sc.border,
                                                    }}
                                                >
                                                    {sc.icon} {sc.label}
                                                </span>
                                            </td>
                                            <td className="rec-date-td">
                                                {new Date(rec.createdAt).toLocaleDateString("fr-FR")}
                                            </td>
                                            <td className="rec-td-actions">
                                                <button
                                                    className="rec-action-btn view"
                                                    onClick={() => viewDetails(rec)}
                                                    title="Voir détails"
                                                >
                                                    <FaEye />
                                                </button>
                                            </td>
                                        </motion.tr>
                                    );
                                })}
                            </AnimatePresence>
                        )}
                    </tbody>
                </table>
            </div>

            {!loading && totalPages > 1 && (
                <div className="rec-pagination">
                    <span className="rec-pagination-info">
                        {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                        {Math.min(currentPage * ITEMS_PER_PAGE, processed.length)} sur {processed.length}
                    </span>
                    <div className="rec-pagination-controls">
                        <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="rec-page-arrow">«</button>
                        <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1} className="rec-page-arrow">&lt;</button>
                        <div className="rec-page-numbers">
                            {[...Array(totalPages)].map((_, i) => {
                                const page = i + 1;
                                const show = page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                                const dots = Math.abs(page - currentPage) === 2 && page !== 1 && page !== totalPages;
                                if (dots) return <span key={i} className="rec-page-dots">…</span>;
                                if (!show) return null;
                                return (
                                    <button
                                        key={i}
                                        onClick={() => setCurrentPage(page)}
                                        className={`rec-page-item ${currentPage === page ? "active" : ""}`}
                                    >
                                        {page}
                                    </button>
                                );
                            })}
                        </div>
                        <button onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage === totalPages} className="rec-page-arrow">&gt;</button>
                        <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="rec-page-arrow">»</button>
                    </div>
                </div>
            )}

            <AnimatePresence>
                {showFormModal && (
                    <motion.div
                        className="rec-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={closeFormModal}
                    >
                        <motion.div
                            className="rec-modal rec-glass"
                            initial={{ opacity: 0, y: 30, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.96 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="rec-modal-header">
                                <div className="rec-modal-title">
                                    <div className="rec-modal-title-icon">
                                        <FaExclamationTriangle />
                                    </div>
                                    <h3>Signaler un problème à l'administrateur</h3>
                                </div>
                                <button className="rec-modal-close" onClick={closeFormModal}>
                                    <FaTimes />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="rec-form">
                                <div className="rec-field">
                                    <label>Titre *</label>
                                    <div className="rec-input-wrap">
                                        <FaTag className="rec-field-icon" />
                                        <input
                                            type="text"
                                            placeholder="Ex : Salle B302 en désordre"
                                            value={form.titre}
                                            onChange={(e) => setForm({ ...form, titre: e.target.value })}
                                            required
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>

                                <div className="rec-form-row">
                                    <div className="rec-field">
                                        <label>Catégorie</label>
                                        <CustomSelect
                                            icon={FaFilter}
                                            value={form.categorie}
                                            onChange={(val) => setForm({ ...form, categorie: val })}
                                            className="rec-select-priorite"
                                            options={CATEGORIES.map((c) => ({
                                                value: c,
                                                label: c.charAt(0).toUpperCase() + c.slice(1),
                                            }))}
                                        />
                                    </div>
                                    <div className="rec-field">
                                        <label>Priorité</label>
                                        <CustomSelect
                                            icon={FaBolt}
                                            value={form.priorite}
                                            onChange={(val) => setForm({ ...form, priorite: val })}
                                            className="rec-select-priorite"
                                            options={PRIORITES.map((p) => ({
                                                value: p,
                                                label: PRIORITE_CONFIG[p].label,
                                                color: PRIORITE_CONFIG[p].color,
                                            }))}
                                        />
                                    </div>
                                </div>

                                <div className="rec-field">
                                    <label>Description *</label>
                                    <div className="rec-textarea-wrap">
                                        <FaAlignLeft className="rec-textarea-icon" />
                                        <textarea
                                            className="rec-textarea"
                                            placeholder="Décrivez le problème en détail (min. 10 caractères)..."
                                            value={form.description}
                                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                                            rows={4}
                                            required
                                        />
                                    </div>
                                </div>

                                {formError && <div className="rec-error-msg">⚠️ {formError}</div>}

                                <div className="rec-form-actions">
                                    <button type="button" className="rec-btn-cancel" onClick={closeFormModal}>
                                        Annuler
                                    </button>
                                    <button type="submit" className="rec-btn-submit" disabled={submitting}>
                                        {submitting
                                            ? <><span className="rec-btn-spinner" /> Envoi en cours...</>
                                            : <><FaPaperPlane size={12} /> Envoyer la réclamation</>
                                        }
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showDetailModal && selectedRec && (
                    <motion.div
                        className="rec-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowDetailModal(false)}
                    >
                        <motion.div
                            className="rec-modal rec-glass"
                            initial={{ opacity: 0, y: 30, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.96 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="rec-modal-header">
                                <div className="rec-modal-title">
                                    <div className="rec-modal-title-icon">
                                        <FaEye />
                                    </div>
                                    <h3>Détail de la réclamation</h3>
                                </div>
                                <button className="rec-modal-close" onClick={() => setShowDetailModal(false)}>
                                    <FaTimes />
                                </button>
                            </div>

                            <div className="rec-details-body">
                                <div className="rec-details-identity">
                                    <div className="rec-details-avatar">
                                        <FaExclamationTriangle />
                                    </div>
                                    <h4>{selectedRec.titre}</h4>
                                    <span className="rec-details-tag">
                                        #{selectedRec.id}
                                    </span>
                                </div>

                                <div className="rec-details-grid">
                                    <div className="rec-details-card">
                                        <span className="rec-details-label">🗂️ Catégorie</span>
                                        <span className="rec-details-value">
                                            {selectedRec.categorie.charAt(0).toUpperCase() + selectedRec.categorie.slice(1)}
                                        </span>
                                    </div>
                                    <div className="rec-details-card">
                                        <span className="rec-details-label">⚡ Priorité</span>
                                        <span
                                            className="rec-details-value"
                                            style={{ color: PRIORITE_CONFIG[selectedRec.priorite]?.color }}
                                        >
                                            {PRIORITE_CONFIG[selectedRec.priorite]?.label || selectedRec.priorite}
                                        </span>
                                    </div>
                                    <div className="rec-details-card">
                                        <span className="rec-details-label">📌 Statut</span>
                                        <span
                                            className="rec-statut-badge"
                                            style={{
                                                color: STATUT_CONFIG[selectedRec.statut]?.color,
                                                background: STATUT_CONFIG[selectedRec.statut]?.bg,
                                                borderColor: STATUT_CONFIG[selectedRec.statut]?.border,
                                            }}
                                        >
                                            {STATUT_CONFIG[selectedRec.statut]?.icon}
                                            {STATUT_CONFIG[selectedRec.statut]?.label}
                                        </span>
                                    </div>
                                    <div className="rec-details-card">
                                        <span className="rec-details-label">📅 Date</span>
                                        <span className="rec-details-value">
                                            {new Date(selectedRec.createdAt).toLocaleDateString("fr-FR")}
                                        </span>
                                    </div>
                                    <div className="rec-details-card full-width">
                                        <span className="rec-details-label">📝 Description</span>
                                        <span className="rec-details-value">{selectedRec.description}</span>
                                    </div>

                                    {selectedRec.reponseAdmin && (
                                        <div className="rec-details-card full-width rec-reponse-card">
                                            <span className="rec-details-label">💬 Réponse de l'administrateur</span>
                                            <span className="rec-details-value">{selectedRec.reponseAdmin}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}