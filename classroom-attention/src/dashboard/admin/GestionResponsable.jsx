import React, { useState, useEffect, useCallback, useMemo } from "react";
import "./GestionResponsable.css";
import {
  FaTrash, FaFilePdf, FaFileExcel, FaSearch, FaEdit, FaUserPlus,
  FaUser, FaEnvelope, FaPhone, FaSort, FaSortUp, FaSortDown,
  FaEye, FaKey, FaTimes, FaBuilding, FaUserShield, FaCheckCircle,
  FaExclamationCircle, FaPlus, FaLock, FaLockOpen,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };

function GestionResponsable() {
  const [responsables, setResponsables] = useState([]);
  const [departements, setDepartements] = useState([]);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [tel, setTel] = useState("");
  const [departementId, setDepartementId] = useState("");
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
  const [selectedResponsable, setSelectedResponsable] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");

  /* ── FETCH ── */
  const fetchData = useCallback(async () => {
    setTableLoading(true);
    try {
      const [resResp, resDept] = await Promise.all([
        fetch(`http://localhost:3000/users/responsables?institutId=${institutId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`http://localhost:3000/departements/institut/${institutId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (resResp.status === 401) {
        Swal.fire({
          icon: "error", title: "Session expirée",
          text: "Veuillez vous reconnecter.",
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
        }).then(() => {
          localStorage.removeItem("token");
          window.location.href = "/login";
        });
        return;
      }

      const dataResp = await resResp.json();
      const dataDept = await resDept.json();

      setResponsables(
        Array.isArray(dataResp) ? dataResp
          : Array.isArray(dataResp?.data) ? dataResp.data : []
      );
      setDepartements(
        Array.isArray(dataDept) ? dataDept
          : Array.isArray(dataDept?.data) ? dataDept.data : []
      );
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error", title: "Erreur de connexion",
        text: "Impossible de charger les données.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
    } finally {
      setTableLoading(false);
    }
  }, [token, institutId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── VALIDATION ── */
  const validateEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const validatePhone = (v) => !v || /^\d{8,15}$/.test(v.replace(/\s/g, ""));

  /* ── SAVE ── */
  const handleSave = async (e) => {
    e.preventDefault();
    if (!nom.trim() || !prenom.trim() || !email.trim() || !departementId) {
      Swal.fire({
        icon: "warning", title: "Champs requis",
        text: "Nom, Prénom, Email et Département sont obligatoires.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }
    if (!validateEmail(email)) {
      Swal.fire({
        icon: "warning", title: "Email invalide",
        text: "Veuillez fournir un email valide.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }
    if (!validatePhone(tel)) {
      Swal.fire({
        icon: "warning", title: "Téléphone invalide",
        text: "Le numéro doit contenir entre 8 et 15 chiffres.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }

    setLoading(true);
    const url = editingId
      ? `http://localhost:3000/users/responsables/${editingId}`
      : "http://localhost:3000/users/responsable";
    const method = editingId ? "PATCH" : "POST";
    const payload = {
      nom, prenom,
      emailPersonnel: email,
      telephone: tel,
      departementId: parseInt(departementId, 10),
      institutId: Number(institutId),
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
          title: editingId ? "Mise à jour réussie !" : "Compte créé !",
          html: editingId
            ? `Les informations de <b>${nom} ${prenom}</b> ont été modifiées.`
            : `Le responsable <b>${nom} ${prenom}</b> a été configuré avec succès.`,
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
          timer: editingId ? 3000 : 4000,
          timerProgressBar: true,
        });
        closeFormModal();
        fetchData();
      } else {
        const errorData = await res.json();
        Swal.fire({
          icon: "error", title: "Oups...",
          text: errorData.message || "Une erreur est survenue",
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
        });
      }
    } catch {
      Swal.fire({
        icon: "warning", title: "Erreur réseau",
        text: "Impossible de contacter le serveur.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
    } finally {
      setLoading(false);
    }
  };

  const closeFormModal = () => {
    setNom(""); setPrenom(""); setEmail(""); setTel("");
    setDepartementId(""); setEditingId(null);
    setShowFormModal(false);
  };

  const startEdit = (resp) => {
    setEditingId(resp.id);
    setNom(resp.nom);
    setPrenom(resp.prenom);
    setEmail(resp.emailPersonnel || resp.email);
    setTel(resp.telephone || "");
    setDepartementId(resp.departementId || resp.departement?.id || "");
    setShowFormModal(true);
  };

  /* ── DELETE ── */
  const handleDelete = async (id, nomComplet) => {
    const result = await Swal.fire({
      title: "Supprimer ce responsable ?",
      html: `Vous allez supprimer définitivement l'accès de <b>${nomComplet}</b>.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (result.isConfirmed) {
      try {
        const res = await fetch(`http://localhost:3000/users/responsables/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          Swal.fire({
            title: "Supprimé !",
            text: "Le compte responsable a été effacé.",
            icon: "success",
            ...SWAL_DARK, confirmButtonColor: "#6366f1",
          });
          fetchData();
        }
      } catch {
        Swal.fire({
          icon: "error", title: "Erreur",
          text: "Suppression impossible.", ...SWAL_DARK,
        });
      }
    }
  };

  /* ── RESET PASSWORD ── */
  const handleResetPassword = async (id, nomComplet) => {
    const result = await Swal.fire({
      title: "Réinitialiser le mot de passe ?",
      html: `Un nouveau mot de passe temporaire sera généré et envoyé par email à <b>${nomComplet}</b>.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#6366f1",
      cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, réinitialiser",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (result.isConfirmed) {
      try {
        const res = await fetch(`http://localhost:3000/users/${id}/reset-password`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          Swal.fire({
            title: "Mot de passe réinitialisé !",
            icon: "success",
            text: data.message || "Un email a été envoyé automatiquement.",
            ...SWAL_DARK, confirmButtonColor: "#6366f1",
          });
        } else {
          let message = "Impossible de réinitialiser le mot de passe.";
          try { const err = await res.json(); message = err.message || message; } catch { }
          Swal.fire({
            icon: "error", title: "Échec",
            text: message, ...SWAL_DARK, confirmButtonColor: "#6366f1",
          });
        }
      } catch {
        Swal.fire({
          icon: "error", title: "Erreur réseau",
          text: "Impossible de contacter le serveur.", ...SWAL_DARK,
        });
      }
    }
  };


  /* ── BLOQUER / DÉBLOQUER UN RESPONSABLE ── */
  const handleToggleBlock = async (resp) => {
    const isBlocked = Boolean(resp.isBlocked);
    const nomComplet = `${resp.nom} ${resp.prenom}`;

    const result = await Swal.fire({
      title: isBlocked
        ? "Débloquer ce responsable ?"
        : "Bloquer ce responsable ?",
      text: isBlocked
        ? `Le responsable ${nomComplet} pourra de nouveau accéder à son compte.`
        : `Le responsable ${nomComplet} ne pourra plus accéder à son compte.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: isBlocked ? "#22c55e" : "#ef4444",
      cancelButtonColor: "#252b3d",
      confirmButtonText: isBlocked ? "Oui, débloquer" : "Oui, bloquer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(
        `http://localhost:3000/users/${resp.id}/block`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.message || "Impossible de modifier le statut du compte."
        );
      }

      const newStatus =
        typeof data.newStatus === "boolean"
          ? data.newStatus
          : !isBlocked;

      Swal.fire({
        icon: "success",
        title: newStatus ? "Compte bloqué" : "Compte débloqué",
        text: newStatus
          ? `Le compte de ${nomComplet} a été bloqué avec succès.`
          : `Le compte de ${nomComplet} a été débloqué avec succès.`,
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
        confirmButtonText: "OK",
      });

      // Recharger la liste pour afficher le nouveau statut
      await fetchData();
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Erreur",
        text: error.message || "Une erreur réseau est survenue.",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    }
  };

  const viewDetails = (resp) => { setSelectedResponsable(resp); setShowModal(true); };

  /* ── TRI ── */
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

  /* ── FILTRES / SORT / PAGINATION ── */
  const filteredResponsables = useMemo(() => {
    return responsables.filter((resp) => {
      const s = `${resp.nom} ${resp.prenom} ${resp.email} ${resp.username || ""} ${resp.departement?.nom || ""}`.toLowerCase();
      return s.includes(searchTerm.toLowerCase());
    });
  }, [responsables, searchTerm]);

  const sortedResponsables = useMemo(() => {
    return [...filteredResponsables].sort((a, b) => {
      if (sortConfig.key === "departement") {
        const nA = a.departement?.nom || "";
        const nB = b.departement?.nom || "";
        return sortConfig.direction === "asc"
          ? nA.localeCompare(nB) : nB.localeCompare(nA);
      }
      const vA = a[sortConfig.key] ?? "";
      const vB = b[sortConfig.key] ?? "";
      if (vA < vB) return sortConfig.direction === "asc" ? -1 : 1;
      if (vA > vB) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredResponsables, sortConfig]);

  const departementsAvecStatut = useMemo(() => {
    return departements.map((dept) => ({
      ...dept,
      dejaPris: responsables.some(
        (r) => r.departementId === dept.id && r.id !== editingId
      ),
    }));
  }, [departements, responsables, editingId]);

  const totalPages = Math.ceil(sortedResponsables.length / ITEMS_PER_PAGE);
  const indexOfFirstItem = (currentPage - 1) * ITEMS_PER_PAGE;
  const indexOfLastItem = indexOfFirstItem + ITEMS_PER_PAGE;
  const currentResponsables = sortedResponsables.slice(indexOfFirstItem, indexOfLastItem);

  /* ── EXPORTS ── */
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("SmartClass - Liste des Responsables", 14, 20);
    autoTable(doc, {
      head: [["Username", "Nom complet", "Email", "Téléphone", "Département"]],
      body: sortedResponsables.map((r) => [
        r.username || "N/A",
        `${r.nom} ${r.prenom}`,
        r.email,
        r.telephone || "-",
        r.departement?.nom || "Non assigné",
      ]),
      startY: 30,
      headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255] },
    });
    doc.save("Responsables.pdf");
  };

  const exportExcel = () => {
    const data = sortedResponsables.map((r) => ({
      Username: r.username || "N/A",
      Nom: r.nom, Prenom: r.prenom,
      Email: r.email,
      Telephone: r.telephone || "-",
      Departement: r.departement?.nom || "Non assigné",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Responsables");
    XLSX.writeFile(wb, "Responsables.xlsx");
  };

  /* ══════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════ */
  return (
    <div className="gestion-page responsables-page">

      {/* ── STATS ── */}

      <div className="rspo-stats-row">
        <div className="rspo-stat-mini">
          <div className="rspo-stat-top-line" />
          <div className="rspo-stat-icon">
            <FaUserShield />
          </div>
          <div>
            <div className="rspo-stat-value">{responsables.length}</div>
            <div className="rspo-stat-label">Total responsables</div>
          </div>
        </div>
        <div className="rspo-stat-mini">
          <div className="rspo-stat-top-line success" />
          <div className="rspo-stat-icon success">
            <FaCheckCircle />
          </div>
          <div>
            <div className="rspo-stat-value">
              {responsables.filter((r) => r.departementId).length}
            </div>
            <div className="rspo-stat-label">Avec département</div>
          </div>
        </div>
        <div className="rspo-stat-mini">
          <div className="rspo-stat-top-line warning" />
          <div className="rspo-stat-icon warning">
            <FaExclamationCircle />
          </div>
          <div>
            <div className="rspo-stat-value">
              {responsables.filter((r) => !r.departementId).length}
            </div>
            <div className="rspo-stat-label">Sans département</div>
          </div>
        </div>
      </div>

      {/* ── CONTROLS ── */}
      <div className="table-controls">
        <div className="search-wrapper">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher un responsable ou département..."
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
          <button className="add-primary-btn" onClick={() => setShowFormModal(true)}>
            <FaPlus /> <span>Ajouter un Responsable</span>
          </button>
          <button
            className="export-btn pdf"
            onClick={exportPDF}
            disabled={filteredResponsables.length === 0}
          >
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button
            className="export-btn excel"
            onClick={exportExcel}
            disabled={filteredResponsables.length === 0}
          >
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {/* ── COMPTEUR RÉSULTATS ── */}
      {searchTerm && (
        <div className="results-counter">
          {filteredResponsables.length > 0 ? (
            <>
              <strong className="counter-accent">{filteredResponsables.length}</strong>
              {" "}résultat{filteredResponsables.length > 1 ? "s" : ""} pour{" "}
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
              <th onClick={() => requestSort("nom")} className="sortable-header">
                Utilisateur {getSortIcon("nom")}
              </th>
              <th onClick={() => requestSort("email")} className="sortable-header">
                Email {getSortIcon("email")}
              </th>
              <th onClick={() => requestSort("departement")} className="sortable-header">
                Département rattaché {getSortIcon("departement")}
              </th>
              <th onClick={() => requestSort("telephone")} className="sortable-header">
                Téléphone {getSortIcon("telephone")}
              </th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableLoading ? (
              [...Array(3)].map((_, i) => (
                <tr key={i} className="skeleton-row">
                  <td><div className="skeleton-cell user-skeleton" /></td>
                  <td><div className="skeleton-cell" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : currentResponsables.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-state">
                  <div className="empty-state-inner">
                    <FaUserShield className="empty-icon" />
                    <p>
                      {searchTerm
                        ? `Aucun résultat pour "${searchTerm}"`
                        : "Aucun responsable enregistré"}
                    </p>
                    {!searchTerm && (
                      <button
                        className="add-primary-btn"
                        onClick={() => setShowFormModal(true)}
                      >
                        <FaPlus /> Ajouter le premier responsable
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentResponsables.map((resp) => (
                <tr key={resp.id}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar">
                        {resp.nom ? resp.nom.charAt(0).toUpperCase() : "U"}
                      </div>
                      <div className="user-info">
                        <span className="user-full-name">{resp.nom} {resp.prenom}</span>
                        <span className="user-username">@{resp.username || "user"}</span>
                      </div>
                    </div>
                  </td>
                  <td className="email-td">{resp.email}</td>
                  <td>
                    <span className="institut-tag">
                      {resp.departement?.nom ||
                        departements.find((d) => d.id === resp.departementId)?.nom ||
                        "Aucun"}
                    </span>
                  </td>
                  <td>{resp.telephone || <span className="td-empty">—</span>}</td>
                  <td className="td-actions">
                    <div className="responsables-actions-wrapper">
                      <button
                        className="action-icon-btn view"
                        onClick={() => viewDetails(resp)}
                        title="Voir détails"
                      >
                        <FaEye />
                      </button>
                      <button
                        className="action-icon-btn edit"
                        onClick={() => startEdit(resp)}
                        title="Modifier"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="action-icon-btn key"
                        onClick={() =>
                          handleResetPassword(resp.id, `${resp.nom} ${resp.prenom}`)
                        }
                        title="Réinitialiser mot de passe"
                      >
                        <FaKey />
                      </button>
                      <button
                        className={`action-icon-btn ${resp.isBlocked ? "unlock" : "block"
                          }`}
                        onClick={() => handleToggleBlock(resp)}
                        title={
                          resp.isBlocked
                            ? "Débloquer le compte"
                            : "Bloquer le compte"
                        }
                      >
                        {resp.isBlocked ? <FaLockOpen /> : <FaLock />}
                      </button>
                      <button
                        className="action-icon-btn delete"
                        onClick={() =>
                          handleDelete(resp.id, `${resp.nom} ${resp.prenom}`)
                        }
                        title="Supprimer"
                      >
                        <FaTrash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ── PAGINATION AMÉLIORÉE ── */}
      {!tableLoading && totalPages > 1 && (
        <div className="pagination-container">
          <span className="pagination-info">
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedResponsables.length)}
            {" "}sur {sortedResponsables.length}
          </span>

          <div className="pagination-controls">
            <button
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
              className="page-arrow"
              title="Première page"
            >
              «
            </button>
            <button
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
              className="page-arrow"
            >
              &lt;
            </button>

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

            <button
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="page-arrow"
            >
              &gt;
            </button>
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
              className="page-arrow"
              title="Dernière page"
            >
              »
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL FORMULAIRE ── */}
      {showFormModal && (
        <div className="modal-overlay" onClick={closeFormModal}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                {editingId
                  ? <FaEdit className="modal-title-icon" />
                  : <FaUserPlus className="modal-title-icon" />
                }
                <h3>
                  {editingId
                    ? "Modifier le Responsable"
                    : "Nouveau Responsable de Département"}
                </h3>
              </div>
              <button className="modal-close-btn" onClick={closeFormModal}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-form">
              {/* Nom / Prénom */}
              <div className="form-group-row">
                <div className="input-field-container">
                  <label>Nom *</label>
                  <div className="input-icon-box">
                    <FaUser className="inner-icon" />
                    <input
                      type="text"
                      placeholder="ex: Mansour"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>
                <div className="input-field-container">
                  <label>Prénom *</label>
                  <div className="input-icon-box">
                    <FaUser className="inner-icon" />
                    <input
                      type="text"
                      placeholder="ex: Sonia"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>
              </div>

              {/* Email */}
              <div className="input-field-container">
                <label>Adresse Email Personnel *</label>
                <div className="input-icon-box">
                  <FaEnvelope className="inner-icon" />
                  <input
                    type="email"
                    placeholder="sonia.mansour@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={!!editingId}
                    autoComplete="off"
                  />
                </div>
                {editingId && (
                  <small className="field-hint">
                    🔒 L'email ne peut pas être modifié après création.
                  </small>
                )}
              </div>

              {/* Téléphone / Département */}
              <div className="form-group-row">
                <div className="input-field-container">
                  <label>Téléphone</label>
                  <div className="input-icon-box">
                    <FaPhone className="inner-icon" />
                    <input
                      type="tel"
                      placeholder="ex: 98 765 432"
                      value={tel}
                      onChange={(e) => setTel(e.target.value)}
                      maxLength={15}
                    />
                  </div>
                </div>
                <div className="input-field-container">
                  <label>Département géré *</label>
                  <div className="input-icon-box">
                    <FaBuilding className="inner-icon" />
                    <select
                      value={departementId}
                      onChange={(e) => setDepartementId(e.target.value)}
                      required
                    >
                      <option value="">Choisir un Département...</option>
                      {departementsAvecStatut.map((dept) => (
                        <option
                          key={dept.id}
                          value={dept.id}
                          disabled={dept.dejaPris}
                        >
                          {dept.nom}{dept.dejaPris ? " — déjà assigné" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  {departements.length === 0 && (
                    <small className="field-hint warning">
                      ⚠️ Aucun département disponible.
                    </small>
                  )}
                </div>
              </div>

              {!editingId && (
                <div className="form-info-msg">
                  💡 Un email avec les identifiants de connexion sera envoyé
                  automatiquement au responsable.
                </div>
              )}

              <div className="modal-form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeFormModal}
                  disabled={loading}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}
                >
                  {loading
                    ? <><span className="btn-spinner" /> Traitement...</>
                    : editingId ? "Sauvegarder" : "Créer l'accès"
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL DÉTAILS ── */}
      {showModal && selectedResponsable && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaUserShield className="modal-title-icon" />
                <h3>Profil du Responsable</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <div className="modal-body-details">
              <div className="details-identity-block">
                <div className="details-avatar">
                  <span>
                    {selectedResponsable.nom
                      ? selectedResponsable.nom.charAt(0).toUpperCase()
                      : "U"}
                  </span>
                </div>
                <h4>{selectedResponsable.nom} {selectedResponsable.prenom}</h4>
                <span className="details-username-tag">
                  @{selectedResponsable.username || "username"}
                </span>
              </div>

              <div className="details-info-grid">
                <div className="details-card">
                  <span className="details-label">📧 Email</span>
                  <span className="details-value">{selectedResponsable.email}</span>
                </div>
                <div className="details-card">
                  <span className="details-label">📱 Contact mobile</span>
                  <span className="details-value">
                    {selectedResponsable.telephone || "Non renseigné"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">🏢 Département affecté</span>
                  <span className="details-value details-value-primary">
                    {selectedResponsable.departement?.nom || "Aucun département relié"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">📅 Création du compte</span>
                  <span className="details-value">
                    {selectedResponsable.createdAt
                      ? new Date(selectedResponsable.createdAt).toLocaleDateString("fr-FR")
                      : "-"}
                  </span>
                </div>
              </div>

              <div className="details-quick-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    startEdit(selectedResponsable);
                  }}
                >
                  <FaEdit /> Modifier
                </button>
                <button
                  className="btn-danger-outline"
                  onClick={() => {
                    setShowModal(false);
                    handleDelete(
                      selectedResponsable.id,
                      `${selectedResponsable.nom} ${selectedResponsable.prenom}`
                    );
                  }}
                >
                  <FaTrash /> Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GestionResponsable;