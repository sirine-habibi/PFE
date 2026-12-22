import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import {
  exportInstitutsPDF,
  exportInstitutsExcel,
} from "../../utils/exportUtils";
import {
  ArrowLeft,
  School,
  MapPin,
  Users,
  DoorOpen,
  Mail,
  Phone,
  Edit3,
  Trash2,
  Plus,
  Building2,
  GraduationCap,
  AlertCircle,
  Eye,
  Key,
  UserCheck,
  UserX,
  Download,
  Power,
  Calendar,
  Clock,
  Shield,
  UserCog,
  Camera,
} from "lucide-react";
import "./DetailsInstitut.css";

const swalConfig = {
  background: "#0d0e12",
  color: "#ffffff",
  confirmButtonColor: "#b5723c",
  cancelButtonColor: "#1a1a24",
};

// ✅ AJOUT : même helper que GestionAdmins.jsx pour envoyer le token
const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return { headers: { Authorization: `Bearer ${token}` } };
};

const DetailsInstitut = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [institut, setInstitut] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [responsables, setResponsables] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showCamerasModal, setShowCamerasModal] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [editFormData, setEditFormData] = useState({
    nom: "",
    email: "",
    telephone: "",
  });


  const [cameras, setCameras] = useState([]);
  useEffect(() => {
    if (id) {
      fetchAllData();
    }
  }, [id]);

  const fetchAllData = async () => {
    try {
      setLoading(true);

      const instRes = await axios.get(`http://localhost:3000/instituts/${id}`, getAuthHeader());
      setInstitut(instRes.data);

      try {
        const adminsRes = await axios.get(`http://localhost:3000/users/admins`, getAuthHeader());
        const linkedAdmin = adminsRes.data.find(
          (a) => a.institut?.id === Number(id),
        );
        setAdmin(linkedAdmin || null);
      } catch (err) {
        console.warn("Impossible de récupérer l'admin", err);
      }
      try {
        const respRes = await axios.get(`http://localhost:3000/users/responsables`, getAuthHeader());
        const linkedResponsables = respRes.data.filter(
          (r) => r.institut?.id === Number(id),
        );
        setResponsables(linkedResponsables);
      } catch (err) {
        console.warn("Impossible de récupérer les responsables", err);
      }
      try {
        const camRes = await axios.get(`http://localhost:3000/cameras/institut/${id}`, getAuthHeader());
        setCameras(camRes.data);
      } catch (err) {
        console.warn("Impossible de récupérer les caméras", err);
      }
      try {
        const statsRes = await axios.get(
          `http://localhost:3000/instituts/${id}/stats-dynamiques`,
          getAuthHeader(),
        );
        setStats(statsRes.data);
      } catch {
        setStats({});
      }
    } catch (err) {
      console.error("Erreur chargement", err);
    } finally {
      setLoading(false);
    }
  };

  const handleResetAdminPassword = async () => {
    if (!admin) return;
    const result = await Swal.fire({
      ...swalConfig,
      title: "Réinitialiser le mot de passe ?",
      text: `Un nouveau mot de passe sera envoyé à ${admin.email}`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Oui, envoyer",
    });
    if (result.isConfirmed) {
      try {
        await axios.post(
          `http://localhost:3000/users/${admin.id}/reset-password`,
          { id: admin.id },
          getAuthHeader(),
        );
        Swal.fire({
          ...swalConfig,
          title: "Envoyé !",
          icon: "success",
          timer: 1500,
        });
      } catch {
        Swal.fire({ ...swalConfig, title: "Erreur", icon: "error" });
      }
    }
  };


  const handleToggleAdminStatus = async () => {
    if (!admin) return;

    const newStatus = !admin.isBlocked;
    const action = newStatus ? "bloquer" : "débloquer";

    const result = await Swal.fire({
      ...swalConfig,
      title: `Voulez-vous ${action} ce compte ?`,
      text: newStatus
        ? "Cet administrateur ne pourra plus accéder à son compte."
        : "Cet administrateur pourra de nouveau accéder à son compte.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: `Oui, ${action}`,
      cancelButtonText: "Annuler",
    });

    if (!result.isConfirmed) return;

    try {
      // 1. Modifier le statut via la route dédiée du backend
      const response = await axios.patch(
        `http://localhost:3000/users/${admin.id}/block`,
        {},
        getAuthHeader()
      );

      // 2. Relire les administrateurs depuis la base de données
      const adminsRes = await axios.get(
        "http://localhost:3000/users/admins",
        getAuthHeader()
      );

      const updatedAdmin = adminsRes.data.find(
        (a) => Number(a.id) === Number(admin.id)
      );

      // 3. Vérifier que le changement a réellement été enregistré
      if (
        !updatedAdmin ||
        Boolean(updatedAdmin.isBlocked) !== newStatus
      ) {
        throw new Error(
          "Le nouveau statut n'a pas été confirmé par le serveur."
        );
      }

      // 4. Mettre à jour l'interface
      setAdmin(updatedAdmin);

      await Swal.fire({
        ...swalConfig,
        title: updatedAdmin.isBlocked
          ? "Compte bloqué"
          : "Compte débloqué",
        text: response.data.message,
        icon: "success",
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error(
        "Erreur lors du blocage de l'administrateur :",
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


  const handleDeleteInstitut = async () => {
    const result = await Swal.fire({
      ...swalConfig,
      title: "Supprimer définitivement ?",
      html: `
      Cette action est <b>IRRÉVERSIBLE</b> !<br/><br/>
      Toutes les données liées à <b>${institut.nom}</b> seront supprimées
      (étudiants, enseignants, salles, départements, admin).
    `,
      icon: "warning",
      input: "text",
      inputPlaceholder: "Tapez SUPPRIMER pour confirmer",
      showCancelButton: true,
      confirmButtonText: "Supprimer définitivement",
      confirmButtonColor: "#f43f5e",
      cancelButtonText: "Annuler",
      preConfirm: (value) => {
        if (value !== "SUPPRIMER") {
          Swal.showValidationMessage('Veuillez taper exactement "SUPPRIMER"');
          return false;
        }
        return true;
      },
    });

    if (!result.isConfirmed) return;

    try {
      await axios.delete(`http://localhost:3000/instituts/${id}?force=true`, getAuthHeader());

      Swal.fire({
        ...swalConfig,
        title: "Supprimé !",
        text: `"${institut.nom}" a été supprimé définitivement.`,
        icon: "success",
        timer: 1800,
      });

      navigate(-1);
    } catch (err) {
      console.error("Erreur suppression", err);
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text:
          err.response?.data?.message ||
          "Impossible de supprimer cet institut.",
        icon: "error",
      });
    }
  };

  if (loading) {
    return (
      <div className="details-loading">
        <div className="spinner-large"></div>
        <p>Chargement des données...</p>
      </div>
    );
  }

  if (!institut) {
    return (
      <div className="details-error">
        <AlertCircle size={48} />
        <h2>Institut introuvable</h2>
        <button onClick={() => navigate(-1)}>← Retour</button>
      </div>
    );
  }
  const openEditAdminModal = () => {
    setEditFormData({
      nom: admin.nom,
      email: admin.email,
      telephone: admin.telephone || "",
    });
    setShowEditModal(true);
  };

  const closeEditAdminModal = () => setShowEditModal(false);

  const handleEditAdminSubmit = async (e) => {
    e.preventDefault();
    if (editFormData.telephone.length !== 8) {
      return Swal.fire({
        ...swalConfig,
        title: "Format invalide",
        text: "Le numéro de téléphone doit comporter exactement 8 chiffres.",
        icon: "warning",
      });
    }
    try {
      await axios.patch(`http://localhost:3000/users/${admin.id}`, editFormData, getAuthHeader());
      Swal.fire({ ...swalConfig, title: "Mis à jour !", icon: "success", timer: 1500 });
      closeEditAdminModal();
      fetchAllData();
    } catch (err) {
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: err.response?.data?.message || "Une erreur est survenue.",
        icon: "error",
      });
    }
  };


  const openCamerasModal = async () => {
    setShowCamerasModal(true);
    try {
      const res = await axios.get(`http://localhost:3000/cameras/institut/${id}`, getAuthHeader());
      setCameras(res.data);
    } catch (err) {
      console.warn("Impossible d'actualiser les caméras", err);
    }
  };
  return (
    <div className="details-institut-page">
      {/* ═══ HEADER ═══ */}
      <div className="details-header">
        <button className="btn-back" onClick={() => navigate(-1)}>
          <ArrowLeft size={18} />
          Retour aux instituts
        </button>

        <div className="header-main">
          <div className="institut-identity">
            <div className="institut-logo-big">
              {institut.logo ? (
                <img
                  src={`http://localhost:3000/uploads/logos/${institut.logo}`}
                  alt="logo"
                />
              ) : (
                <School size={40} />
              )}
            </div>
            <div className="institut-info-header">
              <div className="title-row">
                <h1>{institut.nom}</h1>
                <span
                  className={`status-pill ${stats.isActive ? "active" : "inactive"
                    }`}
                >
                  {stats.isActive ? "● Actif" : "○ Inactif"}
                </span>
              </div>
              <p className="location">
                <MapPin size={14} /> {institut.adresse}, {institut.ville}
              </p>
              {institut.createdAt && (
                <p className="meta">
                  <Calendar size={12} /> Créé le{" "}
                  {new Date(institut.createdAt).toLocaleDateString("fr-FR")}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ STATS CARDS ═══ */}
      <div className="stats-grid">
        <div className="stat-card stat-students">
          <div className="stat-icon">
            <Users size={22} />
          </div>
          <div className="stat-info">
            <h3>{stats.etudiants || 0}</h3>
            <p>Étudiants</p>
          </div>
        </div>
        <div className="stat-card stat-depts">
          <div className="stat-icon">
            <Building2 size={22} />
          </div>
          <div className="stat-info">
            <h3>{stats.departements || 0}</h3>
            <p>Départements</p>
          </div>
        </div>
        <div className="stat-card stat-teachers">
          <div className="stat-icon">
            <GraduationCap size={22} />
          </div>
          <div className="stat-info">
            <h3>{stats.enseignants || 0}</h3>
            <p>Enseignants</p>
          </div>
        </div>
        <div className="stat-card stat-responsables">
          <div className="stat-icon">
            <UserCog size={22} />
          </div>
          <div className="stat-info">
            <h3>{responsables.length}</h3>
            <p>Responsables</p>
          </div>
        </div>
        <div className="stat-card stat-rooms">
          <div className="stat-icon">
            <DoorOpen size={22} />
          </div>
          <div className="stat-info">
            <h3>{stats.salles || 0}</h3>
            <p>Salles</p>
          </div>
        </div>
        <div className="stat-card stat-cameras" onClick={openCamerasModal} style={{ cursor: "pointer" }}>
          <div className="stat-icon">
            <Camera size={22} />
          </div>
          <div className="stat-info">
            <h3>{cameras.length}</h3>
            <p>Caméras</p>
          </div>
        </div>
      </div>

      {/* ═══ TABS NAVIGATION ═══ */}
      <div className="tabs-nav">
        <button
          className={`tab-btn ${activeTab === "overview" ? "active" : ""}`}
          onClick={() => setActiveTab("overview")}
        >
          <Eye size={16} /> Vue d'ensemble
        </button>
        <button
          className={`tab-btn ${activeTab === "admin" ? "active" : ""}`}
          onClick={() => setActiveTab("admin")}
        >
          <Shield size={16} /> Administrateur
        </button>
        <button
          className={`tab-btn ${activeTab === "settings" ? "active" : ""}`}
          onClick={() => setActiveTab("settings")}
        >
          <Power size={16} /> Paramètres
        </button>
      </div>

      {/* ═══ TAB CONTENT ═══ */}
      <div className="tab-content">
        {/* ━━━ VUE D'ENSEMBLE ━━━ */}
        {activeTab === "overview" && (
          <div className="tab-pane">
            <div className="overview-grid">
              <div className="info-block">
                <h3>
                  <School size={18} /> Informations générales
                </h3>
                <ul className="info-list">
                  <li>
                    <span>Nom complet</span>
                    <strong>{institut.nom}</strong>
                  </li>
                  <li>
                    <span>Ville</span>
                    <strong>{institut.ville}</strong>
                  </li>
                  <li>
                    <span>Adresse</span>
                    <strong>{institut.adresse}</strong>
                  </li>
                  <li>
                    <span>Coordonnées GPS</span>
                    <strong>
                      {institut.latitude
                        ? `${institut.latitude.toFixed(4)}, ${institut.longitude.toFixed(4)}`
                        : "Non définies"}
                    </strong>
                  </li>
                  {institut.createdAt && (
                    <li>
                      <span>Date de création</span>
                      <strong>
                        {new Date(institut.createdAt).toLocaleDateString(
                          "fr-FR",
                          {
                            day: "2-digit",
                            month: "long",
                            year: "numeric",
                          },
                        )}
                      </strong>
                    </li>
                  )}
                </ul>
              </div>

              <div className="info-block">
                <h3>
                  <Shield size={18} /> État du système
                </h3>
                <ul className="info-list">
                  <li>
                    <span>Statut</span>
                    <strong
                      className={
                        stats.isActive ? "text-success" : "text-warning"
                      }
                    >
                      {stats.isActive ? "✅ Opérationnel" : "⚠️ Inactif"}
                    </strong>
                  </li>
                  <li>
                    <span>Admin assigné</span>
                    <strong className={admin ? "text-success" : "text-danger"}>
                      {admin ? "✅ Oui" : "❌ Non"}
                    </strong>
                  </li>
                  <li>
                    <span>Compte admin</span>
                    <strong>
                      {admin
                        ? admin.isBlocked
                          ? "🚫 Bloqué"
                          : admin.isActive
                            ? "✅ Actif"
                            : "⏳ En attente"
                        : "—"}
                    </strong>
                  </li>
                  <li>
                    <span>Localisation GPS</span>
                    <strong
                      className={
                        institut.latitude ? "text-success" : "text-warning"
                      }
                    >
                      {institut.latitude ? "✅ Configurée" : "⚠️ Manquante"}
                    </strong>
                  </li>
                  <li>
                    <span>Dernière activité</span>
                    <strong>
                      {admin?.lastLogin
                        ? new Date(admin.lastLogin).toLocaleDateString("fr-FR")
                        : "Jamais"}
                    </strong>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* ━━━ ONGLET ADMIN ━━━ */}
        {activeTab === "admin" && (
          <div className="tab-pane">
            {admin ? (
              <div className="admin-detail-card">
                <div className="admin-header-row">
                  <div className="admin-avatar-big">
                    {admin.nom?.charAt(0).toUpperCase()}
                  </div>
                  <div className="admin-main-info">
                    <h2>{admin.nom}</h2>
                    <span
                      className={`badge-status ${admin.isBlocked
                        ? "blocked"
                        : admin.isActive
                          ? "active"
                          : "pending"
                        }`}
                    >
                      {admin.isBlocked
                        ? "🚫 Compte Bloqué"
                        : admin.isActive
                          ? "✅ Compte Actif"
                          : "⏳ En attente d'activation"}
                    </span>
                  </div>
                </div>

                <div className="admin-details-grid">
                  <div className="detail-item">
                    <Mail size={16} />
                    <div>
                      <span>Email</span>
                      <strong>{admin.email}</strong>
                    </div>
                  </div>
                  <div className="detail-item">
                    <Phone size={16} />
                    <div>
                      <span>Téléphone</span>
                      <strong>+216 {admin.telephone || "—"}</strong>
                    </div>
                  </div>
                  <div className="detail-item">
                    <UserCheck size={16} />
                    <div>
                      <span>Username</span>
                      <strong>{admin.username || "—"}</strong>
                    </div>
                  </div>
                  <div className="detail-item">
                    <Calendar size={16} />
                    <div>
                      <span>Inscrit le</span>
                      <strong>
                        {new Date(admin.createdAt).toLocaleDateString("fr-FR")}
                      </strong>
                    </div>
                  </div>
                  <div className="detail-item">
                    <Clock size={16} />
                    <div>
                      <span>Dernière connexion</span>
                      <strong>
                        {admin.lastLogin
                          ? new Date(admin.lastLogin).toLocaleString("fr-FR", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })
                          : "Jamais"}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="admin-actions-row">

                  <button className="btn-action-primary" onClick={openEditAdminModal}>
                    <Edit3 size={14} /> Modifier
                  </button>
                  {showEditModal && (
                    <div className="modal-overlay">
                      <div className="modal-card">
                        <div className="modal-header">
                          <div className="modal-icon-frame">
                            <Shield size={22} />
                          </div>
                          <div>
                            <h2>Modifier les coordonnées</h2>
                            <p>Mettez à jour les informations de l'administrateur.</p>
                          </div>
                          <button className="btn-close-modal" onClick={closeEditAdminModal}>×</button>
                        </div>
                        <form className="modal-form" onSubmit={handleEditAdminSubmit}>
                          <div className="form-group">
                            <label>Nom Complet</label>
                            <input
                              type="text"
                              value={editFormData.nom}
                              onChange={(e) => setEditFormData({ ...editFormData, nom: e.target.value })}
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label>Email Professionnel</label>
                            <input
                              type="email"
                              value={editFormData.email}
                              onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label>Téléphone</label>
                            <input
                              type="text"
                              value={editFormData.telephone}
                              maxLength="8"
                              onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, "");
                                setEditFormData({ ...editFormData, telephone: val });
                              }}
                              required
                            />
                          </div>
                          <div className="form-actions">
                            <button type="button" className="btn-cancel" onClick={closeEditAdminModal}>Annuler</button>
                            <button type="submit" className="btn-submit">Mettre à jour</button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                  <button
                    className="btn-action-secondary"
                    onClick={handleResetAdminPassword}
                  >
                    <Key size={14} /> Réinitialiser MDP
                  </button>
                  <button
                    className={`btn-action-${admin.isBlocked ? "success" : "warning"}`}
                    onClick={handleToggleAdminStatus}
                  >
                    {admin.isBlocked ? (
                      <>
                        <UserCheck size={14} /> Débloquer
                      </>
                    ) : (
                      <>
                        <UserX size={14} /> Bloquer
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="empty-state-large">
                <AlertCircle size={48} />
                <h3>Aucun administrateur assigné</h3>
                <p>
                  Cet institut n'a pas encore d'administrateur. Créez-en un pour
                  permettre la gestion de cet établissement.
                </p>
                <button
                  className="btn-action-primary"
                  onClick={() => navigate("/admins")}
                >
                  <Plus size={16} /> Assigner un admin
                </button>
              </div>
            )}
          </div>
        )}

        {/* ━━━ ONGLET PARAMÈTRES ━━━ */}
        {activeTab === "settings" && (
          <div className="tab-pane">
            <div className="settings-section">
              <h3>⚙️ Actions générales</h3>
              <p className="section-desc">
                Gérez les paramètres avancés de cet institut.
              </p>

              <div className="settings-list">
                <div className="setting-item">
                  <div className="setting-info">
                    <h4>📥 Exporter les données</h4>
                    <p>Télécharger un rapport complet de l'institut</p>
                  </div>
                  <div style={{ position: "relative" }}>
                    <button
                      className="btn-action-primary"
                      onClick={() => setShowExportMenu(!showExportMenu)}
                    >
                      <Download size={14} /> Exporter
                    </button>

                    {showExportMenu && (
                      <div
                        style={{
                          position: "absolute",
                          top: "110%",
                          right: 0,
                          background: "#111119",
                          border: "1px solid rgba(255,255,255,0.08)",
                          borderRadius: "10px",
                          overflow: "hidden",
                          zIndex: 100,
                          minWidth: "150px",
                          boxShadow: "0 15px 40px rgba(0,0,0,0.6)",
                        }}
                      >
                        <button
                          onClick={() => {
                            exportInstitutsPDF([{ ...institut, ...stats }]);
                            setShowExportMenu(false);
                          }}
                          style={{
                            width: "100%",
                            padding: "10px 16px",
                            background: "transparent",
                            border: "none",
                            color: "#fff",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            fontSize: "0.9rem",
                          }}
                        >
                          PDF
                        </button>
                        <button
                          onClick={() => {
                            exportInstitutsExcel([{ ...institut, ...stats }]);
                            setShowExportMenu(false);
                          }}
                          style={{
                            width: "100%",
                            padding: "10px 16px",
                            background: "transparent",
                            border: "none",
                            color: "#fff",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            fontSize: "0.9rem",
                          }}
                        >
                          Excel
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="setting-item danger">
                  <div className="setting-info">
                    <h4>🗑️ Supprimer l'institut</h4>
                    <p>
                      Cette action est irréversible et supprimera toutes les
                      données associées
                    </p>
                  </div>
                  <button
                    className="btn-action-danger"
                    onClick={handleDeleteInstitut}
                  >
                    <Trash2 size={14} /> Supprimer définitivement
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      {showCamerasModal && (
        <div className="modal-overlay" onClick={() => setShowCamerasModal(false)}>
          <div className="modal-card cameras-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-icon-frame"><Camera size={22} /></div>
              <div>
                <h2>Caméras de l'institut</h2>
                <p>État des caméras et des nœuds IoT</p>
              </div>
              <button className="btn-close-modal" onClick={() => setShowCamerasModal(false)}>×</button>
            </div>

            <div className="cam-summary">
              <div className="cam-kpi">
                <strong>{cameras.length}</strong><span>Total</span>
              </div>
              <div className="cam-kpi ok">
                <strong>{cameras.filter((c) => c.etat !== "panne").length}</strong><span>Fonctionnelles</span>
              </div>
              <div className="cam-kpi ko">
                <strong>{cameras.filter((c) => c.etat === "panne").length}</strong><span>En panne</span>
              </div>
              <div className="cam-kpi iot">
                <strong>{cameras.filter((c) => c.noeudIot).length}</strong><span>Avec nœud IoT</span>
              </div>
            </div>

            {cameras.length === 0 ? (
              <div className="cameras-empty">
                <Camera size={36} />
                <p>Aucune caméra dans cet institut.</p>
              </div>
            ) : (
              <ul className="cam-list">
                {cameras.map((cam) => {
                  const enPanne = cam.etat === "panne";
                  const node = cam.noeudIot;
                  return (
                    <li key={cam.id} className={`cam-item ${enPanne ? "ko" : "ok"}`}>
                      <div className="cam-item-icon"><Camera size={18} /></div>

                      <div className="cam-item-info">
                        <h4>{cam.nom}</h4>
                        <p>
                          <span className="cam-type">{cam.type}</span>
                          <DoorOpen size={12} /> {cam.salle?.nom || "Non affectée"}
                        </p>
                      </div>

                      <div className="cam-item-status">
                        <span className={`cam-badge ${enPanne ? "ko" : "ok"}`}>
                          <i /> {enPanne ? "En panne" : "Fonctionnelle"}
                        </span>
                        {node ? (
                          <span className={`cam-badge ${node.status === "online" ? "iot" : "off"}`}>
                            <i /> {node.deviceId} · {node.status === "online" ? "En ligne" : "Hors ligne"}
                            {!node.actif && " · En pause"}
                          </span>
                        ) : (
                          <span className="cam-badge none">Sans nœud IoT</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DetailsInstitut;