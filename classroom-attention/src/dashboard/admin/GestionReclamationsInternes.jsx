import { useEffect, useState, useMemo } from "react";
import axios from "axios";
import "./GestionReclamationsInternes.css";
import {
    FaExclamationTriangle, FaTimes, FaSearch,
    FaEye, FaSort, FaSortUp, FaSortDown, FaFilePdf,
    FaFileExcel, FaFilter, FaCheckCircle, FaClock,
    FaTimesCircle, FaSpinner, FaInbox, FaShare,
    FaReply, FaUserTie,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
import { useSocketContext } from "../../context/SocketContext";

const API_URL = "http://localhost:3000";
const SWAL_DARK = { background: "#1a1d2e", color: "#f1f5f9" };

const STATUT_CONFIG = {
    ouverte: { label: "En attente", color: "#f97316", bg: "rgba(249,115,22,0.12)", border: "rgba(249,115,22,0.25)", icon: <FaClock /> },
    en_cours: { label: "En cours", color: "#6366f1", bg: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.25)", icon: <FaSpinner /> },
    resolue: { label: "Résolue", color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.25)", icon: <FaCheckCircle /> },
    rejetee: { label: "Rejetée", color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.25)", icon: <FaTimesCircle /> },
    transferee: { label: "Transférée au Super Admin", color: "#a78bfa", bg: "rgba(167,139,250,0.12)", border: "rgba(167,139,250,0.25)", icon: <FaShare /> },
};

const PRIORITE_CONFIG = {
    basse: { label: "Basse", color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
    moyenne: { label: "Moyenne", color: "#6366f1", bg: "rgba(99,102,241,0.1)" },
    haute: { label: "Haute", color: "#f97316", bg: "rgba(249,115,22,0.1)" },
    urgente: { label: "Urgente", color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
};

export default function GestionReclamationsInternes() {
    const [reclamations, setReclamations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedRec, setSelectedRec] = useState(null);
    const [reponse, setReponse] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [filterStatut, setFilterStatut] = useState("tous");
    const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    const token = localStorage.getItem("token");
    const { socket } = useSocketContext();
    const adminId = Number(localStorage.getItem("userId"));

    /* ── FETCH ── */
    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/reclamations-internes/recues`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setReclamations(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error(err);
            Swal.fire({
                icon: "error", title: "Erreur de chargement",
                text: "Impossible de charger les réclamations reçues.",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    /* ── SOCKET TEMPS RÉEL ── */
    useEffect(() => {
        if (!socket || !adminId) return;
        const handler = (nouvelle) => {
            setReclamations((prev) => [nouvelle, ...prev]);
        };
        socket.on(`reclamation_interne_${adminId}`, handler);
        return () => { socket.off(`reclamation_interne_${adminId}`, handler); };
    }, [socket, adminId]);

    const viewDetails = (rec) => {
        setSelectedRec(rec);
        setReponse(rec.reponseAdmin || "");
        setShowDetailModal(true);
    };

    const closeDetailModal = () => {
        setShowDetailModal(false);
        setSelectedRec(null);
        setReponse("");
    };

    /* ── RÉSOUDRE / REJETER ── */
    const handleResoudre = async (statut) => {
        if (!reponse.trim()) {
            Swal.fire({
                icon: "warning", title: "Réponse requise",
                text: "Merci d'écrire une réponse avant de valider.",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
            });
            return;
        }
        setSubmitting(true);
        try {
            const res = await axios.patch(
                `${API_URL}/reclamations-internes/${selectedRec.id}`,
                { statut, reponseAdmin: reponse },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setReclamations((prev) => prev.map((r) => (r.id === res.data.id ? res.data : r)));
            Swal.fire({
                icon: "success",
                title: statut === "resolue" ? "Réclamation résolue" : "Réclamation rejetée",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
                timer: 1800, showConfirmButton: false,
            });
            closeDetailModal();
        } catch (err) {
            Swal.fire({
                icon: "error", title: "Erreur",
                text: err.response?.data?.message || "Une erreur est survenue.",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
            });
        } finally {
            setSubmitting(false);
        }
    };

    /* ── TRANSFÉRER ── */
    const handleTransferer = async () => {
        const confirm = await Swal.fire({
            title: "Transférer au Super Admin ?",
            text: "Cette réclamation sera envoyée au super admin pour traitement.",
            icon: "question", showCancelButton: true,
            confirmButtonColor: "#6366f1", cancelButtonColor: "#1e2235",
            confirmButtonText: "Oui, transférer", cancelButtonText: "Annuler",
            ...SWAL_DARK,
        });
        if (!confirm.isConfirmed) return;

        setSubmitting(true);
        try {
            const res = await axios.patch(
                `${API_URL}/reclamations-internes/${selectedRec.id}/transferer`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setReclamations((prev) => prev.map((r) => (r.id === res.data.id ? res.data : r)));
            Swal.fire({
                icon: "success", title: "Réclamation transférée",
                text: "Le super admin a été notifié.",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
                timer: 2000, showConfirmButton: false,
            });
            closeDetailModal();
        } catch (err) {
            Swal.fire({
                icon: "error", title: "Erreur",
                text: err.response?.data?.message || "Une erreur est survenue.",
                ...SWAL_DARK, confirmButtonColor: "#6366f1",
            });
        } finally {
            setSubmitting(false);
        }
    };

    /* ── TRI ── */
    const requestSort = (key) => {
        setSortConfig((prev) => ({
            key, direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
        }));
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="sort-icon active" />
            : <FaSortDown className="sort-icon active" />;
    };

    /* ── FILTER + SORT ── */
    const processed = useMemo(() => {
        let data = [...reclamations];
        if (searchTerm)
            data = data.filter((r) =>
                `${r.titre} ${r.description} ${r.categorie} ${r.responsable?.nom || ""} ${r.responsable?.prenom || ""}`
                    .toLowerCase().includes(searchTerm.toLowerCase())
            );
        if (filterStatut !== "tous")
            data = data.filter((r) => r.statut === filterStatut);
        data.sort((a, b) => {
            const vA = a[sortConfig.key] ?? "";
            const vB = b[sortConfig.key] ?? "";
            if (vA < vB) return sortConfig.direction === "asc" ? -1 : 1;
            if (vA > vB) return sortConfig.direction === "asc" ? 1 : -1;
            return 0;
        });
        return data;
    }, [reclamations, searchTerm, filterStatut, sortConfig]);

    const totalPages = Math.ceil(processed.length / ITEMS_PER_PAGE);
    const paginated = processed.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    /* ── STATS ── */
    const stats = useMemo(() => ({
        total: reclamations.length,
        ouverte: reclamations.filter((r) => r.statut === "ouverte").length,
        resolue: reclamations.filter((r) => r.statut === "resolue").length,
        transferee: reclamations.filter((r) => r.statut === "transferee").length,
    }), [reclamations]);

    /* ── EXPORTS ── */
    const exportPDF = () => {
        const doc = new jsPDF();
        doc.text("SmartClass - Réclamations reçues des responsables", 14, 20);
        autoTable(doc, {
            head: [["Titre", "Responsable", "Priorité", "Statut", "Date"]],
            body: processed.map((r) => [
                r.titre,
                `${r.responsable?.nom || "—"} ${r.responsable?.prenom || ""}`,
                PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                STATUT_CONFIG[r.statut]?.label || r.statut,
                new Date(r.createdAt).toLocaleDateString("fr-FR"),
            ]),
            startY: 30,
            headStyles: { fillColor: [99, 102, 241] },
        });
        doc.save("Reclamations_Internes.pdf");
    };

    const exportExcel = () => {
        const ws = XLSX.utils.json_to_sheet(
            processed.map((r) => ({
                Titre: r.titre,
                Responsable: `${r.responsable?.nom || "—"} ${r.responsable?.prenom || ""}`,
                Catégorie: r.categorie,
                Priorité: PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                Statut: STATUT_CONFIG[r.statut]?.label || r.statut,
                Description: r.description,
                Date: new Date(r.createdAt).toLocaleDateString("fr-FR"),
            }))
        );
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Reclamations Internes");
        XLSX.writeFile(wb, "Reclamations_Internes.xlsx");
    };

    /* ══════════════════════════════════════
       RENDER
    ══════════════════════════════════════ */
    return (
        <div className="gestion-page">

            {/* ── STATS ── */}
            <div className="rec-stats-row">
                {[
                    { label: "Total", value: stats.total, color: "#6366f1", key: "tous" },
                    { label: "En attente", value: stats.ouverte, color: "#f97316", key: "ouverte" },
                    { label: "Résolues", value: stats.resolue, color: "#22c55e", key: "resolue" },
                    { label: "Transférées", value: stats.transferee, color: "#a78bfa", key: "transferee" },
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

            {/* ── CONTROLS ── */}
            <div className="table-controls">
                <div className="search-wrapper">
                    <FaSearch className="search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher par titre, description, responsable..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        className="search-input"
                    />
                    {searchTerm && (
                        <button className="search-clear-btn" onClick={() => setSearchTerm("")}>
                            <FaTimes />
                        </button>
                    )}
                </div>

                <div className="action-buttons-group">
                    <button className="export-btn pdf" onClick={exportPDF} disabled={processed.length === 0}>
                        <FaFilePdf /> <span>PDF</span>
                    </button>
                    <button className="export-btn excel" onClick={exportExcel} disabled={processed.length === 0}>
                        <FaFileExcel /> <span>Excel</span>
                    </button>
                </div>
            </div>

            {/* ── COMPTEUR RÉSULTATS ── */}
            {searchTerm && (
                <div className="results-counter">
                    {processed.length > 0 ? (
                        <>
                            <strong className="counter-accent">{processed.length}</strong>
                            {" "}résultat{processed.length > 1 ? "s" : ""} pour{" "}
                            "<em>{searchTerm}</em>"
                        </>
                    ) : (
                        <span className="counter-empty">
                            Aucun résultat pour "<em>{searchTerm}</em>"
                        </span>
                    )}
                </div>
            )}

            {/* ── TABLE ── */}
            <div className="table-container-card">
                <table className="gestion-table">
                    <thead>
                        <tr>
                            <th onClick={() => requestSort("titre")} className="sortable-header">
                                Titre {getSortIcon("titre")}
                            </th>
                            <th>Responsable</th>
                            <th onClick={() => requestSort("priorite")} className="sortable-header">
                                Priorité {getSortIcon("priorite")}
                            </th>
                            <th onClick={() => requestSort("statut")} className="sortable-header">
                                Statut {getSortIcon("statut")}
                            </th>
                            <th onClick={() => requestSort("createdAt")} className="sortable-header">
                                Date {getSortIcon("createdAt")}
                            </th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            [...Array(3)].map((_, i) => (
                                <tr key={i} className="skeleton-row">
                                    <td><div className="skeleton-cell user-skeleton" /></td>
                                    <td><div className="skeleton-cell short" /></td>
                                    <td><div className="skeleton-cell short" /></td>
                                    <td><div className="skeleton-cell short" /></td>
                                    <td><div className="skeleton-cell short" /></td>
                                    <td><div className="skeleton-cell actions-skeleton" /></td>
                                </tr>
                            ))
                        ) : paginated.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="empty-state">
                                    <div className="empty-state-inner">
                                        <FaInbox className="empty-icon" />
                                        <p>
                                            {searchTerm || filterStatut !== "tous"
                                                ? "Aucune réclamation ne correspond à vos filtres"
                                                : "Aucune réclamation reçue pour le moment"
                                            }
                                        </p>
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
                                            {/* Titre */}
                                            <td>
                                                <div className="user-cell">
                                                    <div className="rec-avatar">
                                                        <FaExclamationTriangle />
                                                    </div>
                                                    <div className="user-info">
                                                        <span className="user-full-name">{rec.titre}</span>
                                                        <span className="user-username">
                                                            {rec.description.length > 45
                                                                ? rec.description.substring(0, 45) + "…"
                                                                : rec.description}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Responsable */}
                                            <td>
                                                <div className="user-cell">
                                                    <div className="resp-mini-avatar">
                                                        <FaUserTie />
                                                    </div>
                                                    <span className="email-td">
                                                        {rec.responsable?.nom} {rec.responsable?.prenom}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Priorité */}
                                            <td>
                                                <span
                                                    className="rec-priorite-badge"
                                                    style={{ color: pc.color, background: pc.bg }}
                                                >
                                                    {pc.label}
                                                </span>
                                            </td>

                                            {/* Statut */}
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

                                            {/* Date */}
                                            <td className="email-td">
                                                {new Date(rec.createdAt).toLocaleDateString("fr-FR")}
                                            </td>

                                            {/* Actions */}
                                            <td className="td-actions">
                                                <button
                                                    className="action-icon-btn view"
                                                    onClick={() => viewDetails(rec)}
                                                    title="Voir / Répondre"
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

            {/* ── PAGINATION ── */}
            {!loading && totalPages > 1 && (
                <div className="pagination-container">
                    <span className="pagination-info">
                        {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                        {Math.min(currentPage * ITEMS_PER_PAGE, processed.length)} sur {processed.length}
                    </span>
                    <div className="pagination-controls">
                        <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="page-arrow">«</button>
                        <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1} className="page-arrow">&lt;</button>
                        <div className="page-numbers">
                            {[...Array(totalPages)].map((_, i) => {
                                const page = i + 1;
                                const show = page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                                const dots = Math.abs(page - currentPage) === 2 && page !== 1 && page !== totalPages;
                                if (dots) return <span key={i} className="page-dots">…</span>;
                                if (!show) return null;
                                return (
                                    <button
                                        key={i}
                                        onClick={() => setCurrentPage(page)}
                                        className={`page-item ${currentPage === page ? "active" : ""}`}
                                    >
                                        {page}
                                    </button>
                                );
                            })}
                        </div>
                        <button onClick={() => setCurrentPage(currentPage + 1)} disabled={currentPage === totalPages} className="page-arrow">&gt;</button>
                        <button onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages} className="page-arrow">»</button>
                    </div>
                </div>
            )}

            {/* ── MODAL DÉTAIL / RÉPONSE ── */}
            <AnimatePresence>
                {showDetailModal && selectedRec && (
                    <motion.div
                        className="modal-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={closeDetailModal}
                    >
                        <motion.div
                            className="modal-content glass-effect"
                            initial={{ opacity: 0, y: 30, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.96 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="modal-header">
                                <div className="modal-title-wrapper">
                                    <FaEye className="modal-title-icon" />
                                    <h3>Détail de la réclamation</h3>
                                </div>
                                <button className="modal-close-btn" onClick={closeDetailModal}>
                                    <FaTimes />
                                </button>
                            </div>

                            <div className="modal-body-details">
                                {/* Identity */}
                                <div className="details-identity-block">
                                    <div className="details-avatar rec-details-avatar">
                                        <FaExclamationTriangle />
                                    </div>
                                    <h4>{selectedRec.titre}</h4>
                                    <span className="details-username-tag">
                                        De : {selectedRec.responsable?.nom} {selectedRec.responsable?.prenom}
                                    </span>
                                </div>

                                {/* Info grid */}
                                <div className="details-info-grid">
                                    <div className="details-card">
                                        <span className="details-label">🗂️ Catégorie</span>
                                        <span className="details-value">
                                            {selectedRec.categorie.charAt(0).toUpperCase() + selectedRec.categorie.slice(1)}
                                        </span>
                                    </div>
                                    <div className="details-card">
                                        <span className="details-label">⚡ Priorité</span>
                                        <span
                                            className="details-value"
                                            style={{ color: PRIORITE_CONFIG[selectedRec.priorite]?.color }}
                                        >
                                            {PRIORITE_CONFIG[selectedRec.priorite]?.label}
                                        </span>
                                    </div>
                                    <div className="details-card">
                                        <span className="details-label">📌 Statut</span>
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
                                    <div className="details-card">
                                        <span className="details-label">📅 Date</span>
                                        <span className="details-value">
                                            {new Date(selectedRec.createdAt).toLocaleDateString("fr-FR")}
                                        </span>
                                    </div>
                                    <div className="details-card full-width">
                                        <span className="details-label">📝 Description</span>
                                        <span className="details-value">{selectedRec.description}</span>
                                    </div>
                                </div>

                                {/* Réponse admin */}
                                {selectedRec.statut !== "transferee" && (
                                    <div className="input-field-container full-width-field">
                                        <label>Votre réponse</label>
                                        <div className="textarea-icon-box">
                                            <FaReply className="inner-icon textarea-inner-icon" />
                                            <textarea
                                                className="dept-textarea"
                                                placeholder="Écrivez votre réponse au responsable..."
                                                value={reponse}
                                                onChange={(e) => setReponse(e.target.value)}
                                                rows={4}
                                                disabled={selectedRec.statut === "resolue" || selectedRec.statut === "rejetee"}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Réponse déjà transférée */}
                                {selectedRec.statut === "transferee" && (
                                    <div className="details-card full-width rec-transfer-card">
                                        <span className="details-label">💬 Info</span>
                                        <span className="details-value">
                                            Cette réclamation a été transférée au Super Admin pour traitement.
                                        </span>
                                    </div>
                                )}

                                {/* Actions */}
                                {(selectedRec.statut === "ouverte" || selectedRec.statut === "en_cours") && (
                                    <div className="modal-form-actions full-width-actions">
                                        <button
                                            className="btn-secondary"
                                            onClick={handleTransferer}
                                            disabled={submitting}
                                        >
                                            <FaShare size={12} /> Transférer
                                        </button>
                                        <button
                                            className="btn-danger-outline"
                                            onClick={() => handleResoudre("rejetee")}
                                            disabled={submitting}
                                        >
                                            Rejeter
                                        </button>
                                        <button
                                            className="btn-primary"
                                            onClick={() => handleResoudre("resolue")}
                                            disabled={submitting}
                                        >
                                            {submitting
                                                ? <><span className="btn-spinner" /> Envoi...</>
                                                : "Résoudre"
                                            }
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}