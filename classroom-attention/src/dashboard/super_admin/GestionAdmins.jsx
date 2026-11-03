import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
  Eye,
  Edit3,
  Key,
  Trash2,
  Download,
  ChevronDown,
  Plus,
  X,
  Check,
  ShieldCheck,
  Clock,
  ChevronLeft,
  UserCheck,
  UserX,
  ChevronRight,
  ListFilter,
  FileText,
  FileSpreadsheet,
} from "lucide-react";
import "./GestionAdmins.css";
import { exportAdminsPDF, exportAdminsExcel } from "../../utils/exportUtils";
import { useLocation, useNavigate } from "react-router-dom";

const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { headers: { Authorization: `Bearer ${token}` } };
};
const GestionAdmins = ({ searchTerm = "", setActivePage }) => {
  const [admins, setAdmins] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentAdminId, setCurrentAdminId] = useState(null);
  const [formData, setFormData] = useState({
    nom: "",
    telephone: "",
    email: "",
    institutId: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [availableInstituts, setAvailableInstituts] = useState([]);
  const [sortConfig, setSortConfig] = useState({
    key: "nom",
    direction: "asc",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [showExport, setShowExport] = useState(false);
  // Palette EXACTE issue de GestionAdmins.css — aucune couleur inventée
  const THEME = {
    bgCard: "#14161b",
    bgSurface: "#0d0e12",
    bgAbyss: "#0b0c0f",
    accentBronze: "#d99a5b",
    accentBronzeDeep: "#b5723c",
    accentDim: "rgba(181, 114, 60, 0.1)",
    textPrimary: "#eef0f3",
    textSecondary: "#868c96",
    textMuted: "#4d525c",
    borderSoft: "rgba(255, 255, 255, 0.06)",
    borderBronze: "rgba(181, 114, 60, 0.2)",
    danger: "#f43f5e",       // déjà utilisé pour .btn-action.delete / .row-blocked
    success: "#4ade80",      // déjà utilisé pour .export-item.excel:hover
  };
  // Configuration SweetAlert2 harmonisée sur le thème Obsidian & Gold
  const swalConfig = {
    background: THEME.bgCard,
    color: THEME.textPrimary,
    confirmButtonColor: THEME.accentBronze,
    cancelButtonColor: THEME.bgSurface,
    customClass: {
      popup: "swal-custom-popup",
      title: "swal-custom-title",
      confirmButton: "swal-custom-confirm",
      cancelButton: "swal-custom-cancel",
    },
  };

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await axios.get("http://localhost:3000/users/admins", getAuthHeader());
      setAdmins(res.data);
    } catch (err) {
      console.error("Erreur de chargement des administrateurs", err);
    } finally {
      setTimeout(() => setIsLoading(false), 400);
    }
  }, []);

  const fetchAvailableInstituts = useCallback(async () => {
    try {
      const response = await axios.get("http://localhost:3000/instituts/available", getAuthHeader());
      setAvailableInstituts(response.data);
    } catch (error) {
      console.error("Erreur lors de la récupération des instituts libres:", error);
    }
  }, []);

  const location = useLocation();
  const navigate = useNavigate();
  const returnTo = location.state?.returnTo;
  useEffect(() => {
    const editId = location.state?.editAdminId;
    if (editId && admins.length > 0) {
      const target = admins.find((a) => a.id === editId);
      if (target) openEditModal(target);
    }
  }, [admins, location.state]);


  useEffect(() => {
    fetchData();
    fetchAvailableInstituts();
  }, [fetchData, fetchAvailableInstituts]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const closeModal = () => {
    setShowModal(false);
    setIsEditing(false);
    setCurrentAdminId(null);
    setFormData({ nom: "", email: "", telephone: "", institutId: "" });
    if (returnTo) navigate(returnTo);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.telephone.length !== 8) {
      return Swal.fire({
        ...swalConfig,
        title: "Format invalide",
        text: "Le numéro de téléphone doit comporter exactement 8 chiffres.",
        icon: "warning",
      });
    }
    try {
      const payload = {
        nom: formData.nom,
        email: formData.email,
        telephone: formData.telephone,
        institutId: formData.institutId ? Number(formData.institutId) : null,
      };

      if (isEditing) {
        await axios.patch(`http://localhost:3000/users/${currentAdminId}`, payload, getAuthHeader());
        Swal.fire({
          ...swalConfig,
          title: "Mis à jour !",
          text: "Les informations ont été modifiées avec succès.",
          icon: "success",
        });
      } else {
        await axios.post("http://localhost:3000/users/register-admin", payload, getAuthHeader());
        Swal.fire({
          ...swalConfig,
          title: "Créé !",
          text: "Le compte admin a été créé et un e-mail d'activation a été envoyé.",
          icon: "success",
        });
      }

      closeModal();
      fetchData();
      fetchAvailableInstituts();
    } catch (err) {
      Swal.fire({
        ...swalConfig,
        title: "Opération échouée",
        text: err.response?.data?.message || "Une erreur est survenue.",
        icon: "error",
      });
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      ...swalConfig,
      title: "Êtes-vous sûr ?",
      text: "Cette action supprimera définitivement l'administrateur !",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Oui, supprimer !",
      cancelButtonText: "Annuler",
      confirmButtonColor: "#f43f5e",
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`http://localhost:3000/users/${id}`, getAuthHeader());
        Swal.fire({ ...swalConfig, title: "Supprimé !", text: "L'administrateur a été retiré.", icon: "success" });
        fetchData();
        fetchAvailableInstituts();
      } catch (err) {
        Swal.fire({ ...swalConfig, title: "Erreur", text: "Impossible de supprimer cet admin.", icon: "error" });
      }
    }
  };

  const handleResetPassword = async (admin) => {
    const result = await Swal.fire({
      ...swalConfig,
      title: "Réinitialiser ?",
      text: `Générer et envoyer un nouveau mot de passe à ${admin.email} ?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Oui, envoyer",
    });

    if (result.isConfirmed) {
      try {
        await axios.post(`http://localhost:3000/users/${admin.id}/reset-password`, { id: admin.id }, getAuthHeader());
        Swal.fire({ ...swalConfig, title: "Envoyé !", text: "Le nouveau mot de passe a été envoyé par mail.", icon: "success" });
      } catch (err) {
        Swal.fire({ ...swalConfig, title: "Erreur", text: "Échec de la réinitialisation.", icon: "error" });
      }
    }
  };



  const toggleAdminStatus = async (admin) => {
    const newStatus = !admin.isBlocked;

    const result = await Swal.fire({
      ...swalConfig,
      title: newStatus ? "Bloquer ce compte ?" : "Débloquer ce compte ?",
      text: newStatus
        ? "Cet administrateur ne pourra plus accéder à son compte."
        : "Cet administrateur pourra de nouveau accéder à son compte.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: newStatus ? "Bloquer" : "Débloquer",
      cancelButtonText: "Annuler",
    });

    if (!result.isConfirmed) return;

    try {
      // Modifier le statut dans le backend
      const response = await axios.patch(
        `http://localhost:3000/users/${admin.id}/block`,
        {},
        getAuthHeader()
      );

      // Récupérer le statut réellement enregistré
      const savedStatus = response.data.isBlocked;

      if (typeof savedStatus !== "boolean") {
        throw new Error("Le backend n'a pas renvoyé un statut valide.");
      }

      // Recharger les administrateurs depuis la base de données
      const refresh = await axios.get(
        "http://localhost:3000/users/admins",
        getAuthHeader()
      );

      const updatedAdmin = refresh.data.find(
        (item) => String(item.id) === String(admin.id)
      );

      // Vérifier la cohérence avec PostgreSQL
      if (!updatedAdmin || updatedAdmin.isBlocked !== savedStatus) {
        throw new Error(
          "Le statut du compte n'a pas été correctement enregistré."
        );
      }

      setAdmins(refresh.data);

      await Swal.fire({
        ...swalConfig,
        title: savedStatus
          ? "Compte bloqué"
          : "Compte débloqué",
        text: response.data.message,
        icon: "success",
        timer: 1800,
        showConfirmButton: false,
      });

    } catch (error) {
      console.error(
        "Erreur de blocage :",
        error.response?.data || error
      );

      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text:
          error.response?.data?.message ||
          error.message ||
          "Impossible de modifier le statut du compte.",
        icon: "error",
      });
    }
  };


  const showInfo = (admin) => {
    const lastLoginFormatted = admin.lastLogin
      ? new Date(admin.lastLogin).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
      : "Aucune connexion enregistrée";

    const statusLabel = admin.isBlocked
      ? " Compte Bloqué"
      : admin.isActive
        ? "Compte Actif"
        : "En attente d'activation";

    // Dans showInfo
    const statusColor = admin.isBlocked
      ? THEME.danger
      : admin.isActive
        ? THEME.accentBronze
        : THEME.accentBronzeDeep;

    Swal.fire({
      background: THEME.bgCard, // au lieu de #0d0d14
      showConfirmButton: true,
      confirmButtonText: "Fermer",
      confirmButtonColor: THEME.accentBronze,
      width: 460,
      html: `
      <div style="text-align:left; font-family: Inter, system-ui, sans-serif;">
        <div style="display:flex; align-items:center; gap:14px; margin-bottom:20px; padding-bottom:18px; border-bottom:1px solid ${THEME.borderSoft};">
          <div style="width:52px; height:52px; border-radius:50%; background:linear-gradient(135deg, ${THEME.accentBronzeDeep}, ${THEME.accentBronze}); display:flex; align-items:center; justify-content:center; font-size:1.3rem; font-weight:700; color:${THEME.bgAbyss}; flex-shrink:0;">
            ${admin.nom?.charAt(0).toUpperCase() || "?"}
          </div>
          <div>
            <h3 style="margin:0 0 6px; color:${THEME.textPrimary}; font-size:1.05rem; font-weight:700;">${admin.nom}</h3>
            <span style="display:inline-block; padding:3px 10px; border-radius:20px; font-size:0.72rem; font-weight:600; background:${statusColor}22; color:${statusColor};">
              ${statusLabel}
            </span>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Email</span>
            <strong style="color:${THEME.textPrimary}; font-size:0.85rem; word-break:break-all;">${admin.email}</strong>
          </div>
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Username</span>
            <strong style="color:${THEME.accentBronze}; font-size:0.85rem;">${admin.username || "Non défini"}</strong>
          </div>
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Téléphone</span>
            <strong style="color:${THEME.textPrimary}; font-size:0.85rem;">+216 ${admin.telephone || "—"}</strong>
          </div>
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Institut</span>
            <strong style="color:${THEME.textPrimary}; font-size:0.85rem;">${admin.institut?.nom || "Aucun"}</strong>
          </div>
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Inscrit le</span>
            <strong style="color:${THEME.textPrimary}; font-size:0.85rem;">${new Date(admin.createdAt).toLocaleDateString("fr-FR")}</strong>
          </div>
          <div style="background:rgba(255,255,255,0.02); border:1px solid ${THEME.borderSoft}; border-radius:10px; padding:10px 12px;">
            <span style="display:block; font-size:0.68rem; color:${THEME.textMuted}; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:3px;">Dernière connexion</span>
            <strong style="color:${admin.lastLogin ? THEME.accentBronze : THEME.textMuted}; font-size:0.8rem;">${lastLoginFormatted}</strong>
          </div>
        </div>
      </div>
    `,
      customClass: {
        popup: "swal-admin-details-popup",
        confirmButton: "swal-custom-confirm",
      },
    });
  };

  const openEditModal = (admin) => {
    setFormData({
      nom: admin.nom,
      email: admin.email,
      telephone: admin.telephone || "",
      institutId: admin.institut?.id || "",
    });
    setCurrentAdminId(admin.id);
    setIsEditing(true);
    setShowModal(true);
  };

  const requestSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  // --- LOGIQUE ENCHAÎNÉE ET CORRIGÉE (Filtrage -> Tri -> Pagination) ---
  const filteredAdmins = admins.filter((admin) => {
    const term = (searchTerm || "").toLowerCase().trim();
    return admin.nom?.toLowerCase().includes(term) || admin.email?.toLowerCase().includes(term);
  });

  const sortedAdmins = [...filteredAdmins].sort((a, b) => {
    let aValue, bValue;
    if (sortConfig.key === "institut") {
      aValue = a.institut?.nom?.toLowerCase() || "";
      bValue = b.institut?.nom?.toLowerCase() || "";
    } else {
      aValue = a[sortConfig.key]?.toString().toLowerCase() || "";
      bValue = b[sortConfig.key]?.toString().toLowerCase() || "";
    }
    if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
    if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = sortedAdmins.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredAdmins.length / itemsPerPage);

  return (
    <div className="admins-page">
      <div className="admins-container">
        <header className="admins-header">
          <div className="header-text">
            <h1>Gestion des Administrateurs</h1>
            <p>Pilotez les accès administratifs globaux de l'application SMART CLASS.</p>
          </div>

          <div className="header-actions-group">
            <button className="btn-add-admin" onClick={() => setShowModal(true)}>
              <Plus size={18} /> Nouvel Administrateur
            </button>

            <div className="export-container">
              <button onClick={() => setShowExport(!showExport)} className="btn-export-trigger">
                <Download size={18} />
                <ChevronDown size={14} style={{ opacity: 0.6 }} />
              </button>

              {showExport && (
                <div className="export-dropdown">
                  <button
                    onClick={() => {
                      exportAdminsPDF(admins);
                      setShowExport(false);
                    }}
                    className="export-item pdf"
                  >
                    <FileText size={16} /> Enregistrer en PDF
                  </button>
                  <button
                    onClick={() => {
                      exportAdminsExcel(admins);
                      setShowExport(false);
                    }}
                    className="export-item excel"
                  >
                    <FileSpreadsheet size={16} /> Exporter sur Excel
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="table-wrapper">
          <table className="admins-table">
            <thead>
              <tr>
                <th onClick={() => requestSort("nom")} className="sortable-th">
                  <div className="th-content">
                    Nom Complet
                    <ListFilter size={14} className={`sort-icon ${sortConfig.key === "nom" ? "active" : ""} ${sortConfig.direction === "desc" ? "reverse" : ""}`} />
                  </div>
                </th>
                <th onClick={() => requestSort("email")} className="sortable-th">
                  <div className="th-content">
                    Email
                    <ListFilter size={14} className={`sort-icon ${sortConfig.key === "email" ? "active" : ""} ${sortConfig.direction === "desc" ? "reverse" : ""}`} />
                  </div>
                </th>
                <th onClick={() => requestSort("createdAt")} className="sortable-th">
                  <div className="th-content">
                    Date d'ajout
                    <ListFilter size={14} className={`sort-icon ${sortConfig.key === "createdAt" ? "active" : ""} ${sortConfig.direction === "desc" ? "reverse" : ""}`} />
                  </div>
                </th>
                <th onClick={() => requestSort("institut")} className="sortable-th">
                  <div className="th-content">
                    Institut rattaché
                    <ListFilter size={14} className={`sort-icon ${sortConfig.key === "institut" ? "active" : ""} ${sortConfig.direction === "desc" ? "reverse" : ""}`} />
                  </div>
                </th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(5)].map((_, index) => (
                  <tr key={`skeleton-${index}`} className="skeleton-row">
                    <td><div className="skeleton skeleton-text"></div></td>
                    <td><div className="skeleton skeleton-text"></div></td>
                    <td><div className="skeleton skeleton-pill"></div></td>
                    <td><div className="skeleton skeleton-text"></div></td>
                    <td>
                      <div className="skeleton-actions">
                        <div className="skeleton skeleton-btn"></div>
                        <div className="skeleton skeleton-btn"></div>
                      </div>
                    </td>
                  </tr>
                ))
              ) : currentItems.length > 0 ? (
                currentItems.map((admin) => (
                  <tr key={admin.id} className={admin.isBlocked ? "row-blocked" : ""}>
                    <td className="admin-name">
                      <div className="name-container">
                        <div
                          className="status-dot"
                          style={{
                            backgroundColor: admin.isBlocked
                              ? THEME.danger
                              : !admin.isActive
                                ? THEME.accentBronzeDeep
                                : THEME.accentBronze,
                            boxShadow: `0 0 8px ${admin.isBlocked
                              ? THEME.danger
                              : !admin.isActive
                                ? THEME.accentBronzeDeep
                                : THEME.accentBronze
                              }`,
                          }}
                          title={admin.isBlocked ? "Compte Bloqué" : !admin.isActive ? "En attente d'activation" : "Compte Actif"}
                        />
                        {admin.nom}
                      </div>
                    </td>
                    <td className="admin-email">{admin.email}</td>
                    <td className="admin-date">
                      <div className="date-cell">
                        <Clock size={14} />
                        {new Date(admin.createdAt).toLocaleDateString("fr-FR")}
                      </div>
                    </td>
                    <td>
                      {admin.institut ? (
                        <span
                          className="badge-institut text-link"
                          onClick={() => {
                            sessionStorage.setItem("filterInstitut", admin.institut.id);
                            setActivePage("instituts");
                          }}
                        >
                          {admin.institut.nom}
                        </span>
                      ) : (
                        <span className="no-institut">Aucun</span>
                      )}
                    </td>
                    <td className="admin-actions">
                      <button className="btn-action" onClick={() => showInfo(admin)} title="Détails">
                        <Eye size={16} />
                      </button>
                      <button className="btn-action" onClick={() => openEditModal(admin)} title="Modifier">
                        <Edit3 size={16} />
                      </button>
                      <button className="btn-action" onClick={() => handleResetPassword(admin)} title="Réinitialiser MDP">
                        <Key size={16} />
                      </button>
                      <button
                        className={`btn-action toggle-status ${admin.isBlocked ? "blocked" : "active"}`}
                        onClick={() => toggleAdminStatus(admin)}
                        title={admin.isBlocked ? "Débloquer le compte" : "Bloquer le compte"}
                      >
                        {admin.isBlocked ? <UserX size={16} /> : <UserCheck size={16} />}
                      </button>
                      <button className="btn-action delete" onClick={() => handleDelete(admin.id)} title="Supprimer">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="no-results-container">
                    <div className="no-results-content">
                      <div className="no-results-icon"><X size={32} /></div>
                      <h3>Aucun administrateur trouvé</h3>
                      <p>Désolé, aucun compte ne correspond au terme "<strong>{searchTerm}</strong>".</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <footer className="table-footer-summary">
            <div className="total-badge">
              <div className="pulse-dot"></div>
              <span>Total : <strong>{filteredAdmins.length}</strong> / {admins.length} admins</span>
            </div>
          </footer>
        </div>

        {totalPages > 1 && (
          <div className="pagination-container">
            <button onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))} disabled={currentPage === 1} className="pagination-icon-btn">
              <ChevronLeft size={18} />
            </button>
            <span className="page-info">
              Page <strong>{currentPage}</strong> sur {totalPages}
            </span>
            <button onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))} disabled={currentPage >= totalPages} className="pagination-icon-btn">
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {showModal && (
          <div className="modal-overlay">
            <div className="modal-card">
              <div className="modal-header">
                <div className="modal-icon-frame">
                  <ShieldCheck size={22} />
                </div>
                <div>
                  <h2>{isEditing ? "Modifier les coordonnées" : "Créer un profil Admin"}</h2>
                  <p>Liez cet administrateur à son institut respectif.</p>
                </div>
                <button className="btn-close-modal" onClick={closeModal}><X size={18} /></button>
              </div>
              <form className="modal-form" onSubmit={handleSubmit}>
                <div className="form-group">
                  <label>Nom Complet</label>
                  <input
                    type="text"
                    value={formData.nom}
                    placeholder="Ex: Mohamed Ali"
                    onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Email Professionnel</label>
                  <input
                    type="email"
                    value={formData.email}
                    placeholder="nom@institut.tn"
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Téléphone</label>
                  <div className="phone-input-container">
                    <div className="phone-prefix">
                      <img src="https://flagcdn.com/w20/tn.png" alt="TN" />
                      <span>+216</span>
                    </div>
                    <input
                      type="text"
                      value={formData.telephone}
                      placeholder="8 chiffres"
                      maxLength="8"
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "");
                        setFormData({ ...formData, telephone: val });
                      }}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Institut rattaché</label>
                  <select
                    value={formData.institutId}
                    onChange={(e) => setFormData({ ...formData, institutId: e.target.value })}
                    required
                  >
                    <option value="">Sélectionnez un établissement...</option>
                    {availableInstituts.map((inst) => (
                      <option key={inst.id} value={inst.id}>{inst.nom}</option>
                    ))}
                  </select>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn-cancel" onClick={closeModal}>Annuler</button>
                  <button type="submit" className="btn-submit">
                    {isEditing ? "Mettre à jour" : "Confirmer la création"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GestionAdmins;