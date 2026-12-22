import React, { useState, useEffect } from "react";
import {
  School,
  MapPin,
  Users,
  Plus,
  Trash2,
  LayoutGrid,
  DoorOpen,
  FileText,
  FileSpreadsheet,
  Download,
  ChevronDown,
  Edit3,
  Archive,
} from "lucide-react";
import axios from "axios";
import "./GestionInstituts.css";
import { useNavigate, useLocation } from "react-router-dom";
import {
  exportInstitutsPDF,
  exportInstitutsExcel,
} from "../../utils/exportUtils";
import Swal from "sweetalert2";

const GestionInstituts = ({ searchTerm = "" }) => {
  const [instituts, setInstituts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [filteredId, setFilteredId] = useState(null);
  const [showExport, setShowExport] = useState(false);
  const [statsDyn, setStatsDyn] = useState({});
  const [showArchived, setShowArchived] = useState(false);

  const swalConfig = {
    background: "#0E1116",
    color: "#E8EBF0",
    confirmButtonColor: "#3B66E0",
    cancelButtonColor: "#1B212A",
  };

  const fetchStatsDynamiques = async (instituts) => {
    const results = {};
    await Promise.all(
      instituts.map(async (inst) => {
        try {
          const res = await axios.get(
            `http://localhost:3000/instituts/${inst.id}/stats-dynamiques`
          );
          results[inst.id] = res.data;
        } catch {
          results[inst.id] = {
            etudiants: 0,
            salles: 0,
            departements: 0,
            isActive: false,
          };
        }
      })
    );
    setStatsDyn(results);
  };

  const fetchInstituts = async () => {
    try {
      setLoading(true);
      const res = await axios.get("http://localhost:3000/instituts");
      setInstituts(res.data);
      await fetchStatsDynamiques(res.data);
    } catch (err) {
      console.error("Erreur API", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInstituts();
  }, []);

  useEffect(() => {
    if (!loading) {
      const id = sessionStorage.getItem("filterInstitut");
      if (id) {
        setFilteredId(Number(id));
        sessionStorage.removeItem("filterInstitut");
      }
    }
  }, [loading]);

  const resetFilter = () => setFilteredId(null);

  const filteredData = instituts.filter((inst) => {
    if (filteredId) return inst.id === filteredId;
    return (
      inst.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inst.ville.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const menuItemStyle = {
    width: "100%",
    padding: "10px 16px",
    background: "transparent",
    border: "none",
    color: "#E8EBF0",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "0.9rem",
    textAlign: "left",
  };

  const handleArchive = async (id, nom) => {
    const result = await Swal.fire({
      ...swalConfig,
      title: "Archiver cet institut ?",
      html: `<b>${nom}</b> sera masqué de la liste principale, mais toutes ses données resteront conservées. Vous pourrez le réactiver à tout moment depuis l'onglet Archives.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Oui, archiver",
      cancelButtonText: "Annuler",
      confirmButtonColor: "#3B66E0",
    });

    if (!result.isConfirmed) return;

    try {
      await axios.patch(`http://localhost:3000/instituts/${id}/archive`);
      Swal.fire({
        ...swalConfig,
        title: "Institut archivé !",
        icon: "success",
        timer: 1500,
      });
      fetchInstituts();
    } catch (err) {
      console.error("Erreur archivage", err);
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: err.response?.data?.message || "Impossible d'archiver cet institut.",
        icon: "error",
      });
    }
  };

  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState(null);

  const openEditModal = (inst) => {
    setEditData(inst);
    setShowEditModal(true);
  };

  const fetchArchived = async () => {
    const res = await axios.get("http://localhost:3000/instituts/archived");
    setInstituts(res.data);
    await fetchStatsDynamiques(res.data);
  };

  const handleUnarchive = async (id) => {
    try {
      await axios.patch(`http://localhost:3000/instituts/${id}/unarchive`);
      Swal.fire({
        ...swalConfig,
        title: "Institut réactivé !",
        icon: "success",
        timer: 1500,
      });
      showArchived ? fetchArchived() : fetchInstituts();
    } catch (err) {
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: "Impossible de réactiver.",
        icon: "error",
      });
    }
  };

  const toggleArchivedView = () => {
    setShowArchived(!showArchived);
    if (!showArchived) {
      fetchArchived();
    } else {
      fetchInstituts();
    }
  };

  return (
    <div className="instituts-container">
      {/* ══ HEADER ══ */}
      <div className="instituts-header">
        <div>
          {filteredId ? (
            <>
              <h1 className="page-title">Détails de l'Institut</h1>
              <p className="page-subtitle">
                Informations détaillées et gestion de l'accès.
              </p>
            </>
          ) : (
            <h1 className="page-title">Gestion des Instituts</h1>
          )}
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {filteredId && (
            <button
              onClick={resetFilter}
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#A3ACBA",
                padding: "8px 16px",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: "500",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.07)";
                e.currentTarget.style.color = "#E8EBF0";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                e.currentTarget.style.color = "#A3ACBA";
              }}
            >
              ← Voir tous les instituts
            </button>
          )}

          {!filteredId && (
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              {/* Bouton Archives */}
              <button
                onClick={toggleArchivedView}
                style={{
                  background: showArchived
                    ? "rgba(59,102,224,0.12)"
                    : "rgba(255,255,255,0.04)",
                  border: showArchived
                    ? "1px solid rgba(59,102,224,0.4)"
                    : "1px solid rgba(255,255,255,0.08)",
                  color: showArchived ? "#3B66E0" : "#8590A0",
                  padding: "10px 16px",
                  borderRadius: "10px",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: "600",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  transition: "all 0.2s",
                  height: "40px",
                  boxSizing: "border-box",
                }}
                onMouseEnter={(e) => {
                  if (!showArchived) {
                    e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                    e.currentTarget.style.color = "#E8EBF0";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!showArchived) {
                    e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                    e.currentTarget.style.color = "#8590A0";
                  }
                }}
              >
                {showArchived ? "← Retour" : "Archives"}
              </button>

              {/* Bouton Export */}
              <div style={{ position: "relative" }}>
                <button
                  onClick={() => setShowExport(!showExport)}
                  title="Exporter la liste"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "#8590A0",
                    padding: "10px 14px",
                    borderRadius: "10px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "13px",
                    fontWeight: "600",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                    e.currentTarget.style.color = "#E8EBF0";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                    e.currentTarget.style.color = "#8590A0";
                  }}
                >
                  <Download size={16} />
                  <ChevronDown size={14} style={{ opacity: 0.5 }} />
                </button>

                {showExport && (
                  <div
                    style={{
                      position: "absolute",
                      top: "110%",
                      right: 0,
                      background: "#0E1116",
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
                        exportInstitutsPDF(instituts);
                        setShowExport(false);
                      }}
                      style={menuItemStyle}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = "rgba(220,38,38,0.08)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <FileText size={15} color="#F26B63" /> PDF
                    </button>
                    <button
                      onClick={() => {
                        exportInstitutsExcel(instituts);
                        setShowExport(false);
                      }}
                      style={menuItemStyle}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = "rgba(34,197,94,0.08)")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background = "transparent")
                      }
                    >
                      <FileSpreadsheet size={15} color="#3DBE85" /> Excel
                    </button>
                  </div>
                )}
              </div>

              {/* Bouton Ajouter */}
              <button
                className="btn-add-institut"
                onClick={() => setShowModal(true)}
              >
                <Plus size={16} />
                <span>Nouvel Institut</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ══ VUE FILTRÉE (carte unique) ══ */}
      {filteredId ? (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            minHeight: "60vh",
          }}
        >
          {filteredData.map((inst) => (
            <div
              key={inst.id}
              id={`institut-${inst.id}`}
              className="inst-card"
              style={{
                width: "480px",
                padding: "30px",
                border: "1px solid rgba(181, 114, 60, 0.3)",
                boxShadow: "0 0 30px rgba(181, 114, 60, 0.15)",
                transform: "scale(1.05)",
              }}
            >
              <div className="inst-card-top">
                <div className="inst-logo-frame" style={{ width: "80px", height: "80px" }}>
                  {inst.logo ? (
                    <img
                      src={`http://localhost:3000/uploads/logos/${inst.logo}`}
                      alt="logo"
                    />
                  ) : (
                    <School size={24} />
                  )}
                </div>
                <span
                  className={`status-pill ${statsDyn[inst.id]?.isActive ? "status-online" : "status-offline"
                    }`}
                >
                  {statsDyn[inst.id]?.isActive ? "Actif" : "Inactif"}
                </span>
              </div>

              <div className="inst-card-content">
                <h3 className="inst-name">{inst.nom}</h3>
                <div className="inst-info-row">
                  <MapPin size={14} />
                  <span>{inst.adresse}, {inst.ville}</span>
                </div>
                <div className="inst-stats-row">
                  <div className="mini-stat">
                    <Users size={16} />
                    <span>{statsDyn[inst.id]?.etudiants ?? inst.effectif}</span>
                    <small>Étudiants</small>
                  </div>
                  <div className="mini-stat">
                    <LayoutGrid size={16} />
                    <span>{statsDyn[inst.id]?.departements ?? inst.nbDepartements}</span>
                    <small>Dept.</small>
                  </div>
                  <div className="mini-stat">
                    <DoorOpen size={16} />
                    <span>{statsDyn[inst.id]?.salles ?? inst.nbSalles}</span>
                    <small>Salles</small>
                  </div>
                </div>
              </div>

              <div className="inst-card-footer">
                {inst.status === "Archivé" ? (
                  <button
                    className="btn-manage"
                    onClick={() => handleUnarchive(inst.id)}
                    style={{ background: "#3B66E0", color: "#0E1116" }}
                  >
                    Réactiver
                  </button>
                ) : (
                  <>
                    <button
                      className="btn-manage"
                      onClick={() => navigate(`/dashboard/institut/${inst.id}`)}
                    >
                      Gérer l'accès
                    </button>
                    <button
                      className="btn-delete-icon"
                      onClick={() => openEditModal(inst)}
                      title="Modifier"
                      style={{
                        background: "rgba(59,102,224,0.1)",
                        border: "1px solid rgba(59,102,224,0.3)",
                      }}
                    >
                      <Edit3 size={16} color="#3B66E0" />
                    </button>
                    <button
                      className="btn-delete-icon"
                      onClick={() => handleArchive(inst.id, inst.nom)}
                      title="Archiver"
                      style={{
                        background: "rgba(59,102,224,0.08)",
                        border: "1px solid rgba(59,102,224,0.25)",
                      }}
                    >
                      <Archive size={16} color="#3B66E0" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* ══ GRILLE NORMALE ══ */
        <div className="instituts-grid">
          {filteredData.map((inst) => (
            <div key={inst.id} id={`institut-${inst.id}`} className="inst-card">
              <div className="inst-card-top">
                <div className="inst-logo-frame">
                  {inst.logo ? (
                    <img
                      src={`http://localhost:3000/uploads/logos/${inst.logo}`}
                      alt="logo"
                    />
                  ) : (
                    <School size={24} />
                  )}
                </div>
                <span
                  className={`status-pill ${statsDyn[inst.id]?.isActive ? "status-online" : "status-offline"
                    }`}
                >
                  {statsDyn[inst.id]?.isActive ? "Actif" : "Inactif"}
                </span>
              </div>

              <div className="inst-card-content">
                <h3 className="inst-name">{inst.nom}</h3>
                <div className="inst-info-row">
                  <MapPin size={14} />
                  <span>{inst.adresse}, {inst.ville}</span>
                </div>
                <div className="inst-stats-row">
                  <div className="mini-stat">
                    <Users size={16} />
                    <span>{statsDyn[inst.id]?.etudiants ?? inst.effectif}</span>
                    <small>Étudiants</small>
                  </div>
                  <div className="mini-stat">
                    <LayoutGrid size={16} />
                    <span>{statsDyn[inst.id]?.departements ?? inst.nbDepartements}</span>
                    <small>Dept.</small>
                  </div>
                  <div className="mini-stat">
                    <DoorOpen size={16} />
                    <span>{statsDyn[inst.id]?.salles ?? inst.nbSalles}</span>
                    <small>Salles</small>
                  </div>
                </div>
              </div>

              <div className="inst-card-footer">
                {inst.status === "Archivé" ? (
                  <button
                    className="btn-manage"
                    onClick={() => handleUnarchive(inst.id)}
                    style={{ background: "#3B66E0", color: "#0E1116" }}
                  >
                    Réactiver
                  </button>
                ) : (
                  <>
                    <button
                      className="btn-manage"
                      onClick={() => navigate(`/dashboard/institut/${inst.id}`)}
                    >
                      Gérer l'accès
                    </button>
                    <button
                      className="btn-delete-icon"
                      onClick={() => openEditModal(inst)}
                      title="Modifier"
                      style={{
                        background: "rgba(59,102,224,0.1)",
                        border: "1px solid rgba(59,102,224,0.3)",
                      }}
                    >
                      <Edit3 size={16} color="#3B66E0" />
                    </button>
                    <button
                      className="btn-delete-icon"
                      onClick={() => handleArchive(inst.id, inst.nom)}
                      title="Archiver"
                      style={{
                        background: "rgba(59,102,224,0.08)",
                        border: "1px solid rgba(59,102,224,0.25)",
                      }}
                    >
                      <Archive size={16} color="#3B66E0" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ══ MODALES ══ */}
      {showModal && (
        <AddModal onClose={() => setShowModal(false)} onRefresh={fetchInstituts} />
      )}
      {showEditModal && editData && (
        <EditModal
          inst={editData}
          onClose={() => {
            setShowEditModal(false);
            setEditData(null);
          }}
          onRefresh={fetchInstituts}
        />
      )}
    </div>
  );
};

/* ══════════════════════════════════════════
   ADD MODAL
══════════════════════════════════════════ */
const AddModal = ({ onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    nom: "",
    ville: "",
    adresse: "",
    latitude: null,
    longitude: null,
  });
  const [logo, setLogo] = useState(null);
  const [geocoding, setGeocoding] = useState(false);

  const geocodeAddress = async (adresse, ville) => {
    if (!adresse || !ville) return;
    setGeocoding(true);
    try {
      const query = `${adresse}, ${ville}, Tunisie`;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`
      );
      const data = await res.json();
      if (data.length > 0) {
        setFormData((prev) => ({
          ...prev,
          latitude: parseFloat(data[0].lat),
          longitude: parseFloat(data[0].lon),
        }));
      }
    } catch (err) {
      console.error("Géocodage échoué", err);
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = new FormData();
      Object.keys(formData).forEach((key) => {
        if (formData[key] !== null && formData[key] !== undefined && formData[key] !== "") {
          data.append(key, formData[key]);
        }
      });
      if (logo) data.append("logo", logo);
      await axios.post("http://localhost:3000/instituts", data);
      onRefresh();
      onClose();
    } catch (err) {
      console.error("Erreur création institut", err.response?.data);
      Swal.fire({
        background: "#0E1116",
        color: "#E8EBF0",
        title: "Erreur",
        text: err.response?.data?.message || "Impossible de créer l'institut.",
        icon: "error",
      });
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.92)",
        backdropFilter: "blur(20px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          background: "#0E1116",
          border: "1px solid rgba(59,102,224,0.15)",
          borderRadius: "24px",
          overflow: "hidden",
          boxShadow:
            "0 60px 120px rgba(0,0,0,0.9), 0 0 0 1px rgba(59,102,224,0.05)",
          animation: "modalPop 0.4s cubic-bezier(0.16,1,0.3,1)",
        }}
      >
        {/* HEADER */}
        <div
          style={{
            padding: "24px 28px 20px",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
            background: "linear-gradient(90deg, rgba(59,102,224,0.05), transparent)",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "#3B66E0",
                  boxShadow: "0 0 8px rgba(59,102,224,0.8)",
                }}
              />
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#3B66E0",
                  textTransform: "uppercase",
                  letterSpacing: "1.5px",
                  fontFamily: "'IBM Plex Mono', monospace",
                }}
              >
                Nouvel Institut
              </span>
            </div>
            <h2
              style={{
                margin: "8px 0 0",
                fontSize: "22px",
                fontWeight: 800,
                color: "#E8EBF0",
                letterSpacing: "-0.5px",
                lineHeight: 1,
              }}
            >
              Informations générales
            </h2>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#8590A0" }}>
              Identifiez votre établissement
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#8590A0",
              cursor: "pointer",
              fontSize: "20px",
              lineHeight: 1,
              padding: "4px",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#A3ACBA")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#8590A0")}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "24px 28px 28px" }}>
          {/* Logo */}
          <label
            htmlFor="logo-input"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "16px",
              marginBottom: "20px",
              background: "#1B212A",
              border: "1px solid rgba(255,255,255,0.05)",
              borderRadius: "14px",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#262D38";
              e.currentTarget.style.borderColor = "rgba(59,102,224,0.2)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#1B212A";
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.05)";
            }}
          >
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                background: "#0E1116",
                border: "1px solid rgba(255,255,255,0.07)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {logo ? (
                <img
                  src={URL.createObjectURL(logo)}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <School size={20} color="#8590A0" />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: logo ? "#E8EBF0" : "#A3ACBA" }}>
                {logo ? logo.name : "Logo de l'établissement"}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "11px", color: "#8590A0" }}>
                PNG · JPG · SVG — max 2 Mo
              </p>
            </div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.5px",
                color: "#A3ACBA",
                padding: "6px 14px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.06)",
                borderRadius: "8px",
              }}
            >
              Parcourir
            </span>
            <input
              type="file"
              id="logo-input"
              hidden
              onChange={(e) => setLogo(e.target.files[0])}
            />
          </label>

          {/* Nom */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Nom de l'institut</label>
            <input
              type="text"
              placeholder="Ex : Faculté des Sciences de Tunis"
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = "rgba(59,102,224,0.4)";
                e.target.style.boxShadow = "0 0 10px rgba(59,102,224,0.12)";
                e.target.style.background = "#1B212A";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,0.06)";
                e.target.style.boxShadow = "none";
                e.target.style.background = "#0E1116";
              }}
              onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
            />
          </div>

          {/* Adresse */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Adresse</label>
            <input
              type="text"
              placeholder="Rue, quartier, code postal"
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = "rgba(59,102,224,0.4)";
                e.target.style.background = "#1B212A";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,0.06)";
                e.target.style.background = "#0E1116";
                geocodeAddress(e.target.value, formData.ville);
              }}
              onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
            />
          </div>

          {/* Ville */}
          <div style={{ marginBottom: "8px" }}>
            <label style={labelStyle}>Ville</label>
            <input
              type="text"
              placeholder="Tunis"
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = "rgba(59,102,224,0.4)";
                e.target.style.background = "#1B212A";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,0.06)";
                e.target.style.background = "#0E1116";
                geocodeAddress(formData.adresse, e.target.value);
              }}
              onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
            />
          </div>

          {/* Géocodage */}
          {geocoding && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "#A3ACBA",
                fontSize: "12px",
                margin: "12px 0",
              }}
            >
              <div
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  border: "2px solid #3B66E0",
                  borderTopColor: "transparent",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              Localisation en cours...
            </div>
          )}

          {!geocoding && formData.latitude && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "#3DBE85",
                fontSize: "12px",
                margin: "12px 0",
                background: "rgba(34,197,94,0.04)",
                border: "1px solid rgba(34,197,94,0.1)",
                padding: "8px 12px",
                borderRadius: "8px",
              }}
            >
              📍 {formData.latitude?.toFixed(4)}, {formData.longitude?.toFixed(4)}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                height: "46px",
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.07)",
                color: "#A3ACBA",
                borderRadius: "12px",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)";
                e.currentTarget.style.color = "#E8EBF0";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)";
                e.currentTarget.style.color = "#A3ACBA";
              }}
            >
              Annuler
            </button>

            <button
              type="submit"
              style={{
                flex: 1,
                height: "46px",
                background: "linear-gradient(135deg, #3B66E0, #527BEE)",
                border: "none",
                color: "#ffffff",
                borderRadius: "12px",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(59,102,224,0.35)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              Créer l'Institut
            </button>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes modalPop {
          from { opacity:0; transform:scale(0.93) translateY(20px); }
          to   { opacity:1; transform:scale(1) translateY(0); }
        }
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(8px); }
          to   { opacity:1; transform:translateY(0); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

/* ══════════════════════════════════════════
   STYLES RÉUTILISABLES
══════════════════════════════════════════ */
const labelStyle = {
  display: "block",
  fontSize: "12px",
  fontWeight: 600,
  color: "#A3ACBA",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  marginBottom: "6px",
};

const inputStyle = {
  width: "100%",
  height: "42px",
  background: "#0E1116",
  border: "1px solid rgba(255,255,255,0.06)",
  padding: "0px 14px",
  borderRadius: "10px",
  color: "#E8EBF0",
  fontSize: "13px",
  outline: "none",
  transition: "all 0.2s",
  boxSizing: "border-box",
};

/* ══════════════════════════════════════════
   EDIT MODAL
══════════════════════════════════════════ */
const swalConfig = {
  background: "#0E1116",
  color: "#E8EBF0",
  confirmButtonColor: "#3B66E0",
  cancelButtonColor: "#1B212A",
};

const EditModal = ({ inst, onClose, onRefresh }) => {
  const [formData, setFormData] = useState({
    nom: inst.nom,
    ville: inst.ville,
    adresse: inst.adresse,
    effectif: inst.effectif,
    nbDepartements: inst.nbDepartements,
    nbSalles: inst.nbSalles,
    latitude: inst.latitude || null,
    longitude: inst.longitude || null,
  });
  const [logo, setLogo] = useState(null);
  const [geocoding, setGeocoding] = useState(false);

  const geocodeAddress = async (adresse, ville, nom = "") => {
    if (!ville) return;
    setGeocoding(true);

    const tryGeocode = async (query) => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
          { headers: { "Accept-Language": "fr" } }
        );
        const data = await res.json();
        return data.length > 0 ? data[0] : null;
      } catch {
        return null;
      }
    };

    // Cascade : adresse complète → adresse + ville → ville seule
    const attempts = [
      adresse ? `${adresse}, ${ville}, Tunisie` : null,
      adresse ? `${adresse.split(",")[0]}, ${ville}, Tunisie` : null, // garde juste le début de l'adresse
      `${ville}, Tunisie`,
    ].filter(Boolean);

    for (const query of attempts) {
      const result = await tryGeocode(query);
      if (result) {
        setFormData((prev) => ({
          ...prev,
          latitude: parseFloat(result.lat),
          longitude: parseFloat(result.lon),
        }));
        setGeocoding(false);
        return;
      }
    }

    setGeocoding(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = new FormData();
      Object.keys(formData).forEach((key) => data.append(key, formData[key]));
      if (logo) data.append("logo", logo);

      await axios.patch(`http://localhost:3000/instituts/${inst.id}`, data);

      await Swal.fire({
        ...swalConfig,
        title: "Modifié avec succès !",
        text: `Les informations de "${inst.nom}" ont été mises à jour.`,
        icon: "success",
        timer: 2000,
        timerProgressBar: true,
        showConfirmButton: false,
      });
      onRefresh();
      onClose();
    } catch (err) {
      console.error("Erreur modification", err);
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: "Impossible de modifier l'institut.",
        icon: "error",
      });
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.92)",
        backdropFilter: "blur(20px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "20px",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "520px",
          background: "#0E1116",
          border: "1px solid rgba(59,102,224,0.15)",
          borderRadius: "24px",
          overflow: "hidden",
          boxShadow: "0 60px 120px rgba(0,0,0,0.9), 0 0 0 1px rgba(59,102,224,0.05)",
          animation: "modalPop 0.4s cubic-bezier(0.16,1,0.3,1)",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        {/* HEADER */}
        <div
          style={{
            padding: "24px 28px 20px",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
            background: "linear-gradient(90deg, rgba(59,102,224,0.05), transparent)",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
              <div
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "#3B66E0",
                  boxShadow: "0 0 8px rgba(59,102,224,0.8)",
                }}
              />
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "#3B66E0",
                  textTransform: "uppercase",
                  letterSpacing: "1.5px",
                  fontFamily: "'IBM Plex Mono', monospace",
                }}
              >
                Modifier
              </span>
            </div>
            <h2
              style={{
                margin: 0,
                fontSize: "22px",
                fontWeight: 800,
                color: "#E8EBF0",
                letterSpacing: "-0.5px",
                lineHeight: 1,
              }}
            >
              {inst.nom}
            </h2>
            <p style={{ margin: "6px 0 0", fontSize: "13px", color: "#8590A0" }}>
              Modifiez les informations de l'établissement
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#8590A0",
              cursor: "pointer",
              fontSize: "20px",
              lineHeight: 1,
              padding: "4px",
              transition: "color 0.2s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = "#A3ACBA")}
            onMouseLeave={(e) => (e.currentTarget.style.color = "#8590A0")}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "24px 28px 28px" }}>
          {/* LOGO */}
          <label
            htmlFor="logo-edit-input"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              padding: "16px",
              marginBottom: "20px",
              background: "#1B212A",
              border: "1px solid rgba(255,255,255,0.05)",
              borderRadius: "14px",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#262D38";
              e.currentTarget.style.borderColor = "rgba(59,102,224,0.2)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#1B212A";
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.05)";
            }}
          >
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                background: "#0E1116",
                border: "1px solid rgba(255,255,255,0.07)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                flexShrink: 0,
              }}
            >
              {logo ? (
                <img
                  src={URL.createObjectURL(logo)}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : inst.logo ? (
                <img
                  src={`http://localhost:3000/uploads/logos/${inst.logo}`}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <School size={20} color="#8590A0" />
              )}
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: logo ? "#E8EBF0" : "#A3ACBA" }}>
                {logo ? logo.name : "Changer le logo"}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: "11px", color: "#8590A0" }}>
                PNG · JPG · SVG — max 2 Mo
              </p>
            </div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.5px",
                color: "#A3ACBA",
                padding: "6px 14px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.06)",
                borderRadius: "8px",
              }}
            >
              Parcourir
            </span>
            <input
              type="file"
              id="logo-edit-input"
              hidden
              onChange={(e) => setLogo(e.target.files[0])}
            />
          </label>

          {/* CHAMPS */}
          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Nom de l'institut</label>
            <input
              type="text"
              value={formData.nom}
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = "rgba(59,102,224,0.4)";
                e.target.style.background = "#1B212A";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,0.06)";
                e.target.style.background = "#0E1116";
              }}
              onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
            />
          </div>

          <div style={{ marginBottom: "14px" }}>
            <label style={labelStyle}>Adresse</label>
            <input
              type="text"
              value={formData.adresse}
              required
              style={inputStyle}
              onFocus={(e) => {
                e.target.style.borderColor = "rgba(59,102,224,0.4)";
                e.target.style.background = "#1B212A";
              }}
              onBlur={(e) => {
                e.target.style.borderColor = "rgba(255,255,255,0.06)";
                e.target.style.background = "#0E1116";
                geocodeAddress(e.target.value, formData.ville);
              }}
              onChange={(e) => setFormData({ ...formData, adresse: e.target.value })}
            />
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px",
              marginBottom: "20px",
            }}
          >
            <div>
              <label style={labelStyle}>Ville</label>
              <input
                type="text"
                value={formData.ville}
                required
                style={inputStyle}
                onFocus={(e) => {
                  e.target.style.borderColor = "rgba(59,102,224,0.4)";
                  e.target.style.background = "#1B212A";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "rgba(255,255,255,0.06)";
                  e.target.style.background = "#0E1116";
                  geocodeAddress(formData.adresse, e.target.value);
                }}
                onChange={(e) => setFormData({ ...formData, ville: e.target.value })}
              />
            </div>
            <div>
              <label style={labelStyle}>Capacité</label>
              <input
                type="number"
                value={formData.effectif}
                required
                style={inputStyle}
                onFocus={(e) => {
                  e.target.style.borderColor = "rgba(59,102,224,0.4)";
                  e.target.style.background = "#1B212A";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "rgba(255,255,255,0.06)";
                  e.target.style.background = "#0E1116";
                }}
                onChange={(e) => setFormData({ ...formData, effectif: e.target.value })}
              />
            </div>
          </div>

          {/* GÉOCODAGE */}
          {geocoding && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "#A3ACBA",
                fontSize: "12px",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  border: "2px solid #3B66E0",
                  borderTopColor: "transparent",
                  animation: "spin 0.8s linear infinite",
                }}
              />
              Localisation en cours...
            </div>
          )}

          {/* ACTIONS */}
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                height: "46px",
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.07)",
                color: "#A3ACBA",
                borderRadius: "12px",
                fontWeight: 600,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)";
                e.currentTarget.style.color = "#E8EBF0";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "rgba(255,255,255,0.07)";
                e.currentTarget.style.color = "#A3ACBA";
              }}
            >
              Annuler
            </button>
            <button
              type="submit"
              style={{
                flex: 1,
                height: "46px",
                background: "linear-gradient(135deg, #3B66E0, #527BEE)",
                border: "none",
                color: "#ffffff",
                borderRadius: "12px",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(59,102,224,0.35)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              Enregistrer
            </button>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes modalPop {
          from { opacity:0; transform:scale(0.93) translateY(20px); }
          to   { opacity:1; transform:scale(1) translateY(0); }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
};

export default GestionInstituts;