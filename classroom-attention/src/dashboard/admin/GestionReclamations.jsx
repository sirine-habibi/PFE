import { useEffect, useState, useMemo } from "react";
import axios from "axios";
import "./GestionReclamations.css";
import {
  FaExclamationTriangle, FaPlus, FaTimes, FaSearch,
  FaEye, FaSort, FaSortUp, FaSortDown, FaFilePdf,
  FaFileExcel, FaFilter, FaCheckCircle, FaClock,
  FaTimesCircle, FaSpinner, FaTag, FaAlignLeft,
  FaBolt, FaInbox, FaPaperPlane, FaTrash,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
import { useSocketContext } from "../../context/SocketContext";

const API_URL = "http://localhost:3000";
const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };

const STATUT_CONFIG = {
  ouverte: { label: "En attente", color: "#f97316", bg: "rgba(249,115,22,0.12)", border: "rgba(249,115,22,0.25)", icon: <FaClock /> },
  en_cours: { label: "En cours", color: "#6366f1", bg: "rgba(99,102,241,0.12)", border: "rgba(99,102,241,0.25)", icon: <FaSpinner /> },
  resolue: { label: "Approuvée", color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.25)", icon: <FaCheckCircle /> },
  rejetee: { label: "Rejetée", color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.25)", icon: <FaTimesCircle /> },
};

