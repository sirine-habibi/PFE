import React, { useState, useEffect, useCallback } from "react";
import {
  FaTrash, FaSearch, FaEdit, FaPlusCircle, FaVideo,
  FaCog, FaLink, FaInfoCircle, FaSort, FaSortUp,
  FaSortDown, FaFilePdf, FaFileExcel, FaTimes,
  FaNetworkWired, FaLock, FaListOl, FaWifi, FaEye,
  FaExclamationTriangle, FaCheckCircle, FaClock,
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { io } from "socket.io-client";
import "./GestionCamera.css";

const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };

const GestionCameras = () => {
  const [cameras, setCameras] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterEtat, setFilterEtat] = useState("all");
  const [formData, setFormData] = useState({
    nom: "",
    type: "",
    urlStream: "",
    description: "",
    nvrIp: "",
    nvrPass: "",
    nvrChannel: "1",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [currentCamId, setCurrentCamId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [selectedCam, setSelectedCam] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);

  const token = localStorage.getItem("token");

  // ✅ Fetch caméras
  const fetchCameras = useCallback(async () => {
    setTableLoading(true);
    try {
      const institutId = localStorage.getItem("institutId");
      const res = await fetch(
        `http://localhost:3000/cameras/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 401) {
        Swal.fire({
          ...SWAL_DARK,
          icon: "error",
          title: "Session expirée",
          text: "Veuillez vous reconnecter.",
          confirmButtonColor: "#6366f1",
        }).then(() => {
          localStorage.removeItem("token");
          window.location.href = "/login";
        });
        return;
      }

      const data = await res.json();
      setCameras(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement:", err);
      Swal.fire({
        ...SWAL_DARK,
        icon: "error",
        title: "Erreur de connexion",
        text: "Impossible de charger la liste des caméras.",
        confirmButtonColor: "#6366f1",
      });
    } finally {
      setTableLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchCameras();
  }, [fetchCameras]);

  // ✅ Socket.io - panne / rétablissement
  useEffect(() => {
    const socket = io("http://localhost:3000");

    socket.on("camera-panne", (data) => {
      setCameras((prev) =>
        prev.map((cam) =>
          cam.id === data.id ? { ...cam, etat: "panne" } : cam
        )
      );

      Swal.fire({
        icon: "error",
        title: "🚨 Panne détectée !",
        html: `<b>${data.nom}</b>${data.salle ? `<br/>Salle : ${data.salle}` : ""}`,
        ...SWAL_DARK,
        confirmButtonColor: "#ef4444",
        toast: true,
        position: "top-end",
        timer: 8000,
        showConfirmButton: true,
      });
    });

    socket.on("camera-retablie", (data) => {
      setCameras((prev) =>
        prev.map((cam) =>
          cam.id === data.id ? { ...cam, etat: data.etat } : cam
        )
      );

      Swal.fire({
        icon: "success",
        title: "✅ Caméra rétablie",
        text: data.message,
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
        toast: true,
        position: "top-end",
        timer: 4000,
        showConfirmButton: false,
      });
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // ✅ Validation
  const validateForm = () => {
    if (!formData.nom.trim()) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Nom requis", text: "Veuillez entrer un nom.", confirmButtonColor: "#6366f1" });
      return false;
    }
    if (!formData.type) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Type requis", text: "Veuillez choisir un type.", confirmButtonColor: "#6366f1" });
      return false;
    }
    if (formData.type === "NVR") {
      if (!formData.nvrIp.trim()) {
        Swal.fire({ ...SWAL_DARK, icon: "warning", title: "IP du NVR requise", confirmButtonColor: "#6366f1" });
        return false;
      }
      if (!formData.nvrPass.trim()) {
        Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Mot de passe NVR requis", confirmButtonColor: "#6366f1" });
        return false;
      }
    }
    if ((formData.type === "IP" || formData.type === "RTSP") && !formData.urlStream.trim()) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "URL requise", confirmButtonColor: "#6366f1" });
      return false;
    }
    return true;
  };

  const buildNvrUrl = () => {
    const ch = parseInt(formData.nvrChannel) * 100 + 1;
    return `rtsp://admin:${formData.nvrPass}@${formData.nvrIp}:554/Streaming/Channels/${ch}`;
  };

  const getNvrPreview = () => {
    const ip = formData.nvrIp || "192.168.1.10";
    const ch = parseInt(formData.nvrChannel || 1) * 100 + 1;
    return `rtsp://admin:••••@${ip}:554/Streaming/Channels/${ch}`;
  };

  // ✅ Sauvegarde
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    const institutId = localStorage.getItem("institutId");
    const url = isEditing
      ? `http://localhost:3000/cameras/${currentCamId}`
      : `http://localhost:3000/cameras`;
    const method = isEditing ? "PATCH" : "POST";
    const urlStream =
      formData.type === "NVR" ? buildNvrUrl() :
        formData.type === "USB" ? "" :
          formData.urlStream;

    const payload = {
      ...formData,
      urlStream,
      ...(!isEditing && { institutId }),
    };

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        Swal.fire({
          ...SWAL_DARK,
          icon: "success",
          title: isEditing ? "Caméra mise à jour !" : "Caméra ajoutée !",
          confirmButtonColor: "#6366f1",
          timer: 2000,
          showConfirmButton: false,
        });
        resetForm();
        fetchCameras();
      } else {
        const errorData = await response.json();
        let msg = errorData.message || "Une erreur est survenue.";
        if (response.status === 409) msg = "Une caméra avec ce nom existe déjà.";
        Swal.fire({ ...SWAL_DARK, icon: "error", title: "Erreur", text: msg, confirmButtonColor: "#6366f1" });
      }
    } catch {
      Swal.fire({ ...SWAL_DARK, icon: "error", title: "Serveur injoignable", confirmButtonColor: "#6366f1" });
    } finally {
      setLoading(false);
    }
  };

  // ✅ Suppression
  const handleDelete = async (id) => {
    const cam = cameras.find((c) => c.id === id);
    if (cam?.salle) {
      Swal.fire({
        ...SWAL_DARK,
        icon: "error",
        title: "Action impossible",
        text: `Cette caméra est utilisée par la salle ${cam.salle.nom}.`,
        confirmButtonColor: "#6366f1",
      });
      return;
    }

    const result = await Swal.fire({
      ...SWAL_DARK,
      title: "Supprimer cette caméra ?",
      text: "Cette action est irréversible.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, supprimer",
      cancelButtonText: "Annuler",
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`http://localhost:3000/cameras/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          setCameras((prev) => prev.filter((c) => c.id !== id));
          Swal.fire({
            ...SWAL_DARK,
            title: "Supprimée !",
            icon: "success",
            confirmButtonColor: "#6366f1",
            timer: 1500,
            showConfirmButton: false,
          });
        }
      } catch {
        Swal.fire({ ...SWAL_DARK, title: "Erreur", icon: "error", confirmButtonColor: "#6366f1" });
      }
    }
  };

  // ✅ Tester connexion
  const handleTestConnection = async (cam) => {
    Swal.fire({
      title: "Test en cours...",
      text: `Connexion à ${cam.nom}`,
      ...SWAL_DARK,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      const res = await fetch(`http://localhost:3000/cameras/${cam.id}/test`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      Swal.fire({
        icon: data.success ? "success" : "error",
        title: data.success ? "Connexion réussie !" : "Connexion échouée",
        text: data.message,
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    } catch {
      Swal.fire({
        icon: "error",
        title: "Serveur injoignable",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    }
  };

  // ✅ Édition
  const handleEditClick = (cam) => {
    setIsEditing(true);
    setCurrentCamId(cam.id);
    setFormData({
      nom: cam.nom || "",
      type: cam.type || "",
      urlStream: cam.urlStream || "",
      description: cam.description || "",
      nvrIp: cam.nvrIp || "",
      nvrPass: cam.nvrPass || "",
      nvrChannel: cam.nvrChannel || "1",
    });
    setIsModalOpen(true);
  };

  const viewDetails = (cam) => {
    setSelectedCam(cam);
    setShowDetailsModal(true);
  };

  // ✅ Reset
  const resetForm = () => {
    setFormData({
      nom: "", type: "", urlStream: "",
      description: "", nvrIp: "", nvrPass: "", nvrChannel: "1",
    });
    setIsEditing(false);
    setCurrentCamId(null);
    setIsModalOpen(false);
  };

  // ✅ Tri
  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc")
      direction = "desc";
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <FaSort className="sort-icon" />;
    return sortConfig.direction === "asc"
      ? <FaSortUp className="sort-icon active" />
      : <FaSortDown className="sort-icon active" />;
  };

  // ✅ Filtrage
  const filteredCameras = cameras.filter((cam) => {
    const matchSearch = `${cam.nom} ${cam.type} ${cam.urlStream}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchType = filterType === "all" || cam.type === filterType;
    const matchEtat =
      filterEtat === "all" ||
      (filterEtat === "panne" && cam.etat === "panne") ||
      (filterEtat === "service" && cam.etat !== "panne" && cam.salle) ||
      (filterEtat === "disponible" && cam.etat !== "panne" && !cam.salle);
    return matchSearch && matchType && matchEtat;
  });

  const sortedCameras = [...filteredCameras].sort((a, b) => {
    const valA = a[sortConfig.key] ?? "";
    const valB = b[sortConfig.key] ?? "";
    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const totalPages = Math.ceil(sortedCameras.length / itemsPerPage);
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentCameras = sortedCameras.slice(indexOfFirstItem, indexOfLastItem);

  // ✅ Stats
  const stats = {
    total: cameras.length,
    enService: cameras.filter((c) => c.etat !== "panne" && c.salle).length,
    disponible: cameras.filter((c) => c.etat !== "panne" && !c.salle).length,
    enPanne: cameras.filter((c) => c.etat === "panne").length,
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("SmartClass - Liste des Caméras", 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Exporté le ${new Date().toLocaleDateString("fr-FR")}`, 14, 28);
    autoTable(doc, {
      head: [["Nom", "Type", "État", "Salle"]],
      body: sortedCameras.map((cam) => [
        cam.nom, cam.type,
        cam.etat === "panne" ? "En Panne" : cam.salle ? "En Service" : "Disponible",
        cam.salle?.nom || "-",
      ]),
      startY: 35,
      headStyles: { fillColor: [99, 102, 241], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    doc.save(`Cameras_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const exportExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(
      sortedCameras.map((cam) => ({
        Nom: cam.nom,
        Type: cam.type,
        État: cam.etat === "panne" ? "En Panne" : cam.salle ? "En Service" : "Disponible",
        Salle: cam.salle?.nom || "-",
      }))
    );
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Caméras");
    XLSX.writeFile(workbook, `Cameras_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  return (
    <div className="gestion-page gestion-cameras-page">

      {/* ── STATISTIQUES RAPIDES ── */}
      <div className="stats-bar">
        <div className="stat-chip">
          <FaVideo className="stat-chip-icon" />
          <div>
            <span className="stat-chip-value">{stats.total}</span>
            <span className="stat-chip-label">Total caméras</span>
          </div>
        </div>
        <div className="stat-chip">
          <FaCheckCircle className="stat-chip-icon success" />
          <div>
            <span className="stat-chip-value">{stats.enService}</span>
            <span className="stat-chip-label">En service</span>
          </div>
        </div>
        <div className="stat-chip">
          <FaClock className="stat-chip-icon warning" />
          <div>
            <span className="stat-chip-value">{stats.disponible}</span>
            <span className="stat-chip-label">Disponibles</span>
          </div>
        </div>
        <div className="stat-chip">
          <FaExclamationTriangle className="stat-chip-icon danger" />
          <div>
            <span className="stat-chip-value">{stats.enPanne}</span>
            <span className="stat-chip-label">En panne</span>
          </div>
        </div>
      </div>

      {/* ── BANDEAU ALERTE PANNE ── */}
      {stats.enPanne > 0 && (
        <div className="alert-banner">
          <FaExclamationTriangle className="alert-icon" />
          <span>
            <strong>{stats.enPanne} caméra(s) en panne :</strong>{" "}
            {cameras.filter((c) => c.etat === "panne").map((c) => c.nom).join(", ")}
          </span>
        </div>
      )}

      {/* ── CONTRÔLES SUPÉRIEURS ── */}
      <div className="table-controls">
        <div className="search-wrapper">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher par nom, type, URL..."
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

        <div className="filters-group">
          <select
            className="filter-select"
            value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setCurrentPage(1); }}
          >
            <option value="all">Tous les types</option>
            <option value="NVR">NVR</option>
            <option value="IP">IP Camera</option>
            <option value="RTSP">Flux RTSP</option>
            <option value="USB">USB</option>
          </select>

          <select
            className="filter-select"
            value={filterEtat}
            onChange={(e) => { setFilterEtat(e.target.value); setCurrentPage(1); }}
          >
            <option value="all">Tous les états</option>
            <option value="service">En Service</option>
            <option value="disponible">Disponible</option>
            <option value="panne">En Panne</option>
          </select>
        </div>

        <div className="action-buttons-group">
          <button className="add-primary-btn" onClick={() => { resetForm(); setIsModalOpen(true); }}>
            <FaPlusCircle /> <span>Ajouter une caméra</span>
          </button>
          <button
            className="export-btn pdf"
            onClick={exportPDF}
            disabled={filteredCameras.length === 0}
            title="Exporter en PDF"
          >
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button
            className="export-btn excel"
            onClick={exportExcel}
            disabled={filteredCameras.length === 0}
            title="Exporter en Excel"
          >
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {searchTerm && (
        <div className="results-counter">
          {filteredCameras.length > 0
            ? <>
              <strong className="counter-accent">{filteredCameras.length}</strong>
              {" "}résultat{filteredCameras.length > 1 ? "s" : ""} pour{" "}
              "<em>{searchTerm}</em>"
            </>
            : <span className="counter-empty">Aucun résultat pour "<em>{searchTerm}</em>"</span>
          }
        </div>
      )}

      {/* ── TABLEAU ── */}
      <div className="table-container-card">
        <table className="gestion-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("nom")} className="sortable-header">
                Nom {getSortIcon("nom")}
              </th>
              <th onClick={() => requestSort("type")} className="sortable-header">
                Type {getSortIcon("type")}
              </th>
              <th>Affectation</th>
              <th>État</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {tableLoading ? (
              [...Array(3)].map((_, i) => (
                <tr key={i} className="skeleton-row">
                  <td><div className="skeleton-cell user-skeleton" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell" /></td>
                  <td><div className="skeleton-cell short" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : currentCameras.length === 0 ? (
              <tr>
                <td colSpan="5" className="empty-state">
                  <div className="empty-state-inner">
                    <FaVideo className="empty-icon" />
                    <p>
                      {searchTerm || filterType !== "all" || filterEtat !== "all"
                        ? "Aucune caméra ne correspond aux filtres"
                        : "Aucune caméra enregistrée"}
                    </p>
                    {!searchTerm && filterType === "all" && filterEtat === "all" && (
                      <button
                        className="add-primary-btn"
                        onClick={() => { resetForm(); setIsModalOpen(true); }}
                      >
                        <FaPlusCircle /> Ajouter la première caméra
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentCameras.map((cam) => (
                <tr key={cam.id}>
                  <td>
                    <div className="user-cell">
                      <div className="user-avatar cam">
                        <FaVideo />
                      </div>
                      <div className="user-info">
                        <span className="user-full-name">{cam.nom}</span>
                        <span className="user-username">ID: #{cam.id}</span>
                      </div>
                    </div>
                  </td>
                  <td><span className="badge-type">{cam.type}</span></td>
                  <td className="email-td">
                    {cam.salle
                      ? <span className="responsable-tag">Salle : {cam.salle.nom}</span>
                      : <span className="no-responsable-tag">Non assignée</span>}
                  </td>
                  <td>
                    {cam.etat === "panne" ? (
                      <span className="status-badge panne">
                        <FaExclamationTriangle /> En Panne
                      </span>
                    ) : cam.salle ? (
                      <span className="status-badge active">En Service</span>
                    ) : (
                      <span className="status-badge idle">Disponible</span>
                    )}
                  </td>
                  <td className="td-actions">
                    <div className="actions-wrapper">
                      <button
                        onClick={() => viewDetails(cam)}
                        className="action-icon-btn view"
                        title="Voir détails"
                      >
                        <FaEye />
                      </button>
                      <button
                        onClick={() => handleTestConnection(cam)}
                        className="action-icon-btn test"
                        title="Tester la connexion"
                      >
                        <FaWifi />
                      </button>
                      <button
                        onClick={() => handleEditClick(cam)}
                        className="action-icon-btn edit"
                        title="Modifier"
                      >
                        <FaEdit />
                      </button>
                      <button
                        onClick={() => handleDelete(cam.id)}
                        className="action-icon-btn delete"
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
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedCameras.length)}
            {" "}sur {sortedCameras.length}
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

      {/* ── MODAL 1 : FORMULAIRE AJOUT / ÉDITION ── */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={resetForm}>
          <div
            className="modal-content glass-effect modal-large"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                {isEditing ? <FaEdit className="modal-title-icon" /> : <FaPlusCircle className="modal-title-icon" />}
                <h3>{isEditing ? "Modifier la caméra" : "Nouvelle Caméra"}</h3>
              </div>
              <button className="modal-close-btn" onClick={resetForm}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group-row">
                <div className="input-field-container">
                  <label>Nom caméra *</label>
                  <div className="input-icon-box">
                    <FaVideo className="inner-icon" />
                    <input
                      type="text"
                      placeholder="ex: Logitech C920"
                      value={formData.nom}
                      onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                      required
                      autoComplete="off"
                    />
                  </div>
                </div>
                <div className="input-field-container">
                  <label>Type d'accès *</label>
                  <div className="input-icon-box">
                    <FaCog className="inner-icon" />
                    <select
                      value={formData.type}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          type: e.target.value,
                          urlStream: "",
                          nvrIp: "",
                          nvrPass: "",
                          nvrChannel: "1",
                        })
                      }
                      required
                    >
                      <option value="" disabled hidden>-- Choisir --</option>
                      <option value="NVR">NVR</option>
                      <option value="IP">IP Camera</option>
                      <option value="RTSP">Flux RTSP</option>
                      <option value="USB">USB / WebCam</option>
                    </select>
                  </div>
                </div>
              </div>

              {formData.type === "NVR" && (
                <>
                  <div className="form-info-msg">
                    ⚡ Remplissez les champs — l'URL RTSP sera générée automatiquement.
                  </div>
                  <div className="form-group-row triple">
                    <div className="input-field-container">
                      <label>IP du NVR *</label>
                      <div className="input-icon-box">
                        <FaNetworkWired className="inner-icon" />
                        <input
                          type="text"
                          placeholder="192.168.1.10"
                          value={formData.nvrIp}
                          onChange={(e) => setFormData({ ...formData, nvrIp: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="input-field-container">
                      <label>Mot de passe *</label>
                      <div className="input-icon-box">
                        <FaLock className="inner-icon" />
                        <input
                          type="password"
                          placeholder="admin123"
                          value={formData.nvrPass}
                          onChange={(e) => setFormData({ ...formData, nvrPass: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="input-field-container">
                      <label>Canal (CH) *</label>
                      <div className="input-icon-box">
                        <FaListOl className="inner-icon" />
                        <input
                          type="number"
                          placeholder="1"
                          min="1"
                          max="64"
                          value={formData.nvrChannel}
                          onChange={(e) => setFormData({ ...formData, nvrChannel: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="input-field-container">
                    <label>URL générée <span className="badge-auto">✓ Auto</span></label>
                    <div className="url-preview-box">{getNvrPreview()}</div>
                  </div>
                </>
              )}

              {(formData.type === "IP" || formData.type === "RTSP") && (
                <div className="input-field-container">
                  <label>URL du Flux / Adresse IP *</label>
                  <div className="input-icon-box">
                    <FaLink className="inner-icon" />
                    <input
                      type="text"
                      placeholder={
                        formData.type === "IP"
                          ? "http://192.168.1.10/video"
                          : "rtsp://admin:password@192.168.1.10:554/stream"
                      }
                      value={formData.urlStream}
                      onChange={(e) => setFormData({ ...formData, urlStream: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {formData.type === "USB" && (
                <div className="usb-info-box">
                  🔌 Accès direct via le navigateur — aucune URL nécessaire.
                </div>
              )}

              <div className="input-field-container">
                <label>Description / Localisation</label>
                <div className="input-icon-box">
                  <FaInfoCircle className="inner-icon" />
                  <input
                    type="text"
                    placeholder="Description..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading
                    ? <><span className="btn-spinner" /> Traitement...</>
                    : isEditing ? "Sauvegarder" : "Créer l'accès système"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2 : DÉTAILS CAMÉRA ── */}
      {showDetailsModal && selectedCam && (
        <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaVideo className="modal-title-icon" />
                <h3>Détails de la Caméra</h3>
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
                  <FaVideo />
                </div>
                <h4>{selectedCam.nom}</h4>
                <span className="details-username-tag">
                  ID #{selectedCam.id}
                </span>
              </div>

              <div className="details-info-grid">
                <div className="details-card">
                  <span className="details-label"><FaCog /> Type</span>
                  <span className="details-value">{selectedCam.type}</span>
                </div>
                <div className="details-card">
                  <span className="details-label">📡 État</span>
                  <span className="details-value">
                    {selectedCam.etat === "panne" ? "En Panne" : selectedCam.salle ? "En Service" : "Disponible"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">🏫 Salle</span>
                  <span className="details-value">
                    {selectedCam.salle?.nom || "Non assignée"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">📝 Description</span>
                  <span className="details-value">
                    {selectedCam.description || "Aucune description"}
                  </span>
                </div>
                <div className="details-card full-width">
                  <span className="details-label"><FaLink /> URL / Flux</span>
                  <span className="details-value" style={{ wordBreak: "break-all", fontFamily: "monospace", fontSize: "0.8rem" }}>
                    {selectedCam.urlStream
                      ? selectedCam.urlStream.replace(/:([^:@]+)@/, ":••••@")
                      : "N/A (accès direct USB)"}
                  </span>
                </div>
              </div>

              <div className="details-quick-actions">
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleEditClick(selectedCam);
                  }}
                >
                  <FaEdit /> Modifier
                </button>
                <button
                  className="btn-danger-outline"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleDelete(selectedCam.id);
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
};

export default GestionCameras;