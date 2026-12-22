import React, { useState, useEffect, useCallback, useMemo } from "react";
import "./GestionDepartements.css";
import {
  FaTrash, FaSearch, FaEdit, FaBuilding, FaTimes, FaPlus,
  FaSort, FaSortUp, FaSortDown, FaEye, FaFilePdf, FaFileExcel,
  FaUserTie, FaGraduationCap, FaLayerGroup,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const SWAL_DARK = {
  background: "#151A21",
  color: "#E8EBF0",
};

const PRIMARY = "#6F9BFF";

function GestionDepartements() {
  const [departements, setDepartements] = useState([]);
  const [responsables, setResponsables] = useState([]);
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [responsableId, setResponsableId] = useState("");
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [selectedDept, setSelectedDept] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;

  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");
  const adminInstitutNom = localStorage.getItem("institutNom") || "Mon Institut";

  /* ── FETCH ── */
  const fetchData = useCallback(async () => {
    setTableLoading(true);
    try {
      if (!institutId) { window.location.href = "/login"; return; }

      const resDept = await fetch(
        `http://localhost:3000/departements/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (resDept.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        return;
      }

      const dataDept = await resDept.json();
      setDepartements(
        Array.isArray(dataDept) ? dataDept
          : Array.isArray(dataDept?.data) ? dataDept.data : []
      );

      /* Liste des responsables de l'institut (pour le select du formulaire) */
      try {
        const resResp = await fetch(
          `http://localhost:3000/departements/institut/${institutId}/responsables`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (resResp.ok) {
          const dataResp = await resResp.json();
          setResponsables(
            Array.isArray(dataResp) ? dataResp
              : Array.isArray(dataResp?.data) ? dataResp.data : []
          );
        } else {
          console.error("Responsables : HTTP", resResp.status, await resResp.text());
        }
      } catch (errResp) {
        console.error("Responsables :", errResp);
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error", title: "Erreur de connexion",
        text: "Impossible de récupérer les départements.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
    } finally {
      setTableLoading(false);
    }
  }, [token, institutId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── RESPONSABLES DISPONIBLES ──
     = ceux qui ne gèrent aucun département,
       + celui du département en cours de modification */
  const availableResponsables = useMemo(() => {
    const assignedIds = new Set(
      departements
        .filter((d) => d.responsable && d.id !== editingId)
        .map((d) => d.responsable.id)
    );
    return responsables.filter((r) => !assignedIds.has(r.id));
  }, [responsables, departements, editingId]);

  /* ── SAVE ── */
  const handleSave = async (e) => {
    e.preventDefault();
    if (!nom.trim()) {
      Swal.fire({
        icon: "warning", title: "Champ requis",
        text: "Le nom du département est obligatoire.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
      return;
    }

    setLoading(true);
    const url = editingId
      ? `http://localhost:3000/departements/${editingId}`
      : "http://localhost:3000/departements";
    const method = editingId ? "PATCH" : "POST";
    const payload = {
      nom: nom.trim(),
      description: description.trim(),
      institutId: Number(institutId),
      responsableId: responsableId ? Number(responsableId) : null,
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
          title: editingId ? "Département modifié !" : "Département créé !",
          text: `Le département "${nom}" a été enregistré avec succès.`,
          ...SWAL_DARK, confirmButtonColor: PRIMARY, timer: 2500,
        });
        closeFormModal();
        fetchData();
      } else {
        const errorData = await res.json();
        const msg = Array.isArray(errorData.message)
          ? errorData.message.join(", ")
          : errorData.message;
        Swal.fire({
          icon: "error", title: "Erreur",
          text: msg || "Une erreur est survenue.",
          ...SWAL_DARK, confirmButtonColor: PRIMARY,
        });
      }
    } catch {
      Swal.fire({
        icon: "error", title: "Erreur réseau",
        text: "Impossible de joindre le serveur.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
    } finally {
      setLoading(false);
    }
  };

  const closeFormModal = () => {
    setNom("");
    setDescription("");
    setResponsableId("");
    setEditingId(null);
    setShowFormModal(false);
  };

  const startEdit = (dept) => {
    setEditingId(dept.id);
    setNom(dept.nom);
    setDescription(dept.description || "");
    setResponsableId(dept.responsable?.id ? String(dept.responsable.id) : "");
    setShowFormModal(true);
  };

  const viewDetails = (dept) => { setSelectedDept(dept); setShowDetailsModal(true); };

  /* ── DELETE ── */
  const handleDelete = async (dept) => {
    const hasResponsable = !!dept.responsable;
    const warningText = hasResponsable
      ? `⚠️ Ce département est géré par <b>${dept.responsable.nom} ${dept.responsable.prenom}</b>.<br/>La suppression retirera son affectation.`
      : "Ce département n'a aucun responsable assigné.";

    const result = await Swal.fire({
      title: "Supprimer ce département ?",
      html: `Vous allez supprimer <b>${dept.nom}</b>.<br/><br/>${warningText}`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#F07878",
      cancelButtonColor: "#222A35",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`http://localhost:3000/departements/${dept.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          Swal.fire({
            title: "Supprimé !", text: "Le département a été supprimé.",
            icon: "success", ...SWAL_DARK, confirmButtonColor: PRIMARY,
          });
          fetchData();
        } else {
          const errorData = await res.json();
          Swal.fire({
            icon: "error", title: "Suppression impossible",
            text: errorData.message || "Une erreur est survenue.", ...SWAL_DARK,
          });
        }
      } catch {
        Swal.fire({
          icon: "error", title: "Erreur",
          text: "Action impossible.", ...SWAL_DARK,
        });
      }
    }
  };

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
  const filteredDepts = useMemo(() => {
    return departements.filter((dept) =>
      dept.nom.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [departements, searchTerm]);

  const sortedDepts = useMemo(() => {
    return [...filteredDepts].sort((a, b) => {
      const valA = a[sortConfig.key] ?? "";
      const valB = b[sortConfig.key] ?? "";
      if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
      if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredDepts, sortConfig]);

  const totalPages = Math.ceil(sortedDepts.length / ITEMS_PER_PAGE);
  const indexOfFirstItem = (currentPage - 1) * ITEMS_PER_PAGE;
  const indexOfLastItem = indexOfFirstItem + ITEMS_PER_PAGE;
  const currentDepts = sortedDepts.slice(indexOfFirstItem, indexOfLastItem);

  /* ── EXPORTS ── */
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("SmartClass - Liste des Départements", 14, 20);
    autoTable(doc, {
      head: [["Nom", "Description", "Responsable", "Institut"]],
      body: sortedDepts.map((d) => [
        d.nom,
        d.description || "-",
        d.responsable ? `${d.responsable.nom} ${d.responsable.prenom}` : "Non assigné",
        d.institut?.nom || adminInstitutNom,
      ]),
      startY: 30,
      headStyles: { fillColor: [111, 155, 255], textColor: [14, 17, 22] },
    });
    doc.save("Departements.pdf");
  };

  const exportExcel = () => {
    const data = sortedDepts.map((d) => ({
      Nom: d.nom,
      Description: d.description || "-",
      Responsable: d.responsable
        ? `${d.responsable.nom} ${d.responsable.prenom}`
        : "Non assigné",
      Institut: d.institut?.nom || adminInstitutNom,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Departements");
    XLSX.writeFile(wb, "Departements.xlsx");
  };

  /* ══════════════════════════════════════
     RENDER
  ══════════════════════════════════════ */
  return (
    <div className="gestion-page">

      {/* ── STATS ── */}
      <div className="dept-stats-row">
        <div className="dept-stat-mini">
          <div className="dept-stat-top-line" />
          <div className="dept-stat-icon">
            <FaBuilding />
          </div>
          <div>
            <div className="dept-stat-value">{departements.length}</div>
            <div className="dept-stat-label">Départements</div>
          </div>
        </div>
        <div className="dept-stat-mini">
          <div className="dept-stat-top-line success" />
          <div className="dept-stat-icon success">
            <FaUserTie />
          </div>
          <div>
            <div className="dept-stat-value">
              {departements.filter((d) => d.responsable).length}
            </div>
            <div className="dept-stat-label">Avec responsable</div>
          </div>
        </div>
        <div className="dept-stat-mini">
          <div className="dept-stat-top-line warning" />
          <div className="dept-stat-icon warning">
            <FaLayerGroup />
          </div>
          <div>
            <div className="dept-stat-value">
              {departements.filter((d) => !d.responsable).length}
            </div>
            <div className="dept-stat-label">Non assignés</div>
          </div>
        </div>
      </div>

      {/* ── CONTROLS ── */}
      <div className="table-controls">
        <div className="search-wrapper">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher un département..."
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
            <FaPlus /> <span>Nouveau Département</span>
          </button>
          <button
            className="export-btn pdf"
            onClick={exportPDF}
            disabled={filteredDepts.length === 0}
          >
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button
            className="export-btn excel"
            onClick={exportExcel}
            disabled={filteredDepts.length === 0}
          >
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {/* ── COMPTEUR RÉSULTATS ── */}
      {searchTerm && (
        <div className="results-counter">
          {filteredDepts.length > 0 ? (
            <>
              <strong className="counter-accent">{filteredDepts.length}</strong>
              {" "}résultat{filteredDepts.length > 1 ? "s" : ""} pour{" "}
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
                Département {getSortIcon("nom")}
              </th>
              <th>Responsable</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableLoading ? (
              /* ── SKELETON ── */
              [...Array(3)].map((_, i) => (
                <tr key={i} className="skeleton-row">
                  <td><div className="skeleton-cell user-skeleton" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : currentDepts.length === 0 ? (
              <tr>
                <td colSpan="3" className="empty-state">
                  <div className="empty-state-inner">
                    <FaBuilding className="empty-icon" />
                    <p>
                      {searchTerm
                        ? `Aucun résultat pour "${searchTerm}"`
                        : "Aucun département disponible"}
                    </p>
                    {!searchTerm && (
                      <button
                        className="add-primary-btn"
                        onClick={() => setShowFormModal(true)}
                      >
                        <FaPlus /> Créer le premier département
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentDepts.map((dept) => (
                <tr key={dept.id}>
                  <td>
                    <div className="user-cell">
                      <div className="dept-avatar">
                        <FaBuilding />
                      </div>
                      <div className="user-info">
                        <span className="user-full-name">{dept.nom}</span>
                        <span className="user-username">ID: #{dept.id}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    {dept.responsable ? (
                      <span className="responsable-tag">
                        {dept.responsable.nom} {dept.responsable.prenom}
                      </span>
                    ) : (
                      <span className="no-responsable-tag">Non assigné</span>
                    )}
                  </td>
                  <td className="td-actions">
                    <div className="actions-wrapper">
                      <button
                        className="action-icon-btn view"
                        onClick={() => viewDetails(dept)}
                        title="Voir détails"
                        type="button"
                      >
                        <FaEye />
                      </button>

                      <button
                        className="action-icon-btn edit"
                        onClick={() => startEdit(dept)}
                        title="Modifier"
                        type="button"
                      >
                        <FaEdit />
                      </button>

                      <button
                        className="action-icon-btn delete"
                        onClick={() => handleDelete(dept)}
                        title="Supprimer"
                        type="button"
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
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedDepts.length)}
            {" "}sur {sortedDepts.length}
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
            className="modal-content glass-effect modal-medium"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaBuilding className="modal-title-icon" />
                <h3>{editingId ? "Modifier le Département" : "Créer un Département"}</h3>
              </div>
              <button className="modal-close-btn" onClick={closeFormModal}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSave} className="modal-form">
              <div className="input-field-container">
                <label>Nom du Département *</label>
                <div className="input-icon-box">
                  <FaBuilding className="inner-icon" />
                  <input
                    type="text"
                    placeholder="ex: Génie Informatique"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
              </div>

              <div className="input-field-container">
                <label>Responsable (Optionnel)</label>
                <div className="input-icon-box">
                  <FaUserTie className="inner-icon" />
                  <select
                    className="dept-select"
                    value={responsableId}
                    onChange={(e) => setResponsableId(e.target.value)}
                  >
                    <option value="">— Aucun responsable —</option>
                    {availableResponsables.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nom} {r.prenom}
                      </option>
                    ))}
                  </select>
                </div>
                {availableResponsables.length === 0 && (
                  <span className="field-hint">
                    Aucun responsable disponible : tous sont déjà affectés à un département.
                  </span>
                )}
              </div>

              <div className="input-field-container">
                <label>Description (Optionnelle)</label>
                <textarea
                  className="dept-textarea"
                  placeholder="Brève description du département..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="modal-form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeFormModal}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={loading}
                >
                  {loading
                    ? <><span className="btn-spinner" /> Enregistrement...</>
                    : editingId ? "Enregistrer" : "Créer le département"
                  }
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL DÉTAILS ── */}
      {showDetailsModal && selectedDept && (
        <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaBuilding className="modal-title-icon" />
                <h3>Détails du Département</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowDetailsModal(false)}
              >
                <FaTimes />
              </button>
            </div>

            <div className="modal-body-details">
              <div className="details-identity-block">
                <div className="details-avatar">
                  <FaBuilding />
                </div>
                <h4>{selectedDept.nom}</h4>
                <span className="details-username-tag">ID #{selectedDept.id}</span>
              </div>

              <div className="details-info-grid">
                <div className="details-card full-width">
                  <span className="details-label">📝 Description</span>
                  <span className="details-value">
                    {selectedDept.description || "Aucune description"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">
                    <FaUserTie /> Responsable
                  </span>
                  <span className="details-value">
                    {selectedDept.responsable
                      ? `${selectedDept.responsable.nom} ${selectedDept.responsable.prenom}`
                      : "Non assigné"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">
                    <FaGraduationCap /> Enseignants
                  </span>
                  <span className="details-value">
                    {selectedDept.enseignantsCount || 0} rattaché(s)
                  </span>
                </div>
              </div>

              {/* Actions rapides */}
              <div className="details-quick-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowDetailsModal(false);
                    startEdit(selectedDept);
                  }}
                >
                  <FaEdit /> Modifier
                </button>
                <button
                  className="btn-danger-outline"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleDelete(selectedDept);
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

export default GestionDepartements;