const PRIORITE_CONFIG = {
  basse: { label: "Basse", color: "#22c55e", bg: "rgba(34,197,94,0.1)" },
  moyenne: { label: "Moyenne", color: "#6366f1", bg: "rgba(99,102,241,0.1)" },
  haute: { label: "Haute", color: "#f97316", bg: "rgba(249,115,22,0.1)" },
  urgente: { label: "Urgente", color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
};

const CATEGORIES = ["technique", "compte", "materiel", "autre"];
const PRIORITES = ["basse", "moyenne", "haute", "urgente"];

const INITIAL_FORM = {
  titre: "", description: "", categorie: "technique", priorite: "moyenne",
};

export default function GestionReclamations() {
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
  const adminId = Number(localStorage.getItem("userId"));
  /* ── FETCH ── */
  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/reclamations/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReclamations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error", title: "Erreur de chargement",
        text: "Impossible de charger vos réclamations.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);


  useEffect(() => {
    if (!socket || !adminId) return;

    const handler = (recMiseAJour) => {
      setReclamations((prev) =>
        prev.map((r) => (r.id === recMiseAJour.id ? recMiseAJour : r))
      );
    };

    socket.on(`reclamation_maj_${adminId}`, handler);

    return () => { socket.off(`reclamation_maj_${adminId}`, handler); };
  }, [socket, adminId]);
  /* ── SUBMIT ── */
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
      await axios.post(`${API_URL}/reclamations`, form, {
        headers: { Authorization: `Bearer ${token}` },
      });
      Swal.fire({
        icon: "success", title: "Réclamation envoyée !",
        text: "Votre réclamation a été transmise avec succès.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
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
  const handleDelete = async (rec) => {
    const result = await Swal.fire({
      title: "Supprimer cette réclamation ?",
      html: `Elle sera retirée de votre liste, mais restera visible côté Super Admin.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#1c1f28",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });

    if (!result.isConfirmed) return;

    try {
      await axios.delete(`${API_URL}/reclamations/${rec.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setReclamations((prev) => prev.filter((r) => r.id !== rec.id));
      Swal.fire({
        icon: "success", title: "Supprimée",
        text: "La réclamation a été retirée de votre liste.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1", timer: 2000,
      });
    } catch (err) {
      Swal.fire({
        icon: "error", title: "Erreur",
        text: err.response?.data?.message || "Suppression impossible.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
    }
  };
  /* ── SORT ── */
  const requestSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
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

  /* ── STATS ── */
  const stats = useMemo(() => ({
    total: reclamations.length,
    ouverte: reclamations.filter((r) => r.statut === "ouverte").length,
    en_cours: reclamations.filter((r) => r.statut === "en_cours").length,
    resolue: reclamations.filter((r) => r.statut === "resolue").length,
    rejetee: reclamations.filter((r) => r.statut === "rejetee").length,
  }), [reclamations]);

  /* ── EXPORTS ── */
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
      headStyles: { fillColor: [99, 102, 241] },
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

  /* ── RENDER ── */
  return (
    <div className="gestion-page gestion-reclamations-page">

      {/* ── STATS ── */}
      <div className="rec-stats-row">
        {[
          { label: "Total", value: stats.total, color: "#6366f1", key: "tous" },
          { label: "En attente", value: stats.ouverte, color: "#f97316", key: "ouverte" },
          { label: "En cours", value: stats.en_cours, color: "#6366f1", key: "en_cours" },
          { label: "Approuvées", value: stats.resolue, color: "#22c55e", key: "resolue" },
          { label: "Rejetées", value: stats.rejetee, color: "#ef4444", key: "rejetee" },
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
            placeholder="Rechercher une réclamation..."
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
          {/* Filtre priorité */}
          <div className="filter-select-wrapper">
            <FaFilter className="filter-icon" />
            <select
              className="filter-select"
              value={filterPriorite}
              onChange={(e) => { setFilterPriorite(e.target.value); setCurrentPage(1); }}
            >
              <option value="tous">Toutes priorités</option>
              {PRIORITES.map((p) => (
                <option key={p} value={p}>{PRIORITE_CONFIG[p].label}</option>
              ))}
            </select>
          </div>

          <button className="add-primary-btn" onClick={() => setShowFormModal(true)}>
            <FaPlus /> <span>Signaler un problème</span>
          </button>
          <button className="export-btn pdf" onClick={exportPDF} disabled={processed.length === 0}>
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button className="export-btn excel" onClick={exportExcel} disabled={processed.length === 0}>
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {/* ── TABLE ── */}
      <div className="table-container-card">
        <table className="gestion-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("titre")} className="sortable-header">
                Titre {getSortIcon("titre")}
              </th>
              <th onClick={() => requestSort("categorie")} className="sortable-header">
                Catégorie {getSortIcon("categorie")}
              </th>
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
                    <p>{searchTerm || filterStatut !== "tous"
                      ? "Aucune réclamation ne correspond à vos filtres"
                      : "Aucune réclamation envoyée pour le moment"
                    }</p>
                    {!searchTerm && filterStatut === "tous" && (
                      <button className="add-primary-btn" onClick={() => setShowFormModal(true)}>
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

                      {/* Catégorie */}
                      <td>
                        <span className="rec-categorie-tag">{rec.categorie}</span>
                      </td>

                      {/* Priorité */}
                      <td>
                        <span
                          className="rec-priorite-badge"
                          style={{ color: pc.color, background: pc.bg }}
                        >
                          <FaBolt size={9} /> {pc.label}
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
                        <div className="actions-wrapper">
                          <button
                            className="action-icon-btn view"
                            onClick={() => viewDetails(rec)}
                            title="Voir détails"
                          >
                            <FaEye />
                          </button>
                          <button
                            className="action-icon-btn delete"
                            onClick={() => handleDelete(rec)}
                            title="Supprimer"
                          >
                            <FaTrash />
                          </button>
                        </div>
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

      {/* ── MODAL FORMULAIRE ── */}
      <AnimatePresence>
        {showFormModal && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeFormModal}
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
                  <FaExclamationTriangle className="modal-title-icon" />
                  <h3>Signaler un problème</h3>
                </div>
                <button className="modal-close-btn" onClick={closeFormModal}>
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="modal-form">
                {/* Titre */}
                <div className="input-field-container">
                  <label>Titre *</label>
                  <div className="input-icon-box">
                    <FaTag className="inner-icon" />
                    <input
                      type="text"
                      placeholder="Ex : Caméra Salle B302 hors ligne"
                      value={form.titre}
                      onChange={(e) => setForm({ ...form, titre: e.target.value })}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>

                {/* Catégorie + Priorité côte à côte */}
                <div className="form-group-row">
                  <div className="input-field-container">
                    <label>Catégorie</label>
                    <div className="input-icon-box">
                      <FaFilter className="inner-icon" />
                      <select
                        className="select-field"
                        value={form.categorie}
                        onChange={(e) => setForm({ ...form, categorie: e.target.value })}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c.charAt(0).toUpperCase() + c.slice(1)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="input-field-container">
                    <label>Priorité</label>
                    <div className="input-icon-box">
                      <FaBolt className="inner-icon" />
                      <select
                        className="select-field"
                        value={form.priorite}
                        onChange={(e) => setForm({ ...form, priorite: e.target.value })}
                      >
                        {PRIORITES.map((p) => (
                          <option key={p} value={p}>
                            {PRIORITE_CONFIG[p].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="input-field-container">
                  <label>Description *</label>
                  <div className="textarea-icon-box">
                    <FaAlignLeft className="inner-icon textarea-inner-icon" />
                    <textarea
                      className="dept-textarea"
                      placeholder="Décrivez le problème en détail (min. 10 caractères)..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      rows={4}
                      required
                    />
                  </div>
                </div>

                {formError && <div className="form-error-msg">⚠️ {formError}</div>}

                <div className="modal-form-actions">
                  <button type="button" className="btn-secondary" onClick={closeFormModal}>
                    Annuler
                  </button>
                  <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting
                      ? <><span className="btn-spinner" /> Envoi en cours...</>
                      : <><FaPaperPlane size={12} /> Envoyer la réclamation</>
                    }
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MODAL DÉTAIL ── */}
      <AnimatePresence>
        {showDetailModal && selectedRec && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDetailModal(false)}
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
                <button className="modal-close-btn" onClick={() => setShowDetailModal(false)}>
                  <FaTimes />
                </button>
              </div>

              <div className="modal-body-details">
                {/* Identity block */}
                <div className="details-identity-block">
                  <div className="details-avatar rec-details-avatar">
                    <FaExclamationTriangle />
                  </div>
                  <h4>{selectedRec.titre}</h4>
                  <span className="details-username-tag">
                    #{selectedRec.id}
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
                      {PRIORITE_CONFIG[selectedRec.priorite]?.label || selectedRec.priorite}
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

                  {selectedRec.reponseSuperAdmin && (
                    <div className="details-card full-width rec-reponse-card">
                      <span className="details-label">💬 Réponse du Super Admin</span>
                      <span className="details-value">{selectedRec.reponseSuperAdmin}</span>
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