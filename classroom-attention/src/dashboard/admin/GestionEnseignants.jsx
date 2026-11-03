import React, { useState, useEffect, useCallback } from "react";
import "./GestionEnseignants.css";
import {
  FaTrash, FaFilePdf, FaFileExcel, FaSearch, FaEdit,
  FaUserPlus, FaUser, FaEnvelope, FaPhone, FaSort,
  FaSortUp, FaSortDown, FaEye, FaKey, FaTimes, FaPlus,
  FaGraduationCap, FaUsers, FaLock, FaLockOpen,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };

function GestionEnseignants() {
  const [enseignants, setEnseignants] = useState([]);
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [email, setEmail] = useState("");
  const [tel, setTel] = useState("");
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });

  const [selectedEnseignant, setSelectedEnseignant] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  const token = localStorage.getItem("token");

  const fetchEnseignants = useCallback(async () => {
    setTableLoading(true);
    try {
      const institutId = localStorage.getItem("institutId");

      if (!institutId || isNaN(Number(institutId))) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        return;
      }

      const res = await fetch(
        `http://localhost:3000/users/enseignants/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 401) {
        Swal.fire({
          icon: "error",
          title: "Session expirée",
          text: "Veuillez vous reconnecter.",
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
        }).then(() => {
          localStorage.removeItem("token");
          window.location.href = "/login";
        });
        return;
      }

      const data = await res.json();
      setEnseignants(Array.isArray(data) ? data : []);
    } catch {
      Swal.fire({
        icon: "error",
        title: "Erreur de connexion",
        text: "Impossible de charger la liste des enseignants.",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    } finally {
      setTableLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchEnseignants();
  }, [fetchEnseignants]);

  const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const validatePhone = (phone) => {
    if (!phone) return true;
    return /^\d{8,15}$/.test(phone.replace(/\s/g, ""));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    if (!nom.trim() || !prenom.trim() || !email.trim()) {
      Swal.fire({
        icon: "warning", title: "Champs requis",
        text: "Nom, Prénom et Email sont obligatoires.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }

    if (!validateEmail(email)) {
      Swal.fire({
        icon: "warning", title: "Email invalide",
        text: "Veuillez entrer un email valide.",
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
    const institutId = localStorage.getItem("institutId");
    const url = editingId
      ? `http://localhost:3000/users/${editingId}`
      : "http://localhost:3000/users/enseignant";
    const method = editingId ? "PATCH" : "POST";
    const payload = {
      nom, prenom,
      emailPersonnel: email,
      telephone: tel,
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
            : `L'enseignant <b>${nom} ${prenom}</b> a été créé avec succès.<br/>
               <small style="color:#94a3b8">
                 Un email avec ses identifiants a été envoyé automatiquement.
               </small>`,
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
          timer: 4000, timerProgressBar: true,
        });
        closeFormModal();
        fetchEnseignants();
      } else {
        const errorData = await res.json();
        let title = "Oups...";
        let text = errorData.message || "Une erreur est survenue";
        if (res.status === 409) {
          title = "Email déjà utilisé";
          text = "Cet email est déjà associé à un autre compte.";
        }
        Swal.fire({
          icon: "error", title, text,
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
    setEditingId(null); setError("");
    setShowFormModal(false);
  };

  const startEdit = (ens) => {
    setEditingId(ens.id);
    setNom(ens.nom);
    setPrenom(ens.prenom);
    setEmail(ens.emailPersonnel || ens.email);
    setTel(ens.telephone || "");
    setError("");
    setShowFormModal(true);
  };

  const handleDelete = async (id, nomEnseignant) => {
    Swal.fire({
      title: "Supprimer cet enseignant ?",
      html: `Vous allez supprimer définitivement <b>${nomEnseignant}</b>.<br/>
             <small style="color:#94a3b8">Cette action est irréversible.</small>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#252b3d",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const res = await fetch(`http://localhost:3000/users/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            Swal.fire({
              title: "Supprimé !",
              text: "L'enseignant a été supprimé.",
              icon: "success",
              ...SWAL_DARK, confirmButtonColor: "#6366f1",
            });
            fetchEnseignants();
          }
        } catch {
          Swal.fire({
            title: "Erreur", text: "Suppression impossible.",
            icon: "error",
            ...SWAL_DARK,
          });
        }
      }
    });
  };

  const handleResetPassword = async (id, nomEnseignant) => {
    Swal.fire({
      title: "Réinitialiser le mot de passe ?",
      html: `Un nouveau mot de passe temporaire sera généré et envoyé par email à <b>${nomEnseignant}</b>.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#6366f1",
      cancelButtonColor: "#252b3d",
      confirmButtonText: "Oui, réinitialiser",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const res = await fetch(
            `http://localhost:3000/users/${id}/reset-password`,
            { method: "POST", headers: { Authorization: `Bearer ${token}` } }
          );

          if (res.ok) {
            const data = await res.json();
            Swal.fire({
              title: "Mot de passe réinitialisé !",
              icon: "success",
              text: data.message || "Un email a été envoyé automatiquement à l'enseignant.",
              ...SWAL_DARK,
              confirmButtonColor: "#6366f1",
              confirmButtonText: "Compris !",
            });
          } else {
            let message = "Impossible de réinitialiser le mot de passe.";
            try {
              const errorData = await res.json();
              message = errorData.message || message;
            } catch { }
            if (res.status === 401) {
              message = "Session expirée. Veuillez vous reconnecter.";
            }
            Swal.fire({
              icon: "error", title: "Échec de la réinitialisation",
              text: message,
              ...SWAL_DARK,
            });
          }
        } catch {
          Swal.fire({
            icon: "error", title: "Erreur réseau",
            text: "Impossible de contacter le serveur.",
            ...SWAL_DARK,
          });
        }
      }
    });
  };
  const handleToggleBlock = async (ens) => {
    const action = ens.isBlocked ? "débloquer" : "bloquer";
    const result = await Swal.fire({
      title: `${ens.isBlocked ? "Débloquer" : "Bloquer"} cet enseignant ?`,
      html: ens.isBlocked
        ? `<b>${ens.nom} ${ens.prenom}</b> pourra à nouveau se connecter.`
        : `<b>${ens.nom} ${ens.prenom}</b> ne pourra plus se connecter tant qu'il est bloqué.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: ens.isBlocked ? "#22c55e" : "#ef4444",
      cancelButtonColor: "#252b3d",
      confirmButtonText: `Oui, ${action}`,
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(
        `http://localhost:3000/users/${ens.id}/block`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.message || "Impossible de modifier le statut de cet enseignant."
        );
      }

      await Swal.fire({
        icon: "success",
        title: ens.isBlocked
          ? "Compte débloqué"
          : "Compte bloqué",
        text: ens.isBlocked
          ? "L'enseignant a été débloqué avec succès."
          : "L'enseignant a été bloqué avec succès.",

        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
        confirmButtonText: "OK",
      });

      fetchEnseignants();
    } catch {
      Swal.fire({
        icon: "error", title: "Erreur", text: "Action impossible.",
        ...SWAL_DARK,
      });
    }
  };
  const viewDetails = (ens) => {
    setSelectedEnseignant(ens);
    setShowModal(true);
  };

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

  const filteredEnseignants = enseignants.filter((ens) => {
    const searchStr =
      `${ens.nom} ${ens.prenom} ${ens.email} ${ens.username || ""}`.toLowerCase();
    return searchStr.includes(searchTerm.toLowerCase());
  });

  const sortedEnseignants = [...filteredEnseignants].sort((a, b) => {
    const valA = a[sortConfig.key] ?? "";
    const valB = b[sortConfig.key] ?? "";
    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentEnseignants = sortedEnseignants.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedEnseignants.length / itemsPerPage);

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("SmartClass - Liste des Enseignants", 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Exporté le ${new Date().toLocaleDateString("fr-FR")}`, 14, 28);
    autoTable(doc, {
      head: [["Username", "Nom complet", "Email", "Téléphone", "Inscription"]],
      body: sortedEnseignants.map((ens) => [
        ens.username || "N/A",
        `${ens.nom} ${ens.prenom}`,
        ens.email,
        ens.telephone || "-",
        new Date(ens.createdAt).toLocaleDateString("fr-FR"),
      ]),
      startY: 35,
      headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    doc.save(`Enseignants_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const exportExcel = () => {
    const exportData = sortedEnseignants.map((ens) => ({
      Username: ens.username || "N/A",
      Nom: ens.nom,
      Prénom: ens.prenom,
      Email: ens.email,
      Téléphone: ens.telephone || "-",
      "Date d'inscription": new Date(ens.createdAt).toLocaleDateString("fr-FR"),
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Enseignants");
    XLSX.writeFile(workbook, `Enseignants_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  return (
    <div className="gestion-page">

      {/* ── STATISTIQUES RAPIDES ── */}
      <div className="ens-stats-row">
        <div className="ens-stat-mini">
          <div className="ens-stat-top-line" />
          <div className="ens-stat-icon">
            <FaUsers />
          </div>
          <div>
            <div className="ens-stat-value">{enseignants.length}</div>
            <div className="ens-stat-label">Total enseignants</div>
          </div>
        </div>
        <div className="ens-stat-mini">
          <div className="ens-stat-top-line success" />
          <div className="ens-stat-icon success"><FaGraduationCap /></div>
          <div>
            <div className="ens-stat-value">{filteredEnseignants.length}</div>
            <div className="ens-stat-label">Résultats filtrés</div>
          </div>
        </div>
      </div>

      {/* ── BARRE CONTRÔLES ── */}
      <div className="table-controls">
        <div className="search-wrapper">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher par nom, email, username..."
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
            <FaPlus /> <span>Ajouter un Enseignant</span>
          </button>
          <button
            className="export-btn pdf"
            onClick={exportPDF}
            disabled={filteredEnseignants.length === 0}
            title="Exporter en PDF"
          >
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button
            className="export-btn excel"
            onClick={exportExcel}
            disabled={filteredEnseignants.length === 0}
            title="Exporter en Excel"
          >
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {searchTerm && (
        <div className="results-counter">
          {filteredEnseignants.length > 0
            ? <>
              <strong className="counter-accent">{filteredEnseignants.length}</strong>
              {" "}résultat{filteredEnseignants.length > 1 ? "s" : ""} pour{" "}
              "<em>{searchTerm}</em>"
            </>
            : <span className="counter-empty">Aucun résultat pour "<em>{searchTerm}</em>"</span>
          }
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
              <th onClick={() => requestSort("telephone")} className="sortable-header">
                Téléphone {getSortIcon("telephone")}
              </th>
              <th onClick={() => requestSort("createdAt")} className="sortable-header">
                Date Inscription {getSortIcon("createdAt")}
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
            ) : currentEnseignants.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-state">
                  <div className="empty-state-inner">
                    <FaGraduationCap className="empty-icon" />
                    <p>
                      {searchTerm
                        ? `Aucun résultat pour "${searchTerm}"`
                        : "Aucun enseignant enregistré"}
                    </p>
                    {!searchTerm && (
                      <button
                        className="add-primary-btn"
                        onClick={() => setShowFormModal(true)}
                      >
                        <FaPlus /> Ajouter le premier enseignant
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentEnseignants.map((ens) => (
                <tr key={ens.id}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar">
                        {ens.nom.charAt(0).toUpperCase()}
                      </div>
                      <div className="user-info">
                        <span className="user-full-name">
                          {ens.nom} {ens.prenom}
                        </span>
                        <span className="user-username">
                          @{ens.username || "user"}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="email-td">{ens.email}</td>
                  <td>{ens.telephone || <span className="td-empty">—</span>}</td>
                  <td>{new Date(ens.createdAt).toLocaleDateString("fr-FR")}</td>
                  <td className="td-actions">
                    <div className="enseignants-actions-wrapper">
                      <button
                        className="action-icon-btn view"
                        onClick={() => viewDetails(ens)}
                        title="Voir détails"
                      >
                        <FaEye />
                      </button>
                      <button
                        className="action-icon-btn edit"
                        onClick={() => startEdit(ens)}
                        title="Modifier"
                      >
                        <FaEdit />
                      </button>
                      <button
                        className="action-icon-btn key"
                        onClick={() => handleResetPassword(ens.id, `${ens.nom} ${ens.prenom}`)}
                        title="Réinitialiser le mot de passe"
                      >
                        <FaKey />
                      </button>
                      <button
                        className={`action-icon-btn ${ens.isBlocked ? "unblock" : "block"}`}
                        onClick={() => handleToggleBlock(ens)}
                        title={ens.isBlocked ? "Débloquer" : "Bloquer"}
                      >
                        {ens.isBlocked ? <FaLockOpen /> : <FaLock />}
                      </button>
                      <button
                        className="action-icon-btn delete"
                        onClick={() => handleDelete(ens.id, `${ens.nom} ${ens.prenom}`)}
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

      {/* ── PAGINATION ── */}
      {!tableLoading && totalPages > 1 && (
        <div className="pagination-container">
          <span className="pagination-info">
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedEnseignants.length)}
            {" "}sur {sortedEnseignants.length}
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
                const showPage =
                  page === 1 || page === totalPages ||
                  Math.abs(page - currentPage) <= 1;
                const showDots =
                  Math.abs(page - currentPage) === 2 &&
                  page !== 1 && page !== totalPages;

                if (showDots) {
                  return <span key={i} className="page-dots">…</span>;
                }
                if (!showPage) return null;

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

      {/* MODAL 1 : FORMULAIRE AJOUT / ÉDITION */}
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
                  {editingId ? "Modifier le profil" : "Nouveau Compte Enseignant"}
                </h3>
              </div>
              <button className="modal-close-btn" onClick={closeFormModal}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-form">
              <div className="form-group-row">
                <div className="input-field-container">
                  <label htmlFor="input-nom">Nom *</label>
                  <div className="input-icon-box">
                    <FaUser className="inner-icon" />
                    <input
                      id="input-nom"
                      type="text"
                      placeholder="ex: Ben Ali"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>
                <div className="input-field-container">
                  <label htmlFor="input-prenom">Prénom *</label>
                  <div className="input-icon-box">
                    <FaUser className="inner-icon" />
                    <input
                      id="input-prenom"
                      type="text"
                      placeholder="ex: Ahmed"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>
              </div>

              <div className="input-field-container">
                <label htmlFor="input-email">Adresse Email Personnel *</label>
                <div className="input-icon-box">
                  <FaEnvelope className="inner-icon" />
                  <input
                    id="input-email"
                    type="email"
                    placeholder="ahmed.benali@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="input-field-container">
                <label htmlFor="input-tel">Numéro de Téléphone</label>
                <div className="input-icon-box">
                  <FaPhone className="inner-icon" />
                  <input
                    id="input-tel"
                    type="tel"
                    placeholder="ex: 22 345 678"
                    value={tel}
                    onChange={(e) => setTel(e.target.value)}
                    maxLength={15}
                    autoComplete="off"
                  />
                </div>
              </div>

              {!editingId && (
                <div className="form-info-msg">
                  💡 Un email avec les identifiants de connexion sera envoyé
                  automatiquement à l'enseignant.
                </div>
              )}

              {error && (
                <div className="form-error-msg">⚠️ {error}</div>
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
                    : editingId
                      ? "Sauvegarder les modifications"
                      : "Créer l'accès système"
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2 : DÉTAILS ENSEIGNANT */}
      {showModal && selectedEnseignant && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaGraduationCap className="modal-title-icon" />
                <h3>Profil Enseignant</h3>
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
                    {selectedEnseignant.nom.charAt(0).toUpperCase()}
                  </span>
                </div>
                <h4>{selectedEnseignant.nom} {selectedEnseignant.prenom}</h4>
                <span className="details-username-tag">
                  @{selectedEnseignant.username || "username"}
                </span>
              </div>

              <div className="details-info-grid">
                <div className="details-card">
                  <span className="details-label">📧 Email</span>
                  <span className="details-value" title={selectedEnseignant.email}>
                    {selectedEnseignant.email}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">📱 Contact mobile</span>
                  <span className="details-value">
                    {selectedEnseignant.telephone || "Non renseigné"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">📅 Date de création</span>
                  <span className="details-value">
                    {new Date(selectedEnseignant.createdAt).toLocaleDateString("fr-FR")}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">🎓 Séances affectées</span>
                  <span className="details-value">
                    {selectedEnseignant.seancesCount || 0} séance(s)
                  </span>
                </div>
              </div>

              <div className="details-quick-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowModal(false);
                    startEdit(selectedEnseignant);
                  }}
                >
                  <FaEdit /> Modifier
                </button>
                <button
                  className="btn-danger-outline"
                  onClick={() => {
                    setShowModal(false);
                    handleDelete(
                      selectedEnseignant.id,
                      `${selectedEnseignant.nom} ${selectedEnseignant.prenom}`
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

export default GestionEnseignants;