import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  FaSchool, FaUsers, FaLayerGroup, FaVideo,
  FaSearch, FaEdit, FaTrash, FaSort, FaSortUp, FaSortDown,
  FaFilePdf, FaFileExcel, FaTimes, FaPlusCircle, FaEye,
  FaDoorOpen, FaCheckCircle, FaExclamationTriangle, FaWifi,
} from "react-icons/fa";
import { useCapteursSocket } from "../../utils/useCapteursSocket";
import { associerDevice, dissocierDevice, sendDeviceCommand, getUnassignedDevices } from "../../utils/capteursApi";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import VideoPlayer from "./VideoPlayer";
import "./GestionSalles.css";
import { useNavigate } from "react-router-dom";

const SWAL_DARK = { background: "#161921", color: "#f1f5f9" };
const PRIMARY = "#0d9488";

const typeLabels = {
  cours: "Salle de cours",
  labo: "Laboratoire TP",
  amphi: "Amphithéâtre",
};

function GestionSalles() {
  const [salles, setSalles] = useState([]);
  const [camerasDisponibles, setCamerasDisponibles] = useState([]);
  const [nom, setNom] = useState("");
  const [capacite, setCapacite] = useState("");
  const [type, setType] = useState("");
  const [selectedCameraId, setSelectedCameraId] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const { connected: socketConnected, lastUpdate, lastStatus } = useCapteursSocket()
  const [unassignedDevices, setUnassignedDevices] = useState([]);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [editId, setEditId] = useState(null);
  const [selectedCamForLive, setSelectedCamForLive] = useState(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);

  const [selectedSalle, setSelectedSalle] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });

  const token = localStorage.getItem("token");
  const videoRef = useRef(null);
  const navigate = useNavigate();
  const fetchSalles = useCallback(async () => {
    setTableLoading(true);
    try {
      const institutId = localStorage.getItem("institutId");
      const res = await fetch(
        `http://localhost:3000/salles/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.status === 401) {
        Swal.fire({
          ...SWAL_DARK,
          icon: "error", title: "Session expirée",
          text: "Veuillez vous reconnecter.",
          confirmButtonColor: PRIMARY,
        }).then(() => {
          localStorage.removeItem("token");
          window.location.href = "/login";
        });
        return;
      }

      const data = await res.json();
      setSalles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement salles");
      Swal.fire({
        ...SWAL_DARK,
        icon: "error",
        title: "Erreur de connexion",
        text: "Impossible de charger la liste des salles.",
        confirmButtonColor: PRIMARY,
      });
    } finally {
      setTableLoading(false);
    }
  }, [token]);

  const fetchCameras = useCallback(async () => {
    try {
      const institutId = localStorage.getItem("institutId");
      const res = await fetch(
        `http://localhost:3000/cameras/institut/${institutId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      const dispos = data.filter((cam) => !cam.salle || cam.salle === null);
      setCamerasDisponibles(dispos);
    } catch (err) {
      console.error("Erreur chargement caméras");
    }
  }, [token]);

  const fetchUnassignedDevices = useCallback(async () => {
    try {
      const data = await getUnassignedDevices();
      setUnassignedDevices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Erreur chargement devices non associés");
    }
  }, []);
  // Mise à jour temps réel via WebSocket : nouvelle lecture capteur
  useEffect(() => {
    if (!lastUpdate) return;

    setSalles((prev) =>
      prev.map((s) => {
        if (s.deviceId !== lastUpdate.deviceId) return s;

        const mappedKey = lastUpdate.capteur
          .replace("audio/raw", "audio_raw")
          .replace("audio/voltage", "audio_voltage")
          .replace("audio/peak_to_peak", "audio_peak_to_peak");

        return {
          ...s,
          deviceStatus: "online",
          deviceLastSeen: lastUpdate.timestamp,
          lastReadings: {
            ...(s.lastReadings || {}),
            [mappedKey]: lastUpdate.valeur,
          },
        };
      })
    );
  }, [lastUpdate]);

  // Mise à jour temps réel via WebSocket : changement de statut online/offline
  useEffect(() => {
    if (!lastStatus) return;

    setSalles((prev) =>
      prev.map((s) =>
        s.deviceId === lastStatus.deviceId
          ? { ...s, deviceStatus: lastStatus.status, deviceLastSeen: new Date().toISOString() }
          : s
      )
    );
  }, [lastStatus]);
  useEffect(() => {
    fetchSalles();
    fetchCameras();
  }, [fetchSalles, fetchCameras]);
  useEffect(() => {
    const interval = setInterval(() => {
      fetchSalles();
    }, 30000); // 30s au lieu de 5s, juste en backup
    return () => clearInterval(interval);
  }, [fetchSalles]);
  const resetForm = () => {
    setNom("");
    setCapacite("");
    setType("");
    setSelectedCameraId("");
    setDescription("");
    setDeviceId("");
    setEditId(null);
    setIsFormModalOpen(false);
    fetchCameras();
  };

  const validateForm = () => {
    if (!nom.trim()) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Nom requis", confirmButtonColor: PRIMARY });
      return false;
    }
    if (!capacite || parseInt(capacite) < 1) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Capacité invalide", text: "La capacité doit être supérieure à 0.", confirmButtonColor: PRIMARY });
      return false;
    }
    if (!type) {
      Swal.fire({ ...SWAL_DARK, icon: "warning", title: "Type requis", confirmButtonColor: PRIMARY });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    const institutId = localStorage.getItem("institutId");
    const method = editId ? "PUT" : "POST";
    const url = editId
      ? `http://localhost:3000/salles/${editId}`
      : `http://localhost:3000/salles`;

    const payload = {
      nom,
      capacite: parseInt(capacite),
      type,
      camera_id: selectedCameraId ? parseInt(selectedCameraId) : null,
      description,
      ...(!editId && { institutId: Number(institutId) }),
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
        const data = await res.json();
        const salleId = editId || data.salle?.id;

        // ★ Gestion de l'association / dissociation du device IoT
        try {
          const deviceIdTrimmed = deviceId.trim();
          const currentSalle = salles.find((s) => s.id === salleId);
          const oldDeviceId = currentSalle?.deviceId || "";

          if (deviceIdTrimmed && deviceIdTrimmed !== oldDeviceId) {
            await associerDevice(salleId, deviceIdTrimmed);
          } else if (!deviceIdTrimmed && oldDeviceId) {
            await dissocierDevice(salleId);
          }
        } catch (deviceErr) {
          Swal.fire({
            ...SWAL_DARK,
            icon: "warning",
            title: "Salle enregistrée, mais...",
            text: deviceErr.message,
            confirmButtonColor: PRIMARY,
          });
          resetForm();
          fetchSalles();
          setLoading(false);
          return;
        }

        Swal.fire({
          ...SWAL_DARK,
          icon: "success",
          title: editId ? "Salle mise à jour !" : "Salle créée !",
          confirmButtonColor: PRIMARY,
          timer: 2000,
          showConfirmButton: false,
        });
        resetForm();
        fetchSalles();
      } else {
        const errorData = await res.json();
        Swal.fire({
          ...SWAL_DARK,
          icon: "error",
          title: "Erreur",
          text: errorData.message || "Une erreur est survenue.",
          confirmButtonColor: PRIMARY,
        });
      }
    } catch (err) {
      Swal.fire({
        ...SWAL_DARK,
        icon: "error",
        title: "Erreur réseau",
        text: "Serveur injoignable.",
        confirmButtonColor: PRIMARY,
      });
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
    setDeviceId(salle.deviceId || "");

    if (salle.camera) {
      setCamerasDisponibles((prev) => {
        const exists = prev.find((c) => c.id === salle.camera.id);
        return exists ? prev : [...prev, salle.camera];
      });
      setSelectedCameraId(salle.camera.id.toString());
    } else {
      setSelectedCameraId("");
    }

    fetchUnassignedDevices();
    setIsFormModalOpen(true);
  };
  const viewDetails = (salle) => {
    setSelectedSalle(salle);
    setShowDetailsModal(true);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      ...SWAL_DARK,
      title: "Supprimer cette salle ?",
      text: "Cette action est irréversible.",
      icon: "warning", showCancelButton: true,
      confirmButtonColor: "#dc2626", cancelButtonColor: "#1c1f28",
      confirmButtonText: "Oui, supprimer", cancelButtonText: "Annuler",
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`http://localhost:3000/salles/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          Swal.fire({
            ...SWAL_DARK,
            title: "Supprimée !", icon: "success",
            confirmButtonColor: PRIMARY,
            timer: 1500, showConfirmButton: false,
          });
          fetchSalles();
          fetchCameras();
        } else if (res.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/login";
        }
      } catch {
        Swal.fire({
          ...SWAL_DARK,
          title: "Erreur", text: "Échec de suppression", icon: "error",
          confirmButtonColor: PRIMARY,
        });
      }
    }
  };

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
    setCurrentPage(1);
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return <FaSort className="sort-icon" />;
    return sortConfig.direction === "asc"
      ? <FaSortUp className="sort-icon active" />
      : <FaSortDown className="sort-icon active" />;
  };

  const sallesFiltrees = salles.filter((s) => {
    const matchSearch = `${s.nom} ${s.type} ${s.capacite}`
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchType = filterType === "all" || s.type === filterType;
    return matchSearch && matchType;
  });

  const sortedSalles = [...sallesFiltrees].sort((a, b) => {
    const valA = a[sortConfig.key] ?? "";
    const valB = b[sortConfig.key] ?? "";
    if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
    if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Erreur d'accès à la webcam: ", err);
    }
  };

  const openLiveModal = (camera) => {
    setSelectedCamForLive(camera);
    setIsLiveModalOpen(true);
    if (camera.type === "USB") {
      setTimeout(startWebcam, 100);
    }
  };

  const closeLiveModal = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsLiveModalOpen(false);
    setSelectedCamForLive(null);
  };

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedSalles.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(sortedSalles.length / itemsPerPage);

  const stats = {
    total: salles.length,
    avecCamera: salles.filter((s) => s.camera).length,
    sansCamera: salles.filter((s) => !s.camera).length,
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("SmartClass - Liste des Salles", 14, 20);
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text(`Exporté le ${new Date().toLocaleDateString("fr-FR")}`, 14, 28);
    autoTable(doc, {
      head: [["Nom", "Capacité", "Type", "Caméra"]],
      body: sortedSalles.map((s) => [
        s.nom, s.capacite + " places",
        typeLabels[s.type] || s.type,
        s.camera?.nom || "Aucune",
      ]),
      startY: 35,
      headStyles: { fillColor: [13, 148, 136], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    doc.save(`Salles_${new Date().toISOString().split("T")[0]}.pdf`);
  };

  const exportExcel = () => {
    const dataToExport = sortedSalles.map((s) => ({
      Nom: s.nom,
      Capacité: s.capacite,
      Type: typeLabels[s.type] || s.type,
      Caméra: s.camera?.nom || "Aucune",
    }));
    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Salles");
    XLSX.writeFile(workbook, `Salles_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  return (
    <div className="gestion-page">

      {/* ── STATISTIQUES RAPIDES ── */}
      <div className="stats-bar">
        <div className="stat-chip">
          <div className="stat-chip-top-line" />
          <FaDoorOpen className="stat-chip-icon" />
          <div>
            <span className="stat-chip-value">{stats.total}</span>
            <span className="stat-chip-label">Total Salles</span>
          </div>
        </div>
        <div className="stat-chip">
          <div className="stat-chip-top-line success" />
          <FaCheckCircle className="stat-chip-icon success" />
          <div>
            <span className="stat-chip-value">{stats.avecCamera}</span>
            <span className="stat-chip-label">Avec Caméra</span>
          </div>
        </div>
        <div className="stat-chip">
          <div className="stat-chip-top-line warning" />
          <FaExclamationTriangle className="stat-chip-icon warning" />
          <div>
            <span className="stat-chip-value">{stats.sansCamera}</span>
            <span className="stat-chip-label">Sans Caméra</span>
          </div>
        </div>
      </div>

      {/* ── CONTRÔLES SUPÉRIEURS ── */}
      <div className="table-controls">
        <div className="search-wrapper">
          <FaSearch className="search-icon" />
          <input
            type="text"
            placeholder="Rechercher une salle..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="search-input"
          />
          {search && (
            <button className="search-clear-btn" onClick={() => setSearch("")}>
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
            <option value="cours">Salle de cours</option>
            <option value="labo">Laboratoire TP</option>
            <option value="amphi">Amphithéâtre</option>
          </select>
        </div>

        <div className="action-buttons-group">
          <span style={{
            fontSize: '12px',
            color: socketConnected ? '#22c55e' : '#f87171',
            display: 'flex', alignItems: 'center', gap: '4px', marginRight: '8px'
          }}>
            <span className={`health-dot ${socketConnected ? 'ok' : 'panne'}`} />
            {socketConnected ? 'Temps réel actif' : 'Temps réel déconnecté'}
          </span>

          <button className="add-primary-btn" onClick={() => { resetForm(); fetchUnassignedDevices(); setIsFormModalOpen(true); }}>
            <FaPlusCircle /> <span>Ajouter une salle</span>
          </button>
          <button
            className="export-btn pdf"
            onClick={exportPDF}
            disabled={sortedSalles.length === 0}
            title="Exporter en PDF"
          >
            <FaFilePdf /> <span>PDF</span>
          </button>
          <button
            className="export-btn excel"
            onClick={exportExcel}
            disabled={sortedSalles.length === 0}
            title="Exporter en Excel"
          >
            <FaFileExcel /> <span>Excel</span>
          </button>
        </div>
      </div>

      {search && (
        <div className="results-counter">
          {sallesFiltrees.length > 0
            ? <>
              <strong className="counter-accent">{sallesFiltrees.length}</strong>
              {" "}résultat{sallesFiltrees.length > 1 ? "s" : ""} pour{" "}
              "<em>{search}</em>"
            </>
            : <span className="counter-empty">Aucun résultat pour "<em>{search}</em>"</span>
          }
        </div>
      )}

      {/* ── TABLEAU ── */}
      <div className="table-container-card">
        <table className="gestion-table">
          <thead>
            <tr>
              <th onClick={() => requestSort("nom")} className="sortable-header">Salle {getSortIcon("nom")}</th>
              <th onClick={() => requestSort("capacite")} className="sortable-header">Capacité {getSortIcon("capacite")}</th>
              <th onClick={() => requestSort("type")} className="sortable-header">Type {getSortIcon("type")}</th>
              <th>Caméra</th>
              <th>Capteur IoT</th>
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
                  <td><div className="skeleton-cell" /></td>
                  <td><div className="skeleton-cell actions-skeleton" /></td>
                </tr>
              ))
            ) : currentItems.length === 0 ? (
              <tr>
                <td colSpan="6" className="empty-state">
                  <div className="empty-state-inner">
                    <FaDoorOpen className="empty-icon" />
                    <p>
                      {search || filterType !== "all"
                        ? "Aucune salle ne correspond à votre recherche"
                        : "Aucune salle enregistrée"}
                    </p>
                    {!search && filterType === "all" && (
                      <button
                        className="add-primary-btn"
                        onClick={() => { resetForm(); setIsFormModalOpen(true); }}
                      >
                        <FaPlusCircle /> Ajouter la première salle
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              currentItems.map((salle) => (
                <tr key={salle.id}>
                  <td>
                    <div className="user-cell">
                      <div className="room-avatar">{salle.nom.charAt(0).toUpperCase()}</div>
                      <div className="user-info">
                        <span className="user-full-name">{salle.nom}</span>
                        <span className="user-username">ID: #{salle.id}</span>
                      </div>
                    </div>
                  </td>
                  <td>{salle.capacite} places</td>
                  <td><span className={`badge-type ${salle.type}`}>{typeLabels[salle.type] || salle.type}</span></td>
                  <td className="email-td">
                    {salle.camera ? (
                      <span
                        onClick={() => openLiveModal(salle.camera)}
                        className="camera-link"
                        title="Voir le flux en direct"
                      >
                        <span className={`health-dot ${salle.camera.etat === "panne" ? "panne" : "ok"}`} />
                        <FaVideo size={12} />
                        {salle.camera.nom}
                        {salle.camera.etat === "panne" && <span className="mini-alert-text">En panne</span>}
                      </span>
                    ) : (
                      <span className="no-responsable-tag">Aucune</span>
                    )}
                  </td>
                  <td className="email-td">
                    {salle.deviceId ? (
                      <span
                        className="camera-link"
                        style={{ cursor: "pointer" }}
                        onClick={() => navigate(`/salles/${salle.id}/monitoring`)}
                        title={`Voir la surveillance en temps réel`}
                      >
                        <span className={`health-dot ${salle.deviceStatus === "online" ? "ok" : "panne"}`} />
                        <FaWifi size={12} />
                        {salle.deviceId}
                        {salle.lastReadings?.temperature !== undefined && (
                          <span className="mini-alert-text" style={{ color: "#38bdf8" }}>
                            {salle.lastReadings.temperature}°C
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="no-responsable-tag">Non lié</span>
                    )}
                  </td>
                  <td className="td-actions">
                    <div className="salles-actions-wrapper">
                      <button
                        onClick={() => viewDetails(salle)}
                        className="action-icon-btn view"
                        title="Voir détails"
                      >
                        <FaEye />
                      </button>
                      <button onClick={() => handleEdit(salle)} className="action-icon-btn edit" title="Modifier">
                        <FaEdit />
                      </button>
                      <button onClick={() => handleDelete(salle.id)} className="action-icon-btn delete" title="Supprimer">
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
            {indexOfFirstItem + 1}–{Math.min(indexOfLastItem, sortedSalles.length)}
            {" "}sur {sortedSalles.length}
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
      {isFormModalOpen && (
        <div className="modal-overlay" onClick={resetForm}>
          <div
            className="modal-content glass-effect modal-large"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                {editId ? <FaEdit className="modal-title-icon" /> : <FaPlusCircle className="modal-title-icon" />}
                <h3>{editId ? "Modifier la Salle" : "Nouvelle Salle"}</h3>
              </div>
              <button className="modal-close-btn" onClick={resetForm}>
                <FaTimes />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group-row triple">
                <div className="input-field-container">
                  <label>Nom Salle *</label>
                  <div className="input-icon-box">
                    <FaSchool className="inner-icon" />
                    <input
                      type="text"
                      placeholder="ex: C102"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="input-field-container">
                  <label>Capacité *</label>
                  <div className="input-icon-box">
                    <FaUsers className="inner-icon" />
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

                <div className="input-field-container">
                  <label>Type Salle *</label>
                  <div className="input-icon-box">
                    <FaLayerGroup className="inner-icon" />
                    <select value={type} onChange={(e) => setType(e.target.value)} required>
                      <option value="" disabled hidden>Choisir</option>
                      <option value="cours">Salle de cours</option>
                      <option value="labo">Laboratoire TP</option>
                      <option value="amphi">Amphithéâtre</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="input-field-container">
                <label>Liaison Caméra</label>
                <div className="input-icon-box">
                  <FaVideo className="inner-icon" />
                  <select value={selectedCameraId} onChange={(e) => setSelectedCameraId(e.target.value)}>
                    <option value="">-- Assigner une caméra disponible --</option>
                    {camerasDisponibles.map((cam) => (
                      <option key={cam.id} value={cam.id} disabled={cam.etat === "panne"}>
                        {cam.nom} ({cam.type}) {cam.etat === "panne" ? "⚠️ En panne" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="input-field-container">
                <label>Device ID (Capteur IoT)</label>
                <div className="input-icon-box">
                  <FaWifi className="inner-icon" />
                  <select
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                  >
                    <option value="">-- Aucun capteur --</option>
                    {editId && deviceId && !unassignedDevices.some((d) => d.deviceId === deviceId) && (
                      <option value={deviceId}>{deviceId} (actuellement lié)</option>
                    )}
                    {unassignedDevices.map((d) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.deviceId} — vu {new Date(d.lastSeen).toLocaleString("fr-FR")}
                      </option>
                    ))}
                  </select>
                </div>
                <small style={{ color: "#94a3b8", fontSize: "12px" }}>
                  Liste des capteurs détectés sur le réseau MQTT et non encore liés à une salle.
                </small>
              </div>

              <div className="input-field-container">
                <label>Description Complémentaire</label>
                <textarea
                  className="salle-textarea"
                  rows="2"
                  placeholder="Informations sur la localisation ou matériels..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm}>Annuler</button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading
                    ? <><span className="btn-spinner" /> Traitement...</>
                    : editId ? "Sauvegarder" : "Créer l'accès"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2 : DÉTAILS SALLE ── */}
      {showDetailsModal && selectedSalle && (
        <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div
            className="modal-content glass-effect"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaDoorOpen className="modal-title-icon" />
                <h3>Détails de la Salle</h3>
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
                  <FaDoorOpen />
                </div>
                <h4>{selectedSalle.nom}</h4>
                <span className="details-username-tag">
                  ID #{selectedSalle.id}
                </span>
              </div>

              <div className="details-info-grid">
                <div className="details-card">
                  <span className="details-label"><FaUsers /> Capacité</span>
                  <span className="details-value">{selectedSalle.capacite} places</span>
                </div>
                <div className="details-card">
                  <span className="details-label"><FaLayerGroup /> Type</span>
                  <span className="details-value">
                    {typeLabels[selectedSalle.type] || selectedSalle.type}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label"><FaVideo /> Caméra</span>
                  <span className="details-value">
                    {selectedSalle.camera?.nom || "Non assignée"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label">📡 État caméra</span>
                  <span className="details-value">
                    {selectedSalle.camera
                      ? selectedSalle.camera.etat === "panne" ? "En Panne" : "Fonctionnelle"
                      : "N/A"}
                  </span>
                </div>
                <div className="details-card">
                  <span className="details-label"><FaWifi /> Capteur IoT</span>
                  <span className="details-value">{selectedSalle.deviceId || "Non lié"}</span>
                </div>

                {selectedSalle.deviceId && (
                  <>
                    <div className="details-card">
                      <span className="details-label">📶 Statut</span>
                      <span
                        className="details-value"
                        style={{ color: selectedSalle.deviceStatus === "online" ? "#22c55e" : "#f87171" }}
                      >
                        {selectedSalle.deviceStatus === "online" ? "En ligne" : "Hors ligne"}
                      </span>
                    </div>

                    <div className="details-card">
                      <span className="details-label">🌡️ Température</span>
                      <span className="details-value">
                        {selectedSalle.lastReadings?.temperature !== undefined
                          ? `${selectedSalle.lastReadings.temperature} °C`
                          : "—"}
                      </span>
                    </div>

                    <div className="details-card">
                      <span className="details-label">💧 Humidité</span>
                      <span className="details-value">
                        {selectedSalle.lastReadings?.humidite !== undefined
                          ? `${selectedSalle.lastReadings.humidite} %`
                          : "—"}
                      </span>
                    </div>

                    <div className="details-card">
                      <span className="details-label">☀️ Luminosité</span>
                      <span className="details-value">
                        {selectedSalle.lastReadings?.luminosite !== undefined
                          ? `${selectedSalle.lastReadings.luminosite} lux`
                          : "—"}
                      </span>
                    </div>

                    <div className="details-card full-width">
                      <span className="details-label">🕒 Dernière activité</span>
                      <span className="details-value">
                        {selectedSalle.deviceLastSeen
                          ? new Date(selectedSalle.deviceLastSeen).toLocaleString("fr-FR")
                          : "Jamais"}
                      </span>
                    </div>
                  </>
                )}
                <div className="details-card full-width">
                  <span className="details-label">📝 Description</span>
                  <span className="details-value">
                    {selectedSalle.description || "Aucune description"}
                  </span>
                </div>
              </div>

              <div className="details-quick-actions">
                {selectedSalle.deviceId && (
                  <button
                    className="btn-secondary"
                    onClick={async () => {
                      try {
                        await sendDeviceCommand(selectedSalle.deviceId, "ping");
                        Swal.fire({
                          ...SWAL_DARK,
                          icon: "success",
                          title: "Ping envoyé",
                          timer: 1500,
                          showConfirmButton: false,
                        });
                      } catch (err) {
                        Swal.fire({ ...SWAL_DARK, icon: "error", title: "Erreur", text: err.message });
                      }
                    }}
                  >
                    <FaWifi /> Ping
                  </button>
                )}
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleEdit(selectedSalle);
                  }}
                >
                  <FaEdit /> Modifier
                </button>
                <button
                  className="btn-danger-outline"
                  onClick={() => {
                    setShowDetailsModal(false);
                    handleDelete(selectedSalle.id);
                  }}
                >
                  <FaTrash /> Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL LIVE VIDÉO ── */}
      {isLiveModalOpen && selectedCamForLive && (
        <div className="modal-overlay" onClick={closeLiveModal}>
          <div
            className="modal-content glass-effect modal-live"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaVideo className="modal-title-icon" />
                <h3>Live : {selectedCamForLive.nom}</h3>
              </div>
              <button className="modal-close-btn" onClick={closeLiveModal}>
                <FaTimes />
              </button>
            </div>

            <div className="modal-body">
              {selectedCamForLive.type === "USB" ? (
                <div className="video-placeholder">
                  <video ref={videoRef} autoPlay playsInline className="webcam-video" />
                </div>
              ) : (
                <VideoPlayer camera={selectedCamForLive} />
              )}
            </div>

            <div className="modal-form-actions">
              <button onClick={closeLiveModal} className="btn-danger-outline full-width">
                Arrêter le flux
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GestionSalles;