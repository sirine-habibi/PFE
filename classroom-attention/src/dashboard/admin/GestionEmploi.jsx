import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import {
  FaCalendarPlus, FaTrash, FaFilePdf, FaArrowLeft, FaSearch,
  FaUserTie, FaEdit, FaBook, FaUsers, FaCalendarAlt, FaClock,
  FaDoorOpen, FaBullseye, FaFileExcel, FaTimes, FaCog, FaCopy,
} from "react-icons/fa";
import "./GestionEmploi.css";
import * as XLSX from "xlsx";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const JOURS_FR = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

const TYPE_COLORS = {
  cours: "#6366f1",
  td: "#22c55e",
  tp: "#f97316",
  examen: "#ef4444",
  pause: "#64748b",
};

const SWAL_DARK = {
  background: "#1a1d2e",
  color: "#f1f5f9",
};

// ============================================================
// UTILITAIRES
// ============================================================
const generateCreneaux = (config, emploisEnseignant = []) => {
  const slotsArray = [];
  const [startH, startM] = config.heureDebutJournee.split(":").map(Number);
  const [endH, endM] = config.heureFinJournee.split(":").map(Number);
  const duree = config.dureeCreneauMinutes;

  let current = startH * 60 + startM;
  const end = endH * 60 + endM;

  while (current < end) {
    const h = Math.floor(current / 60).toString().padStart(2, "0");
    const m = (current % 60).toString().padStart(2, "0");
    slotsArray.push(`${h}:${m}`);
    current += duree;
  }

  emploisEnseignant.forEach((e) => {
    const debut = e.heureDebut.substring(0, 5);
    if (!slotsArray.includes(debut)) slotsArray.push(debut);
  });

  return slotsArray.sort();
};

const timeToMinutes = (t) => {
  const [h, m] = t.substring(0, 5).split(":").map(Number);
  return h * 60 + m;
};

const getCurrentDayFr = () => JOURS_FR[new Date().getDay()];

