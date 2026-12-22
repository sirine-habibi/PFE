import React, { useState, useEffect, useCallback } from "react";
import "./GestionClasses.css";
import {
  FaSearch, FaEdit, FaTrash, FaPlusCircle, FaTimes,
  FaSort, FaSortUp, FaSortDown, FaChalkboard, FaBuilding,
  FaFilePdf, FaFileExcel, FaLayerGroup, FaEye,
  FaUserGraduate, FaChalkboardTeacher,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

const SWAL_DARK = {
  background: "#151A21",
  color: "#E8EBF0"
};

const PRIMARY = "#6F9BFF";
const API = "http://localhost:3000";

const initiales = (prenom, nom) =>
  `${(prenom || "").charAt(0)}${(nom || "").charAt(0)}`.toUpperCase() || "?";

// Valeur utilisée pour le tri de chaque colonne
const valeurTri = (c, key) => {
  if (key === "departement") return c.departement?.nom || "";
  if (key === "nbEtudiants") return c.nbEtudiants ?? 0;
  return c[key] || "";
};

function GestionClasses() {
  const [classes, setClasses] = useState([]);
  const [departements, setDepartements] = useState([]);
  const [nom, setNom] = useState("");
  const [niveau, setNiveau] = useState("");
  const [departementId, setDepartementId] = useState("");
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  // Détail d'une classe
  const [detailClasse, setDetailClasse] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState("etudiants");

  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");

  const fetchData = useCallback(async () => {
    setTableLoading(true);

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [resClasses, resDepts] = await Promise.all([
        fetch(`${API}/classes`, { headers }),

        fetch(`${API}/departements/institut/${institutId}`, {
          headers,
        }),
      ]);

      if (!resClasses.ok) {
        throw new Error(`Erreur classes : ${resClasses.status}`);
      }

      if (!resDepts.ok) {
        throw new Error(`Erreur départements : ${resDepts.status}`);
      }

      const dataClasses = await resClasses.json();
      const dataDepts = await resDepts.json();

      setClasses(Array.isArray(dataClasses) ? dataClasses : []);
      setDepartements(Array.isArray(dataDepts) ? dataDepts : []);

      setCurrentPage(1);

    } catch (err) {
      console.error("Erreur chargement :", err);

      Swal.fire({
        icon: "error",
        title: "Erreur de chargement",
        text: err.message || "Impossible de charger les classes.",
        ...SWAL_DARK,
        confirmButtonColor: PRIMARY,
      });

    } finally {
      setTableLoading(false);
    }
  }, [token, institutId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const resetForm = () => {
    setNom(""); setNiveau(""); setDepartementId("");
    setEditingId(null); setIsModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nom.trim()) {
      Swal.fire({
        icon: "warning", title: "Nom requis",
        text: "Le nom de la classe est obligatoire.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
      return;
    }
    if (!departementId) {
      Swal.fire({
        icon: "warning", title: "Département requis",
        text: "Veuillez sélectionner un département.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
      return;
    }

    setLoading(true);
    const url = editingId
      ? `${API}/classes/${editingId}`
      : `${API}/classes`;
    const method = editingId ? "PATCH" : "POST";
    const payload = {
      nom: nom.trim(), niveau: niveau.trim(),
      departementId: parseInt(departementId),
      ...(!editingId && { institutId: Number(institutId) }),
    };

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        Swal.fire({
          icon: "success",
          title: editingId ? "Classe modifiée !" : "Classe créée !",
          ...SWAL_DARK, confirmButtonColor: PRIMARY,
          timer: 2000, showConfirmButton: false,
        });
        resetForm(); fetchData();
      } else {
        const err = await res.json();
        Swal.fire({
          icon: "error", title: "Erreur",
          text: err.message || "Une erreur est survenue.",
          ...SWAL_DARK, confirmButtonColor: PRIMARY,
        });
      }
    } catch {
      Swal.fire({
        icon: "error", title: "Serveur injoignable",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (classe) => {
    setEditingId(classe.id);
    setNom(classe.nom);
    setNiveau(classe.niveau || "");
    setDepartementId(classe.departementId || classe.departement?.id || "");
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Supprimer cette classe ?",
      text: "Cette action est irréversible.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#1c1f28",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (!result.isConfirmed) return;
    try {
      const res = await fetch(`${API}/classes/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        Swal.fire({
          title: "Supprimée !", icon: "success",
          ...SWAL_DARK, confirmButtonColor: PRIMARY,
          timer: 1500, showConfirmButton: false,
        });
        fetchData();
      }
    } catch {
      Swal.fire({
        icon: "error", title: "Erreur réseau",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
    }
  };

  /* ---------- Détail d'une classe ---------- */
  const openDetail = async (classe, tab = "etudiants") => {
    setDetailClasse(classe);
    setDetailTab(tab);
    setDetailData(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`${API}/classes/${classe.id}/details`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Erreur");
      setDetailData(await res.json());
    } catch {
      setDetailData({ etudiants: [], enseignants: [] });
      Swal.fire({
        icon: "error", title: "Erreur",
        text: "Impossible de charger le détail de la classe.",
        ...SWAL_DARK, confirmButtonColor: PRIMARY,
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setDetailClasse(null);
    setDetailData(null);
  };

  /* ---------- Tri / filtre / pagination ---------- */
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

  const filtered = classes.filter((c) =>
    `${c.nom} ${c.niveau} ${c.departement?.nom || ""}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    const valA = valeurTri(a, sortConfig.key);
    const valB = valeurTri(b, sortConfig.key);
    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sorted.length / itemsPerPage);
  const current = sorted.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("SmartClass - Liste des Classes", 14, 20);
    autoTable(doc, {
      head: [["Classe", "Niveau", "Département", "Étudiants"]],
      body: sorted.map((c) => [c.nom, c.niveau || "—", c.departement?.nom || "—", c.nbEtudiants ?? 0]),
      startY: 30,
      headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255] },
    });
    doc.save("Classes_SmartClass.pdf");
  };

  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(
      sorted.map((c) => ({
        Classe: c.nom,
        Niveau: c.niveau || "—",
        Département: c.departement?.nom || "—",
        Étudiants: c.nbEtudiants ?? 0,
      }))
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Classes");
    XLSX.writeFile(workbook, "Classes_SmartClass.xlsx");
  };

  const nbNiveaux = new Set(classes.map((c) => c.niveau).filter(Boolean)).size;
  const nbDepts = new Set(classes.map((c) => c.departementId || c.departement?.id).filter(Boolean)).size;

  const etudiants = detailData?.etudiants ?? [];
  const enseignants = detailData?.enseignants ?? [];

  return (
    <div className="gestion-classes-page">

      {/* ── STATS ── */}
      <div className="gcl-stats-row">
        <div className="gcl-stat-mini">
          <div className="gcl-stat-top-line" />
          <div className="gcl-stat-icon">
            <FaChalkboard />
          </div>
          <div>
            <div className="gcl-stat-value">{classes.length}</div>
            <div className="gcl-stat-label">Total classes</div>
          </div>
        </div>
        <div className="gcl-stat-mini">
          <div className="gcl-stat-top-line success" />
          <div className="gcl-stat-icon success">
            <FaLayerGroup />
          </div>
          <div>
            <div className="gcl-stat-value">{nbNiveaux}</div>
            <div className="gcl-stat-label">Niveaux utilisés</div>
          </div>
        </div>
        <div className="gcl-stat-mini">
          <div className="gcl-stat-top-line warning" />
          <div className="gcl-stat-icon warning">
            <FaBuilding />
          </div>
          <div>
            <div className="gcl-stat-value">{nbDepts}</div>
            <div className="gcl-stat-label">Départements couverts</div>
          </div>
        </div>
      </div>

      {/* ── CONTRÔLES ── */}
      <div className="table-controls">
        <div className="search-section">
          <div className="search-wrapper">
            <FaSearch className="search-icon" />
            <input
              type="text"
              placeholder="Rechercher une classe..."
              className="search-input"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            />
            {searchTerm && (
              <button className="search-clear-btn" onClick={() => setSearchTerm("")}>
                <FaTimes />
              </button>
            )}
          </div>

          {searchTerm && (
            <p className="results-counter">
              <strong className="counter-accent">{filtered.length}</strong>
              {" "}résultat{filtered.length > 1 ? "s" : ""} pour "
              <em>{searchTerm}</em>"
            </p>
          )}
        </div>

        <div className="action-buttons-group">
          <button className="add-primary-btn" onClick={() => { resetForm(); setIsModalOpen(true); }}>
            <FaPlusCircle /> <span>Ajouter une classe</span>
          </button>
          <button className="export-btn pdf" onClick={exportPDF} disabled={sorted.length === 0}>
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button className="export-btn excel" onClick={exportExcel} disabled={sorted.length === 0}>
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {/* ── MODALE AJOUT / MODIFICATION ── */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={resetForm}>
          <div className="modal-content glass-effect" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                {editingId
                  ? <FaEdit className="modal-title-icon" />
                  : <FaPlusCircle className="modal-title-icon" />
                }
                <h3>{editingId ? "Modifier la classe" : "Nouvelle Classe"}</h3>
              </div>
              <button className="modal-close-btn" onClick={resetForm}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group-row">
                <div className="input-field-container">
                  <label>Nom de la classe *</label>
                  <div className="input-icon-box">
                    <FaChalkboard className="inner-icon" />
                    <input
                      type="text"
                      placeholder="ex: Mastère M1 A"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="input-field-container">
                  <label>Niveau</label>
                  <div className="input-icon-box">
                    <FaLayerGroup className="inner-icon" />
                    <select value={niveau} onChange={(e) => setNiveau(e.target.value)}>
                      <option value="">-- Choisir un niveau --</option>
                      <option value="Licence 1">Licence 1</option>
                      <option value="Licence 2">Licence 2</option>
                      <option value="Licence 3">Licence 3</option>
                      <option value="Master 1">Master 1</option>
                      <option value="Master 2">Master 2</option>
                      <option value="Doctorat">Doctorat</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="input-field-container">
                <label>Département *</label>
                <div className="input-icon-box">
                  <FaBuilding className="inner-icon" />
                  <select value={departementId} onChange={(e) => setDepartementId(e.target.value)} required>
                    <option value="">-- Choisir un département --</option>
                    {departements.map((dept) => (
                      <option key={dept.id} value={dept.id}>{dept.nom}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm} disabled={loading}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Traitement..." : editingId ? "Sauvegarder" : "Créer la classe"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODALE DÉTAIL D'UNE CLASSE ── */}
      {detailClasse && (
        <div className="modal-overlay" onClick={closeDetail}>
          <div className="modal-content glass-effect cld-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaChalkboard className="modal-title-icon" />
                <h3>{detailClasse.nom}</h3>
              </div>
              <button className="modal-close-btn" onClick={closeDetail}>
                <FaTimes />
              </button>
            </div>

            <p className="cld-sub">
              {detailClasse.niveau || "Niveau non défini"} · {detailClasse.departement?.nom || "Sans département"}
            </p>

            <div className="cld-tabs">
              <button
                className={`cld-tab ${detailTab === "etudiants" ? "active" : ""}`}
                onClick={() => setDetailTab("etudiants")}
              >
                <FaUserGraduate /> Étudiants
                <span className="cld-tab-count">{etudiants.length}</span>
              </button>
              <button
                className={`cld-tab ${detailTab === "enseignants" ? "active" : ""}`}
                onClick={() => setDetailTab("enseignants")}
              >
                <FaChalkboardTeacher /> Enseignants
                <span className="cld-tab-count">{enseignants.length}</span>
              </button>
            </div>

            {detailLoading ? (
              <p className="cld-empty">Chargement…</p>
            ) : (
              <>
                {detailTab === "etudiants" && (
                  etudiants.length === 0 ? (
                    <p className="cld-empty">Aucun étudiant affecté à cette classe.</p>
                  ) : (
                    <div className="cld-table-wrap">
                      <table className="cld-table">
                        <thead>
                          <tr><th>Étudiant</th><th>CIN</th><th>Email</th><th>Statut</th></tr>
                        </thead>
                        <tbody>
                          {etudiants.map((e) => (
                            <tr key={e.id}>
                              <td className="strong">
                                <div className="cld-person">
                                  <span className="cld-initials">{initiales(e.prenom, e.nom)}</span>
                                  {e.prenom} {e.nom}
                                </div>
                              </td>
                              <td>{e.cin || "—"}</td>
                              <td>{e.email || "—"}</td>
                              <td>
                                {e.statut
                                  ? <span className={`cld-badge ${String(e.statut).toLowerCase().startsWith("compl") ? "ok" : ""}`}>{e.statut}</span>
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}

                {detailTab === "enseignants" && (
                  enseignants.length === 0 ? (
                    <p className="cld-empty">Aucun enseignant n'est affecté à cette classe dans l'emploi du temps.</p>
                  ) : (
                    <div className="cld-table-wrap">
                      <table className="cld-table">
                        <thead>
                          <tr><th>Enseignant</th><th>Matières</th><th>Séances / semaine</th></tr>
                        </thead>
                        <tbody>
                          {enseignants.map((e) => (
                            <tr key={e.id}>
                              <td className="strong">
                                <div className="cld-person">
                                  <span className="cld-initials">{initiales(e.prenom, e.nom)}</span>
                                  {e.prenom} {e.nom}
                                </div>
                              </td>
                              <td>{e.matieres.join(", ")}</td>
                              <td>{e.nbSeances}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── TABLEAU ── */}
      <div className="table-container-card">
        <table className="gestion-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("nom")} className="sortable-header">
                Classe {getSortIcon("nom")}
              </th>
              <th onClick={() => requestSort("niveau")} className="sortable-header">
                Niveau {getSortIcon("niveau")}
              </th>
              <th onClick={() => requestSort("departement")} className="sortable-header">
                Département {getSortIcon("departement")}
              </th>
              <th onClick={() => requestSort("nbEtudiants")} className="sortable-header">
                Étudiants {getSortIcon("nbEtudiants")}
              </th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableLoading ? (
              [...Array(3)].map((_, i) => (
                <tr key={i} className="skeleton-row">
                  <td><div className="skeleton-cell user-skeleton" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : current.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-state">
                  <div className="empty-state-inner">
                    <FaChalkboard className="empty-icon" />
                    <p>{searchTerm ? `Aucune classe pour "${searchTerm}"` : "Aucune classe enregistrée"}</p>
                    {!searchTerm && (
                      <button className="add-primary-btn" onClick={() => setIsModalOpen(true)}>
                        <FaPlusCircle /> Ajouter la première classe
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              current.map((classe) => (
                <tr key={classe.id}>
                  <td>
                    <div className="user-cell">
                      <div className="classe-avatar">
                        <FaChalkboard />
                      </div>
                      <span className="user-full-name">{classe.nom}</span>
                    </div>
                  </td>
                  <td>
                    {classe.niveau
                      ? <span className="badge-niveau">{classe.niveau}</span>
                      : <span className="td-empty">—</span>
                    }
                  </td>
                  <td>
                    <span className="institut-tag">{classe.departement?.nom || "—"}</span>
                  </td>
                  <td>
                    <button
                      className={`cld-nb ${(classe.nbEtudiants ?? 0) === 0 ? "empty" : ""}`}
                      onClick={() => openDetail(classe, "etudiants")}
                      title="Voir les étudiants de cette classe"
                    >
                      <FaUserGraduate /> {classe.nbEtudiants ?? 0}
                    </button>
                  </td>
                  <td className="td-actions">
                    <div className="actions-wrapper">
                      <button className="action-icon-btn view" onClick={() => openDetail(classe)} title="Voir le détail">
                        <FaEye />
                      </button>
                      <button className="action-icon-btn edit" onClick={() => handleEdit(classe)} title="Modifier">
                        <FaEdit />
                      </button>
                      <button className="action-icon-btn delete" onClick={() => handleDelete(classe.id)} title="Supprimer">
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
      {totalPages > 1 && !tableLoading && (
        <div className="pagination-container">

          <span className="pagination-info">
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sorted.length)}
            {" "}sur {sorted.length}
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
                  page === 1 ||
                  page === totalPages ||
                  Math.abs(page - currentPage) <= 1;
                const showDots =
                  Math.abs(page - currentPage) === 2 &&
                  page !== 1 &&
                  page !== totalPages;

                if (showDots) return <span key={i} className="page-dots">…</span>;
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
    </div>
  );
}

export default GestionClasses;