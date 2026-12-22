import React, { useState, useEffect, useCallback, useRef } from "react";
import "./GestionEtudiants.css";

import {
  FaSearch, FaTrash, FaPlusCircle, FaTimes, FaUser,
  FaEnvelope, FaImage, FaSort, FaSortUp, FaSortDown,
  FaFilePdf, FaFileExcel, FaEdit, FaKey,
  FaUserGraduate, FaCheckCircle, FaClock, FaChalkboard,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { useSocketContext } from "../../context/SocketContext";

const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };
const API = "http://localhost:3000";

// Valeur utilisée pour trier chaque colonne
const valeurTri = (e, key) => {
  if (key === "classe") return e.classe?.nom || "";
  return e[key] ?? "";
};

// Libellé lisible du statut (même rendu que dans le tableau)
const libelleStatut = (statut) => (statut === "complet" ? "Complété" : "En attente");

function GestionEtudiants() {
  const [etudiants, setEtudiants] = useState([]);
  const [classes, setClasses] = useState([]);
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [classeId, setClasseId] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [classeFilter, setClasseFilter] = useState(""); // "" = toutes, "none" = sans classe, sinon id
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  const [editingEtudiant, setEditingEtudiant] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editNom, setEditNom] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editClasseId, setEditClasseId] = useState("");
  const [editPhoto, setEditPhoto] = useState(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState(null);

  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);
  const { socket } = useSocketContext();

  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");


  const libelleStatut = (statut) => (statut === "complet" ? "Complété" : "En attente");
  // ── WEBSOCKET ──
  useEffect(() => {
    if (!socket) return;

    const handler = (data) => {
      fetchEtudiants();
      Swal.fire({
        toast: true, position: "top-end", icon: "success",
        title: data.message, showConfirmButton: false, timer: 4000,
        ...SWAL_DARK,
      });
    };

    socket.on("nouvel_etudiant", handler);

    return () => { socket.off("nouvel_etudiant", handler); };
  }, [socket]);

  const fetchEtudiants = useCallback(async () => {
    setTableLoading(true);
    try {
      const res = await fetch(
        `${API}/etudiants/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      setEtudiants(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement:", err);
    } finally {
      setTableLoading(false);
    }
  }, [token, institutId]);

  // GET /classes : l'institut est déduit du token côté serveur
  const fetchClasses = useCallback(async () => {
    try {
      const res = await fetch(`${API}/classes`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        console.error("Erreur chargement classes:", res.status, data);
      }
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement classes:", err);
      setClasses([]);
    }
  }, [token]);

  useEffect(() => { fetchEtudiants(); }, [fetchEtudiants]);
  useEffect(() => { fetchClasses(); }, [fetchClasses]);

  const resetForm = () => {
    setNom(""); setEmail(""); setClasseId(""); setPhoto(null);
    setPhotoPreview(null); setIsModalOpen(false);
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) { setPhoto(file); setPhotoPreview(URL.createObjectURL(file)); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nom.trim()) {
      Swal.fire({ icon: "warning", title: "Nom requis", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
      return;
    }
    if (!email.trim()) {
      Swal.fire({ icon: "warning", title: "Email requis", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append("nom", nom);
    formData.append("email", email);
    formData.append("institutId", institutId);
    if (classeId) formData.append("classeId", classeId);
    if (photo) formData.append("photo", photo);

    try {
      const res = await fetch(`${API}/etudiants/inviter`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      if (res.ok) {
        Swal.fire({
          icon: "success", title: "Invitation envoyée !",
          html: `Un email a été envoyé à <b>${email}</b>`,
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
        });
        resetForm(); fetchEtudiants(); fetchClasses();
      } else {
        const err = await res.json();
        Swal.fire({ icon: "error", title: "Erreur", text: err.message, ...SWAL_DARK, confirmButtonColor: "#6366f1" });
      }
    } catch {
      Swal.fire({ icon: "error", title: "Serveur injoignable", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
    } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Supprimer cet étudiant ?", text: "Cette action est irréversible.",
      icon: "warning", showCancelButton: true,
      confirmButtonColor: "#ef4444", cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, supprimer", cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (!result.isConfirmed) return;
    try {
      const res = await fetch(`${API}/etudiants/${id}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        Swal.fire({ title: "Supprimé !", icon: "success", ...SWAL_DARK, confirmButtonColor: "#6366f1", timer: 1500, showConfirmButton: false });
        fetchEtudiants(); fetchClasses();
      }
    } catch {
      Swal.fire({ icon: "error", title: "Erreur réseau", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
    }
  };

  const handleEditClick = (etudiant) => {
    setEditingEtudiant(etudiant);
    setEditNom(etudiant.nom);
    setEditEmail(etudiant.email);
    setEditClasseId(etudiant.classeId ? String(etudiant.classeId) : "");
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/etudiants/${editingEtudiant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          nom: editNom,
          classeId: editClasseId ? Number(editClasseId) : null,
        }),
      });
      if (res.ok) {
        Swal.fire({ icon: "success", title: "Modifié !", ...SWAL_DARK, confirmButtonColor: "#6366f1", timer: 1500, showConfirmButton: false });
        setIsEditModalOpen(false); fetchEtudiants(); fetchClasses();
      } else {
        const err = await res.json();
        Swal.fire({ icon: "error", title: "Erreur", text: err.message, ...SWAL_DARK, confirmButtonColor: "#6366f1" });
      }
    } catch {
      Swal.fire({ icon: "error", title: "Erreur", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
    } finally { setLoading(false); }
  };

  const handleResetIdentifiant = async (etudiant) => {
    const result = await Swal.fire({
      title: "Réinitialiser l'identifiant ?",
      html: `Un nouvel identifiant sera généré et envoyé à <b>${etudiant.email}</b>`,
      icon: "question", showCancelButton: true,
      confirmButtonColor: "#6366f1", cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, réinitialiser", cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (!result.isConfirmed) return;
    try {
      const res = await fetch(`${API}/etudiants/${etudiant.id}/reset-identifiant`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        Swal.fire({
          icon: "success", title: "Identifiant réinitialisé !",
          html: `Un email a été envoyé à <b>${etudiant.email}</b>`,
          ...SWAL_DARK, confirmButtonColor: "#6366f1",
        });
        fetchEtudiants();
      }
    } catch {
      Swal.fire({ icon: "error", title: "Erreur", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
    }
  };

  const handleCsvImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImporting(true);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("institutId", institutId);
    try {
      const res = await fetch(`${API}/etudiants/import-csv`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` }, body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        const { succes, echecs } = data;
        let html = `<p><b>${succes}</b> étudiant(s) invité(s) avec succès.</p>`;
        if (echecs.length > 0) {
          html += `<p style="color:#fbbf24; margin-top:10px;"><b>${echecs.length}</b> ligne(s) ignorée(s)</p>`;
          html += `<ul style="text-align:left; font-size:0.8rem;">`;
          echecs.forEach((e) => { html += `<li>${e.ligne.email || "?"} — ${e.raison}</li>`; });
          html += `</ul>`;
        }
        Swal.fire({ icon: succes > 0 ? "success" : "warning", title: "Import terminé", html, ...SWAL_DARK, confirmButtonColor: "#6366f1" });
        fetchEtudiants();
      }
    } catch {
      Swal.fire({ icon: "error", title: "Erreur réseau", ...SWAL_DARK, confirmButtonColor: "#6366f1" });
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  };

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

  // Filtre : recherche texte + classe sélectionnée
  const filtered = etudiants.filter((e) => {
    const okClasse =
      classeFilter === "" ? true
        : classeFilter === "none" ? !e.classeId
          : String(e.classeId) === classeFilter;
    const okTexte = `${e.nom} ${e.email} ${e.cin || ""} ${e.classe?.nom || ""}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    return okClasse && okTexte;
  });

  const sorted = [...filtered].sort((a, b) => {
    const valA = valeurTri(a, sortConfig.key);
    const valB = valeurTri(b, sortConfig.key);
    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const totalPages = Math.ceil(sorted.length / itemsPerPage);
  const current = sorted.slice(indexOfFirstItem, indexOfLastItem);

  // Les exports respectent la recherche et le filtre de classe
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("SmartClass - Liste des Étudiants", 14, 20);
    autoTable(doc, {
      head: [["Nom", "Email", "CIN", "Classe", "Statut"]],
      body: sorted.map((e) => [
        e.nom,
        e.email,
        e.cin || "—",
        e.classe?.nom || "—",
        libelleStatut(e.statut),
      ]),
      startY: 30,
      headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255] },
    });
    doc.save("Etudiants_SmartClass.pdf");
  };

  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(
      sorted.map((e) => ({
        Nom: e.nom,
        Email: e.email,
        CIN: e.cin || "—",
        Classe: e.classe?.nom || "—",
        Statut: libelleStatut(e.statut),
      }))
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Étudiants");
    XLSX.writeFile(workbook, "Etudiants_SmartClass.xlsx");
  };

  const optionsClasses = classes.map((c) => (
    <option key={c.id} value={c.id}>
      {c.nom}{c.niveau ? ` · ${c.niveau}` : ""}
    </option>
  ));

  return (
    <div className="gestion-page gestion-etudiants-page">

      {/* ── STATS ── */}
      <div className="ge-etu-stats-row">
        <div className="ge-etu-stat-mini">
          <div className="ge-etu-stat-top-line" />
          <div className="ge-etu-stat-icon">
            <FaUserGraduate />
          </div>
          <div>
            <div className="ge-etu-stat-value">{etudiants.length}</div>
            <div className="ge-etu-stat-label">Total étudiants</div>
          </div>
        </div>
        <div className="ge-etu-stat-mini">
          <div className="ge-etu-stat-top-line success" />
          <div className="ge-etu-stat-icon success">
            <FaCheckCircle />
          </div>
          <div>
            <div className="ge-etu-stat-value">
              {etudiants.filter((e) => e.statut === "complet").length}
            </div>
            <div className="ge-etu-stat-label">Profils complétés</div>
          </div>
        </div>
        <div className="ge-etu-stat-mini">
          <div className="ge-etu-stat-top-line warning" />
          <div className="ge-etu-stat-icon warning">
            <FaClock />
          </div>
          <div>
            <div className="ge-etu-stat-value">
              {etudiants.filter((e) => e.statut !== "complet").length}
            </div>
            <div className="ge-etu-stat-label">En attente</div>
          </div>
        </div>
      </div>

      {/* ── CONTRÔLES ── */}
      <div className="table-controls">
        <div className="search-section">
          <div className="ge-filter-row">
            <div className="search-wrapper">
              <FaSearch className="search-icon" />
              <input
                type="text"
                placeholder="Rechercher un étudiant..."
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

            <select
              className={`ge-select ${classeFilter ? "active" : ""}`}
              value={classeFilter}
              onChange={(e) => { setClasseFilter(e.target.value); setCurrentPage(1); }}
              aria-label="Filtrer par classe"
            >
              <option value="">Toutes les classes</option>
              <option value="none">Sans classe</option>
              {optionsClasses}
            </select>
          </div>

          {(searchTerm || classeFilter) && (
            <p className="results-counter">
              <strong className="counter-accent">{filtered.length}</strong>
              {" "}résultat{filtered.length > 1 ? "s" : ""}
              {searchTerm && <> pour "<em>{searchTerm}</em>"</>}
            </p>
          )}
        </div>

        <div className="action-buttons-group">

          {/* CSV IMPORT */}
          <input type="file" accept=".csv" ref={fileInputRef} onChange={handleCsvImport} style={{ display: "none" }} />
          <button
            className="export-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <FaFileExcel /> <span>{importing ? "Import..." : "Importer CSV"}</span>
          </button>

          {/* INVITER */}
          <button className="add-primary-btn" onClick={() => setIsModalOpen(true)}>
            <FaPlusCircle /> <span>Inviter un étudiant</span>
          </button>

          {/* EXPORTS */}
          <button className="export-btn pdf" onClick={exportPDF} disabled={sorted.length === 0}>
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button className="export-btn excel" onClick={exportExcel} disabled={sorted.length === 0}>
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {/* ── MODAL INVITATION ── */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={resetForm}>
          <div className="modal-content glass-effect" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaPlusCircle className="modal-title-icon" />
                <h3>Inviter un Étudiant</h3>
              </div>
              <button className="modal-close-btn" onClick={resetForm}><FaTimes /></button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="input-field-container">
                <label>Nom complet *</label>
                <div className="input-icon-box">
                  <FaUser className="inner-icon" />
                  <input
                    type="text" placeholder="ex: Ben Ali"
                    value={nom} onChange={(e) => setNom(e.target.value)} required
                  />
                </div>
              </div>

              <div className="input-field-container">
                <label>Adresse Email *</label>
                <div className="input-icon-box">
                  <FaEnvelope className="inner-icon" />
                  <input
                    type="email" placeholder="etudiant@email.com"
                    value={email} onChange={(e) => setEmail(e.target.value)} required
                  />
                </div>
              </div>

              <div className="input-field-container">
                <label>Classe</label>
                <div className="input-icon-box">
                  <FaChalkboard className="inner-icon" />
                  <select value={classeId} onChange={(e) => setClasseId(e.target.value)}>
                    <option value="">-- Aucune classe pour le moment --</option>
                    {optionsClasses}
                  </select>
                </div>
              </div>

              <div className="input-field-container">
                <label>Photo (optionnelle)</label>
                <div className="photo-upload-row">
                  <div className="photo-preview">
                    {photoPreview
                      ? <img src={photoPreview} alt="preview" className="photo-img" />
                      : <div className="photo-placeholder"><FaUser size={20} /></div>
                    }
                  </div>
                  <label className="photo-upload-btn">
                    <FaImage /> Choisir une photo
                    <input type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: "none" }} />
                  </label>
                </div>
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm} disabled={loading}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Envoi..." : "Envoyer l'invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL EDIT ── */}
      {isEditModalOpen && editingEtudiant && (
        <div className="modal-overlay" onClick={() => setIsEditModalOpen(false)}>
          <div className="modal-content glass-effect" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaEdit className="modal-title-icon" />
                <h3>Modifier l'étudiant</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setIsEditModalOpen(false)}><FaTimes /></button>
            </div>

            <form onSubmit={handleEditSubmit} className="modal-form">
              <div className="input-field-container">
                <label>Nom complet *</label>
                <div className="input-icon-box">
                  <FaUser className="inner-icon" />
                  <input
                    type="text" placeholder="ex: Ben Ali"
                    value={editNom} onChange={(e) => setEditNom(e.target.value)} required
                  />
                </div>
              </div>

              <div className="input-field-container">
                <label>Adresse Email</label>
                <div className="input-icon-box">
                  <FaEnvelope className="inner-icon" />
                  <input
                    type="email" value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)} disabled
                  />
                </div>
                <small className="field-hint">L'email ne peut pas être modifié.</small>
              </div>

              <div className="input-field-container">
                <label>Classe</label>
                <div className="input-icon-box">
                  <FaChalkboard className="inner-icon" />
                  <select value={editClasseId} onChange={(e) => setEditClasseId(e.target.value)}>
                    <option value="">-- Aucune classe --</option>
                    {optionsClasses}
                  </select>
                </div>
              </div>

              <div className="input-field-container">
                <label>Photo (optionnelle)</label>
                <div className="photo-upload-row">
                  <div className="photo-preview">
                    {editPhotoPreview
                      ? <img src={editPhotoPreview} alt="preview" className="photo-img" />
                      : <div className="photo-placeholder"><FaUser size={20} /></div>
                    }
                  </div>
                  <label className="photo-upload-btn">
                    <FaImage /> Choisir une photo
                    <input
                      type="file" accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) { setEditPhoto(file); setEditPhotoPreview(URL.createObjectURL(file)); }
                      }}
                      style={{ display: "none" }}
                    />
                  </label>
                </div>
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={() => setIsEditModalOpen(false)} disabled={loading}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? "Traitement..." : "Sauvegarder"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── TABLEAU ── */}
      <div className="table-container-card">
        <table className="gestion-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("nom")} className="sortable-header">
                Étudiant {getSortIcon("nom")}
              </th>
              <th onClick={() => requestSort("email")} className="sortable-header">
                Email {getSortIcon("email")}
              </th>
              <th onClick={() => requestSort("classe")} className="sortable-header">
                Classe {getSortIcon("classe")}
              </th>
              <th>CIN</th>
              <th onClick={() => requestSort("statut")} className="sortable-header">
                Statut {getSortIcon("statut")}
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
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : current.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state">
                  <div className="empty-state-inner">
                    <FaUserGraduate className="empty-icon" />
                    <p>
                      {searchTerm
                        ? `Aucun résultat pour "${searchTerm}"`
                        : classeFilter
                          ? "Aucun étudiant dans cette sélection"
                          : "Aucun étudiant invité"}
                    </p>
                    {!searchTerm && !classeFilter && (
                      <button className="add-primary-btn" onClick={() => setIsModalOpen(true)}>
                        <FaPlusCircle /> Inviter le premier étudiant
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              current.map((etudiant) => (
                <tr key={etudiant.id}>
                  <td>
                    <div className="user-cell">
                      {etudiant.photo ? (
                        <img
                          src={`${API}${etudiant.photo}`}
                          alt=""
                          className="etudiant-photo"
                        />
                      ) : (
                        <div className="user-avatar">
                          {etudiant.nom?.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="user-info">
                        <span className="user-full-name">{etudiant.nom}</span>
                      </div>
                    </div>
                  </td>
                  <td className="email-td">{etudiant.email}</td>
                  <td>
                    {etudiant.classe
                      ? <span className="classe-tag">{etudiant.classe.nom}</span>
                      : <span className="td-empty">—</span>}
                  </td>
                  <td>{etudiant.cin || <span className="td-empty">—</span>}</td>
                  <td>
                    <span className={`statut-badge ${etudiant.statut === "complet" ? "complet" : "attente"}`}>
                      {etudiant.statut === "complet" ? "✓ Complété" : "En attente"}
                    </span>
                  </td>
                  <td className="td-actions">
                    <div className="etudiants-actions-wrapper">
                      <button className="action-icon-btn edit" onClick={() => handleEditClick(etudiant)} title="Modifier">
                        <FaEdit />
                      </button>
                      <button className="action-icon-btn key" onClick={() => handleResetIdentifiant(etudiant)} title="Reset identifiant">
                        <FaKey />
                      </button>
                      <button className="action-icon-btn delete" onClick={() => handleDelete(etudiant.id)} title="Supprimer">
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
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sorted.length)} sur {sorted.length}
          </span>
          <div className="pagination-controls">
            <button onClick={() => setCurrentPage(1)} disabled={currentPage === 1} className="page-arrow">«</button>
            <button onClick={() => setCurrentPage(currentPage - 1)} disabled={currentPage === 1} className="page-arrow">&lt;</button>
            <div className="page-numbers">
              {[...Array(totalPages)].map((_, i) => {
                const page = i + 1;
                const showPage = page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                const showDots = Math.abs(page - currentPage) === 2 && page !== 1 && page !== totalPages;
                if (showDots) return <span key={i} className="page-dots">…</span>;
                if (!showPage) return null;
                return (
                  <button key={i} onClick={() => setCurrentPage(page)} className={`page-item ${currentPage === page ? "active" : ""}`}>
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
    </div>
  );
}

export default GestionEtudiants;