// ============================================================
// COMPOSANT IMPORT EXCEL (avec prévisualisation)
// ============================================================
const ImportEmploi = ({ onBack, onSuccess }) => {
  const [fileData, setFileData] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    setFileData([]);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const raw = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

        if (raw.length === 0) {
          Swal.fire({
            icon: "warning",
            title: "Fichier vide",
            text: "Aucune donnée détectée dans le fichier.",
            ...SWAL_DARK,
            confirmButtonColor: "#6366f1",
          });
          return;
        }

        const mapped = raw.map((row) => ({
          enseignantNom: row.Enseignant?.toString().trim() || "",
          salleNom: row.Salle?.toString().trim() || "",
          matiere: row.Matiere?.toString().trim() || "",
          type: row.Type?.toString().trim() || "Cours",
          jour: row.Jour?.toString().trim() || "",
          heureDebut: row.HeureDebut?.toString() || "",
          heureFin: row.HeureFin?.toString() || "",
          classeNom: row.Classe?.toString().trim() || "",
          institutId: Number(localStorage.getItem("institutId")),
        }));
        setFileData(mapped);
      } catch {
        Swal.fire({
          icon: "error",
          title: "Erreur de lecture",
          text: "Le fichier semble corrompu ou mal formaté.",
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
        });
      }
    };
    reader.readAsBinaryString(file);
  };

  const downloadTemplate = () => {
    const template = [
      {
        Enseignant: "Ahmed Ben Ali",
        Salle: "Salle A1",
        Matiere: "Algorithmique",
        Type: "Cours",
        Jour: "Lundi",
        HeureDebut: "08:00",
        HeureFin: "09:30",
        Classe: "L1-Info",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modele");
    XLSX.writeFile(wb, "Modele_Import_Emploi.xlsx");
  };

  const handleImport = async () => {
    const confirm = await Swal.fire({
      title: "Importer l'emploi du temps ?",
      html: "Les créneaux existants des enseignants présents dans ce fichier seront <b>remplacés</b>. Les autres enseignants ne seront pas affectés.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#6366f1",
      cancelButtonColor: "#1e2235",
      confirmButtonText: "Oui, importer",
      cancelButtonText: "Annuler",
      ...SWAL_DARK,
    });
    if (!confirm.isConfirmed) return;

    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(
        "http://localhost:3000/emploi/bulk",
        { items: fileData, institutId: Number(localStorage.getItem("institutId")) },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const { success, errors, supprimes } = res.data;

      if (errors?.length > 0) {
        Swal.fire({
          icon: "warning",
          title: "Import partiel",
          html: `🗑 ${supprimes} ancien(s) créneau(x) supprimé(s)<br/>✅ ${success} ligne(s) importée(s)<br/>⚠️ ${errors.length} erreur(s)<br/><br/>
               <small style="color:#94a3b8">${errors[0]}</small>`,
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
        });
      } else {
        Swal.fire({
          icon: "success",
          title: "Import réussi !",
          html: `🗑 ${supprimes} ancien(s) créneau(x) remplacé(s)<br/>✅ ${success} nouveau(x) créneau(x) importé(s).`,
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
        });
      }
      onSuccess();
    } catch {
      Swal.fire({
        icon: "error",
        title: "Erreur d'import",
        text: "Format invalide ou erreur serveur.",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gestion-page">
      <button className="btn-back" onClick={onBack}>
        <FaArrowLeft /> Retour
      </button>

      <div className="import-card">
        <div className="import-icon-box">
          <FaFileExcel size={32} />
        </div>
        <h3>Importer via Excel / CSV</h3>

        <button className="btn-template" onClick={downloadTemplate}>
          📥 Télécharger le modèle Excel
        </button>

        <label className="file-upload-label">
          Choisir un fichier
          <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} hidden />
        </label>
        {fileName && <p className="file-name-tag">📄 {fileName}</p>}

        {fileData.length > 0 && (
          <div className="preview-table-wrapper">
            <p className="preview-count">{fileData.length} ligne(s) détectée(s)</p>
            <table className="preview-table">
              <thead>
                <tr>
                  <th>Enseignant</th>
                  <th>Matière</th>
                  <th>Jour</th>
                  <th>Horaire</th>
                  <th>Salle</th>
                  <th>Classe</th>
                </tr>
              </thead>
              <tbody>
                {fileData.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    <td className={!row.enseignantNom ? "cell-error" : ""}>
                      {row.enseignantNom || "❌ manquant"}
                    </td>
                    <td className={!row.matiere ? "cell-error" : ""}>
                      {row.matiere || "❌ manquant"}
                    </td>
                    <td className={!row.jour ? "cell-error" : ""}>
                      {row.jour || "❌ manquant"}
                    </td>
                    <td>{row.heureDebut} - {row.heureFin}</td>
                    <td>{row.salleNom || "-"}</td>
                    <td>{row.classeNom || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {fileData.length > 5 && (
              <p className="preview-more">+ {fileData.length - 5} autre(s) ligne(s)...</p>
            )}
          </div>
        )}

        {fileData.length > 0 && (
          <button className="btn-save-import" onClick={handleImport} disabled={loading}>
            {loading ? "Importation..." : `Confirmer l'import de ${fileData.length} lignes`}
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================
const GestionEmploi = () => {
  const [emplois, setEmplois] = useState([]);
  const [salles, setSalles] = useState([]);
  const [enseignants, setEnseignants] = useState([]);
  const [classes, setClasses] = useState([]);
  const [config, setConfig] = useState({
    heureDebutJournee: "08:00",
    heureFinJournee: "18:00",
    heureDebutPause: "12:00",
    heureFinPause: "14:00",
    dureeCreneauMinutes: 90,
  });
  const [enseignantSelectionne, setEnseignantSelectionne] = useState(null);
  const [vue, setVue] = useState("liste");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [joursOff, setJoursOff] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previousMatiere, setPreviousMatiere] = useState("");
  const [previousType, setPreviousType] = useState("Cours");

  const token = localStorage.getItem("token");
  const institutId = localStorage.getItem("institutId");
  const headers = { Authorization: `Bearer ${token}` };
  const currentDay = getCurrentDayFr();
  const [institutInfo, setInstitutInfo] = useState(null);
  const [formData, setFormData] = useState({
    id: null,
    enseignantId: "",
    salleId: "",
    matiere: "",
    type: "Cours",
    jour: "Lundi",
    heureDebut: "",
    heureFin: "",
    classeId: "",
    isPause: false,
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    fetchData();
    fetchConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const fetchInstitutInfo = async () => {
      try {
        const res = await axios.get(`http://localhost:3000/instituts/${institutId}`, { headers });
        setInstitutInfo(res.data);
      } catch (err) {
        console.error("Erreur chargement institut", err);
      }
    };
    fetchInstitutInfo();
    // eslint-disable-next-line
  }, []);
  const fetchConfig = async () => {
    try {
      const res = await axios.get(
        `http://localhost:3000/instituts/${institutId}/config-horaires`,
        { headers },
      );
      setConfig(res.data);
    } catch (err) {
      console.error("Erreur config horaires");
    }
  };

  const fetchData = async () => {
    setPageLoading(true);
    try {
      const [resEmploi, resSalles, resUsers, resClasses] = await Promise.all([
        axios.get(`http://localhost:3000/emploi/institut/${institutId}`, { headers }),
        axios.get(`http://localhost:3000/salles/institut/${institutId}`, { headers }),
        axios.get(`http://localhost:3000/users/enseignants/institut/${institutId}`, { headers }),
        axios.get(`http://localhost:3000/classes/institut/${institutId}`, { headers }),
      ]);
      setEmplois(resEmploi.data);
      setSalles(resSalles.data);
      setEnseignants(resUsers.data);
      setClasses(resClasses.data);
    } catch (err) {
      console.error("Erreur chargement", err);
      Swal.fire({
        icon: "error",
        title: "Erreur de chargement",
        text: "Impossible de charger les données.",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    } finally {
      setPageLoading(false);
    }
  };

  const emploisEnseignant = useMemo(() => {
    return enseignantSelectionne
      ? emplois.filter((e) => e.enseignant?.id === enseignantSelectionne.id)
      : [];
  }, [emplois, enseignantSelectionne]);

  const creneaux = useMemo(() => {
    return generateCreneaux(config, emploisEnseignant);
  }, [config, emploisEnseignant]);

  const enseignantsFiltrés = useMemo(() => {
    const term = debouncedSearch.toLowerCase();
    if (!term) return enseignants;

    return enseignants.filter((ens) => {
      const nomMatch = `${ens.nom} ${ens.prenom} ${ens.username || ""}`
        .toLowerCase()
        .includes(term);

      const matieresEns = emplois
        .filter((e) => e.enseignant?.id === ens.id)
        .map((e) => e.matiere?.toLowerCase() || "")
        .join(" ");

      return nomMatch || matieresEns.includes(term);
    });
  }, [enseignants, debouncedSearch, emplois]);

  const resetForm = () => {
    setFormData({
      id: null, enseignantId: "", salleId: "", matiere: "",
      type: "Cours", jour: "Lundi", heureDebut: "", heureFin: "",
      classeId: "", isPause: false,
    });
    setIsModalOpen(false);
  };

  const openAddModal = (jour = "Lundi", heureDebut = "") => {
    resetForm();
    const defaultClasseId = classes.length > 0 ? classes[0].id : "";
    setFormData((prev) => ({
      ...prev,
      enseignantId: enseignantSelectionne?.id || "",
      jour,
      heureDebut,
      heureFin: heureDebut ? addMinutes(heureDebut, config.dureeCreneauMinutes) : "",
      classeId: defaultClasseId,
    }));
    setIsModalOpen(true);
  };

  const addMinutes = (time, minutes) => {
    const [h, m] = time.split(":").map(Number);
    const total = h * 60 + m + minutes;
    return `${Math.floor(total / 60).toString().padStart(2, "0")}:${(total % 60)
      .toString()
      .padStart(2, "0")}`;
  };

  const checkConflicts = () => {
    const debutMin = timeToMinutes(formData.heureDebut);
    const finMin = timeToMinutes(formData.heureFin);

    if (finMin <= debutMin) {
      return "L'heure de fin doit être après l'heure de début.";
    }

    const conflits = emplois.filter((e) => {
      if (formData.id && e.id === formData.id) return false;
      if (e.jour !== formData.jour) return false;

      const eDebut = timeToMinutes(e.heureDebut);
      const eFin = timeToMinutes(e.heureFin);
      const overlap = debutMin < eFin && finMin > eDebut;
      if (!overlap) return false;

      if (e.enseignant?.id === Number(formData.enseignantId)) return true;
      if (!formData.isPause && formData.salleId && e.salle?.id === Number(formData.salleId)) return true;
      if (!formData.isPause && formData.classeId && e.classe?.id === Number(formData.classeId)) return true;

      return false;
    });

    if (conflits.length > 0) {
      const c = conflits[0];
      if (c.enseignant?.id === Number(formData.enseignantId)) {
        return `⚠️ Cet enseignant a déjà "${c.matiere}" à cet horaire (${c.heureDebut.substring(0, 5)}-${c.heureFin.substring(0, 5)}).`;
      }
      if (c.salle?.id === Number(formData.salleId)) {
        return `⚠️ La salle "${c.salle?.nom}" est déjà occupée à cet horaire.`;
      }
      if (c.classe?.id === Number(formData.classeId)) {
        return `⚠️ La classe "${c.classe?.nom}" a déjà cours à cet horaire.`;
      }
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const conflictError = checkConflicts();
    if (conflictError) {
      Swal.fire({
        icon: "warning",
        title: "Conflit détecté",
        text: conflictError,
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
      return;
    }

    setSaving(true);

    const cleanData = {
      matiere: formData.isPause ? "PAUSE" : formData.matiere,
      type: formData.isPause ? "Pause" : formData.type,
      jour: formData.jour,
      heureDebut: formData.heureDebut,
      heureFin: formData.heureFin,
      salleId: formData.isPause ? null : Number(formData.salleId) || null,
      classeId: formData.isPause ? null : Number(formData.classeId) || null,
      enseignantId: Number(formData.enseignantId),
      ...(!formData.id && { institutId: Number(institutId) }),
    };

    try {
      if (formData.id) {
        await axios.put(`http://localhost:3000/emploi/${formData.id}`, cleanData, { headers });
      } else {
        await axios.post("http://localhost:3000/emploi", cleanData, { headers });
      }
      fetchData();
      resetForm();
      Swal.fire({
        icon: "success",
        title: formData.id ? "Créneau modifié !" : "Créneau créé !",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        icon: "error",
        title: "Erreur",
        text: err.response?.data?.message || "Une erreur est survenue.",
        ...SWAL_DARK,
        confirmButtonColor: "#6366f1",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Supprimer ce créneau ?",
      text: "Cette action est irréversible.",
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
        await axios.delete(`http://localhost:3000/emploi/${id}`, { headers });
        fetchData();
        Swal.fire({
          icon: "success",
          title: "Supprimé !",
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
          timer: 1200,
          showConfirmButton: false,
        });
      } catch (err) {
        Swal.fire({
          icon: "error",
          title: "Erreur",
          text: "Impossible de supprimer ce créneau.",
          ...SWAL_DARK,
          confirmButtonColor: "#6366f1",
        });
      }
    }
  };

  const handleEdit = (cours) => {
    setFormData({
      id: cours.id,
      enseignantId: cours.enseignant?.id || "",
      salleId: cours.salle?.id || "",
      matiere: cours.matiere,
      type: cours.type || "Cours",
      jour: cours.jour,
      heureDebut: cours.heureDebut.substring(0, 5),
      heureFin: cours.heureFin.substring(0, 5),
      classeId: cours.classe?.id || cours.classeId || "",
      isPause: cours.type?.toLowerCase() === "pause",
    });
    setIsModalOpen(true);
  };

  const handleDuplicate = (cours) => {
    setFormData({
      id: null,
      enseignantId: cours.enseignant?.id || "",
      salleId: cours.salle?.id || "",
      matiere: cours.matiere,
      type: cours.type,
      jour: "Lundi",
      heureDebut: cours.heureDebut.substring(0, 5),
      heureFin: cours.heureFin.substring(0, 5),
      classeId: cours.classe?.id || "",
      isPause: false,
    });
    setIsModalOpen(true);
  };

  const saveConfig = async () => {
    const debutJ = timeToMinutes(config.heureDebutJournee);
    const finJ = timeToMinutes(config.heureFinJournee);
    const debutP = timeToMinutes(config.heureDebutPause);
    const finP = timeToMinutes(config.heureFinPause);

    if (finJ <= debutJ) {
      Swal.fire({
        icon: "warning", title: "Horaires invalides",
        text: "L'heure de fin de journée doit être après le début.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }
    if (finP <= debutP) {
      Swal.fire({
        icon: "warning", title: "Pause invalide",
        text: "L'heure de fin de pause doit être après le début.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }
    if (debutP < debutJ || finP > finJ) {
      Swal.fire({
        icon: "warning", title: "Pause hors journée",
        text: "La pause doit être comprise dans la journée de travail.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
      return;
    }

    try {
      await axios.patch(
        `http://localhost:3000/instituts/${institutId}/config-horaires`,
        config, { headers },
      );
      setIsConfigOpen(false);
      fetchConfig();
      Swal.fire({
        icon: "success", title: "Configuration sauvegardée !",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
        timer: 1500, showConfirmButton: false,
      });
    } catch {
      Swal.fire({
        icon: "error", title: "Erreur", text: "Sauvegarde impossible.",
        ...SWAL_DARK, confirmButtonColor: "#6366f1",
      });
    }
  };

  const getCoursForSlot = (enseignantId, jour, slotTime) => {
    return emplois.find((e) => {
      if (e.enseignant?.id !== enseignantId) return false;
      if (e.jour !== jour) return false;
      const slotMin = timeToMinutes(slotTime);
      const debutMin = timeToMinutes(e.heureDebut);
      const finMin = timeToMinutes(e.heureFin);
      return slotMin >= debutMin && slotMin < finMin;
    });
  };

  const isStartOfCours = (enseignantId, jour, slotTime) => {
    return emplois.some((e) => {
      if (e.enseignant?.id !== enseignantId) return false;
      if (e.jour !== jour) return false;
      return e.heureDebut.substring(0, 5) === slotTime;
    });
  };

  const getCoursHeight = (cours) => {
    const debutMin = timeToMinutes(cours.heureDebut);
    const finMin = timeToMinutes(cours.heureFin);
    let count = 0;
    for (const slot of creneaux) {
      const slotMin = timeToMinutes(slot);
      if (slotMin >= debutMin && slotMin < finMin) count++;
    }
    return Math.max(1, count);
  };

  const isPauseDejeimer = (slotTime) => {
    const slotMin = timeToMinutes(slotTime);
    const pauseDebut = timeToMinutes(config.heureDebutPause);
    const pauseFin = timeToMinutes(config.heureFinPause);
    return slotMin >= pauseDebut && slotMin < pauseFin;
  };

  const buildOccupiedCells = () => {
    const occupied = {};
    const joursVisibles = JOURS.filter((j) => !joursOff.includes(j));

    joursVisibles.forEach((jour) => {
      creneaux.forEach((slot) => {
        const cours = getCoursForSlot(enseignantSelectionne?.id, jour, slot);
        const isStart = isStartOfCours(enseignantSelectionne?.id, jour, slot);

        if (cours && isStart) {
          const height = getCoursHeight(cours);
          for (let i = 1; i < height; i++) {
            const nextSlot = creneaux[creneaux.indexOf(slot) + i];
            if (nextSlot) occupied[`${jour}-${nextSlot}`] = true;
          }
        }
      });
    });
    return occupied;
  };

  const occupiedCells = useMemo(() => {
    return enseignantSelectionne ? buildOccupiedCells() : {};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enseignantSelectionne, joursOff, creneaux, emplois]);

  const handlePauseToggle = (checked) => {
    if (checked) {
      setPreviousMatiere(formData.matiere);
      setPreviousType(formData.type);
    }
    setFormData({
      ...formData,
      isPause: checked,
      matiere: checked ? "PAUSE" : previousMatiere,
      type: checked ? "Pause" : previousType,
      salleId: checked ? "" : formData.salleId,
      classeId: checked ? "" : formData.classeId,
    });
  };

  if (pageLoading) {
    return (
      <div className="gestion-page">
        <div className="loading-container">
          <div className="loading-spinner-big" />
          <p>Chargement de l'emploi du temps...</p>
        </div>
      </div>
    );
  }

  if (vue === "import") {
    return (
      <ImportEmploi
        onBack={() => setVue("liste")}
        onSuccess={() => { fetchData(); setVue("liste"); }}
      />
    );
  }

  return (
    <div className="gestion-page">

      {/* ── STATISTIQUES RAPIDES (vue liste seulement) ── */}
      {vue === "liste" && (
        <div className="emp-stats-row">
          <div className="emp-stat-mini">
            <div className="emp-stat-top-line" />
            <div className="emp-stat-icon">
              <FaUserTie />
            </div>
            <div>
              <div className="emp-stat-value">{enseignants.length}</div>
              <div className="emp-stat-label">Enseignants</div>
            </div>
          </div>
          <div className="emp-stat-mini">
            <div className="emp-stat-top-line success" />
            <div className="emp-stat-icon success">
              <FaCalendarAlt />
            </div>
            <div>
              <div className="emp-stat-value">{emplois.length}</div>
              <div className="emp-stat-label">Séances totales</div>
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="header-flex">
        {vue === "calendrier" ? (
          <button
            className="btn-back"
            onClick={() => { setVue("liste"); setEnseignantSelectionne(null); }}
          >
            <FaArrowLeft /> Retour
          </button>
        ) : (
          <div className="search-wrapper">
            <FaSearch className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Rechercher enseignant ou matière..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="search-clear-btn" onClick={() => setSearchTerm("")}>
                <FaTimes />
              </button>
            )}
          </div>
        )}

        <div className="action-buttons-group">
          <button className="export-btn" onClick={() => setIsConfigOpen(true)}>
            <FaCog /> <span>Horaires</span>
          </button>
          {vue === "liste" && (
            <button className="export-btn excel" onClick={() => setVue("import")}>
              <FaFileExcel /> <span>Importer Excel</span>
            </button>
          )}
          {vue === "calendrier" && (
            <button className="export-btn pdf" onClick={() => window.print()}>
              <FaFilePdf /> <span>Imprimer PDF</span>
            </button>
          )}
          <button className="add-primary-btn" onClick={() => openAddModal()}>
            <FaCalendarPlus /> <span>Nouveau Créneau</span>
          </button>
        </div>
      </div>

      {/* VUE LISTE ENSEIGNANTS */}
      {vue === "liste" && (
        <>
          {enseignantsFiltrés.length === 0 ? (
            <div className="empty-state-inner empty-state-card">
              <FaUserTie className="empty-icon" />
              <p>
                {debouncedSearch
                  ? `Aucun résultat pour "${debouncedSearch}"`
                  : "Aucun enseignant enregistré"}
              </p>
            </div>
          ) : (
            <div className="prof-grid">
              {enseignantsFiltrés.map((ens) => (
                <div
                  key={ens.id}
                  className="prof-card"
                  onClick={() => { setEnseignantSelectionne(ens); setVue("calendrier"); }}
                >
                  <div className="ens-avatar">
                    <FaUserTie size={20} />
                  </div>
                  <div className="ens-info">
                    <div className="ens-name">{ens.prenom} {ens.nom}</div>
                    <div className="ens-badge">
                      {emplois.filter((e) => e.enseignant?.id === ens.id).length} séance(s)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* VUE CALENDRIER */}
      {vue === "calendrier" && enseignantSelectionne && (
        <div className="calendrier-wrapper">
          <div className="print-header">
            <div className="print-header-left">
              {institutInfo?.logo ? (
                <img
                  src={`http://localhost:3000/uploads/logos/${institutInfo.logo}`}
                  alt="logo"
                  className="print-logo-img"
                />
              ) : (
                <div className="print-logo">SC</div>
              )}
              <div>
                <div className="print-title">{institutInfo?.nom || "SmartClass"}</div>
                <div className="print-subtitle">Emploi du temps — Enseignant</div>
              </div>
            </div>
            <div className="print-header-right">
              <div className="print-teacher">{enseignantSelectionne.prenom} {enseignantSelectionne.nom}</div>
              <div className="print-date">Généré le {new Date().toLocaleDateString("fr-FR")}</div>
            </div>
          </div>


          <div className="calendrier-title">
            <FaUserTie /> {enseignantSelectionne.prenom} {enseignantSelectionne.nom}
            <span className="calendrier-subtitle">
              {emplois.filter((e) => e.enseignant?.id === enseignantSelectionne.id).length} séance(s)
            </span>
          </div>

          <div className="legend-bar">
            {Object.entries(TYPE_COLORS).map(([type, color]) => (
              type !== "pause" && (
                <div key={type} className="legend-item">
                  <span className="legend-dot" style={{ background: color }} />
                  <span>{type.toUpperCase()}</span>
                </div>
              )
            ))}
          </div>

          <div className="jours-off-bar">
            <span className="jours-off-label">Jours off :</span>
            {JOURS.map((j) => (
              <button
                key={j}
                className={`jour-off-btn ${joursOff.includes(j) ? "active" : ""}`}
                onClick={() =>
                  setJoursOff((prev) =>
                    prev.includes(j) ? prev.filter((x) => x !== j) : [...prev, j],
                  )
                }
              >
                {j}
              </button>
            ))}
          </div>

          <div className="calendrier-scroll">
            <table className="calendrier-table">
              <thead>
                <tr>
                  <th className="time-col">Heure</th>
                  {JOURS.filter((j) => !joursOff.includes(j)).map((jour) => (
                    <th
                      key={jour}
                      className={`jour-col ${jour === currentDay ? "today-column" : ""}`}
                    >
                      {jour}
                      {jour === currentDay && <span className="today-dot" />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {creneaux.map((slot) => {
                  const isPause = isPauseDejeimer(slot);
                  const joursVisibles = JOURS.filter((j) => !joursOff.includes(j));

                  return (
                    <tr key={slot} className={isPause ? "pause-dejeuner" : ""}>
                      <td className="time-cell">{slot}</td>
                      {joursVisibles.map((jour) => {
                        if (occupiedCells[`${jour}-${slot}`]) return null;

                        if (isPause) {
                          return (
                            <td key={jour} className="pause-cell">
                              {jour === joursVisibles[0] && (
                                <span className="pause-label">🍽 Pause déjeuner</span>
                              )}
                            </td>
                          );
                        }

                        const cours = getCoursForSlot(enseignantSelectionne.id, jour, slot);
                        const isStart = isStartOfCours(enseignantSelectionne.id, jour, slot);

                        if (cours && isStart) {
                          const height = getCoursHeight(cours);
                          const color = TYPE_COLORS[cours.type?.toLowerCase()] || TYPE_COLORS.cours;

                          return (
                            <td key={jour} className="cours-cell" rowSpan={height}>
                              <div
                                className="cours-bloc"
                                style={{ borderLeft: `4px solid ${color}`, background: `${color}15` }}
                              >
                                <div className="cours-type-badge" style={{ background: color }}>
                                  {cours.type}
                                </div>
                                <div className="cours-matiere">{cours.matiere}</div>
                                {cours.type?.toLowerCase() !== "pause" && (
                                  <div className="cours-details">
                                    <span><FaDoorOpen size={10} /> {cours.salle?.nom || "—"}</span>
                                    <span><FaUsers size={10} /> {cours.classe?.nom || "—"}</span>
                                  </div>
                                )}
                                <div className="cours-time">
                                  {cours.heureDebut.substring(0, 5)} - {cours.heureFin.substring(0, 5)}
                                </div>
                                <div className="cours-actions">
                                  <button
                                    onClick={() => handleEdit(cours)}
                                    className="btn-cours-action edit"
                                    title="Modifier"
                                  >
                                    <FaEdit size={10} />
                                  </button>
                                  <button
                                    onClick={() => handleDuplicate(cours)}
                                    className="btn-cours-action duplicate"
                                    title="Dupliquer"
                                  >
                                    <FaCopy size={9} />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(cours.id)}
                                    className="btn-cours-action delete"
                                    title="Supprimer"
                                  >
                                    <FaTrash size={10} />
                                  </button>
                                </div>
                              </div>
                            </td>
                          );
                        }

                        if (cours && !isStart) return null;

                        return (
                          <td
                            key={jour}
                            className="empty-cell"
                            onClick={() => openAddModal(jour, slot)}
                            title="Cliquer pour ajouter"
                          >
                            <span className="add-hint">+</span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODALE CONFIG HORAIRES */}
      {isConfigOpen && (
        <div className="modal-overlay" onClick={() => setIsConfigOpen(false)}>
          <div className="modal-content glass-effect" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                <FaCog className="modal-title-icon" />
                <h3>Configuration des horaires</h3>
              </div>
              <button className="modal-close-btn" onClick={() => setIsConfigOpen(false)}>
                <FaTimes />
              </button>
            </div>
            <div className="modal-form">
              {[
                { label: "Début journée", key: "heureDebutJournee" },
                { label: "Fin journée", key: "heureFinJournee" },
                { label: "Début pause déjeuner", key: "heureDebutPause" },
                { label: "Fin pause déjeuner", key: "heureFinPause" },
              ].map(({ label, key }) => (
                <div key={key} className="input-field-container">
                  <label>{label}</label>
                  <div className="input-icon-box">
                    <FaClock className="inner-icon" />
                    <input
                      type="time"
                      value={config[key]}
                      onChange={(e) => setConfig({ ...config, [key]: e.target.value })}
                    />
                  </div>
                </div>
              ))}
              <div className="input-field-container">
                <label>Durée d'un créneau (minutes)</label>
                <div className="input-icon-box">
                  <FaClock className="inner-icon" />
                  <select
                    value={config.dureeCreneauMinutes}
                    onChange={(e) =>
                      setConfig({ ...config, dureeCreneauMinutes: Number(e.target.value) })
                    }
                  >
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1h00</option>
                    <option value={90}>1h30</option>
                    <option value={120}>2h00</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-form-actions">
              <button className="btn-secondary" onClick={() => setIsConfigOpen(false)}>Annuler</button>
              <button className="btn-primary" onClick={saveConfig}>Sauvegarder</button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE AJOUT/MODIFICATION CRÉNEAU */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={resetForm}>
          <div className="modal-content glass-effect" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrapper">
                {formData.id ? <FaEdit className="modal-title-icon" /> : <FaCalendarPlus className="modal-title-icon" />}
                <h3>{formData.id ? "Modifier Créneau" : "Nouveau Créneau"}</h3>
              </div>
              <button className="modal-close-btn" onClick={resetForm}><FaTimes /></button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              <div className="pause-row">
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={formData.isPause}
                    onChange={(e) => handlePauseToggle(e.target.checked)}
                  />
                  <span className="pause-label-text">Marquer comme Pause</span>
                </label>
              </div>

              <div className="form-group-row">
                <div className="input-field-container">
                  <label><FaUserTie /> Enseignant *</label>
                  <div className="input-icon-box no-icon-padding">
                    <select
                      value={formData.enseignantId}
                      onChange={(e) => setFormData({ ...formData, enseignantId: e.target.value })}
                      required
                    >
                      <option value="" disabled hidden>Choisir...</option>
                      {enseignants.map((ens) => (
                        <option key={ens.id} value={ens.id}>{ens.prenom} {ens.nom}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {!formData.isPause && (
                  <div className="input-field-container">
                    <label><FaDoorOpen /> Salle</label>
                    <div className="input-icon-box no-icon-padding">
                      <select
                        value={formData.salleId}
                        onChange={(e) => setFormData({ ...formData, salleId: e.target.value })}
                      >
                        <option value="">Choisir...</option>
                        {salles.map((s) => (
                          <option key={s.id} value={s.id}>{s.nom}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {!formData.isPause && (
                <div className="form-group-row">
                  <div className="input-field-container">
                    <label><FaBook /> Matière *</label>
                    <div className="input-icon-box no-icon-padding">
                      <input
                        type="text"
                        placeholder="Ex: Algorithmique"
                        value={formData.matiere}
                        onChange={(e) => setFormData({ ...formData, matiere: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="input-field-container">
                    <label><FaBullseye /> Type</label>
                    <div className="input-icon-box no-icon-padding">
                      <select
                        value={formData.type}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                      >
                        <option value="Cours">Cours</option>
                        <option value="TD">TD</option>
                        <option value="TP">TP</option>
                        <option value="Examen">Examen</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {!formData.isPause && (
                <div className="input-field-container">
                  <label><FaUsers /> Classe *</label>
                  <div className="input-icon-box no-icon-padding">
                    <select
                      value={formData.classeId}
                      onChange={(e) => setFormData({ ...formData, classeId: e.target.value })}
                      required
                    >
                      <option value="">Choisir une classe</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.nom}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="form-group-row">
                <div className="input-field-container">
                  <label><FaCalendarAlt /> Jour</label>
                  <div className="input-icon-box no-icon-padding">
                    <select
                      value={formData.jour}
                      onChange={(e) => setFormData({ ...formData, jour: e.target.value })}
                    >
                      {JOURS.map((j) => <option key={j} value={j}>{j}</option>)}
                    </select>
                  </div>
                </div>
                <div className="input-field-container">
                  <label><FaClock /> Heure Début *</label>
                  <div className="input-icon-box no-icon-padding">
                    <input
                      type="time"
                      value={formData.heureDebut}
                      onChange={(e) => setFormData({ ...formData, heureDebut: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="input-field-container">
                <label><FaClock /> Heure Fin *</label>
                <div className="input-icon-box no-icon-padding">
                  <input
                    type="time"
                    value={formData.heureFin}
                    onChange={(e) => setFormData({ ...formData, heureFin: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="modal-form-actions">
                <button type="button" className="btn-secondary" onClick={resetForm} disabled={saving}>
                  Annuler
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GestionEmploi;