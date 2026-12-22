import React, { useState, useEffect, useMemo } from "react";
import {
    FaCalendarPlus, FaTrash, FaArrowLeft, FaUserTie, FaEdit,
    FaBook, FaUsers, FaCalendarAlt, FaClock, FaDoorOpen, FaFilePdf, FaBullseye, FaTimes, FaFileExcel, FaCog, FaDownload,
    FaFolderOpen, FaFileAlt, FaUtensils, FaLightbulb,
} from "react-icons/fa";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import "./GestionEmploiResponsable.css";


const API_URL = "http://localhost:3000";
const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const TYPE_COLORS = { cours: "#3B66E0", td: "#8AA8FF", tp: "#A3ACBA", examen: "#E8EBF0", pause: "#5A6372" };


const timeToMinutes = (t) => {
    const [h, m] = t.substring(0, 5).split(":").map(Number);
    return h * 60 + m;
};


const addMinutes = (time, minutes) => {
    const [h, m] = time.split(":").map(Number);
    const total = h * 60 + m + minutes;
    return `${Math.floor(total / 60).toString().padStart(2, "0")}:${(total % 60).toString().padStart(2, "0")}`;
};


const generateCreneaux = (config, emploisEnseignant = []) => {
    const slots = [];
    const [startH, startM] = config.heureDebutJournee.split(":").map(Number);
    const [endH, endM] = config.heureFinJournee.split(":").map(Number);
    let current = startH * 60 + startM;
    const end = endH * 60 + endM;
    while (current < end) {
        const h = Math.floor(current / 60).toString().padStart(2, "0");
        const m = (current % 60).toString().padStart(2, "0");
        slots.push(`${h}:${m}`);
        current += config.dureeCreneauMinutes;
    }


    emploisEnseignant.forEach((e) => {
        const debut = e.heureDebut.substring(0, 5);
        if (!slots.includes(debut)) slots.push(debut);
    });


    return slots.sort();
};


function GestionEmploiResponsable() {
    const [emplois, setEmplois] = useState([]);
    const [salles, setSalles] = useState([]);
    const [enseignants, setEnseignants] = useState([]);
    const [classes, setClasses] = useState([]);
    const [config, setConfig] = useState({
        heureDebutJournee: "08:00", heureFinJournee: "18:00",
        heureDebutPause: "12:00", heureFinPause: "14:00", dureeCreneauMinutes: 90,
    });
    const [enseignantSelectionne, setEnseignantSelectionne] = useState(null);
    const [vue, setVue] = useState("liste");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
    const [saving, setSaving] = useState(false);


    const token = localStorage.getItem("token");
    const institutId = localStorage.getItem("institutId");
    const headers = { Authorization: `Bearer ${token}` };


    const swalTheme = {
        background: "#151A21",
        color: "#E8EBF0",
        confirmButtonColor: "#3B66E0",
    };


    const [formData, setFormData] = useState({
        id: null, enseignantId: "", salleId: "", matiere: "", type: "Cours",
        jour: "Lundi", heureDebut: "", heureFin: "", classeId: "", isPause: false,
    });
    const [vueImport, setVueImport] = useState(false);
    const [fileData, setFileData] = useState([]);
    const [fileName, setFileName] = useState("");
    const [importing, setImporting] = useState(false);
    const [isConfigOpen, setIsConfigOpen] = useState(false);
    const [institutInfo, setInstitutInfo] = useState(null);
    useEffect(() => {
        fetchData();
        fetchConfig();
        // eslint-disable-next-line
    }, []);


    const fetchConfig = async () => {
        try {
            const res = await fetch(`${API_URL}/instituts/${institutId}/config-horaires`, { headers });
            const data = await res.json();
            setConfig(data);
        } catch (err) {
            console.error("Erreur config horaires", err);
        }
    };


    const fetchData = async () => {
        setPageLoading(true);
        try {
            const [resEmploi, resSalles, resEns, resClasses] = await Promise.all([
                fetch(`${API_URL}/responsable/emploi`, { headers }),
                fetch(`${API_URL}/responsable/salles`, { headers }),
                fetch(`${API_URL}/responsable/enseignants`, { headers }),
                fetch(`${API_URL}/responsable/classes`, { headers }),
            ]);
            setEmplois(await resEmploi.json());
            setSalles(await resSalles.json());
            setEnseignants(await resEns.json());
            setClasses(await resClasses.json());
        } catch (err) {
            console.error("Erreur chargement", err);
            Swal.fire({ ...swalTheme, icon: "error", title: "Erreur de chargement" });
        } finally {
            setPageLoading(false);
        }
    };


    const emploisEnseignant = useMemo(() => {
        return enseignantSelectionne ? emplois.filter((e) => e.enseignant?.id === enseignantSelectionne.id) : [];
    }, [emplois, enseignantSelectionne]);


    const creneaux = useMemo(() => generateCreneaux(config, emploisEnseignant), [config, emploisEnseignant]);


    const resetForm = () => {
        setFormData({ id: null, enseignantId: "", salleId: "", matiere: "", type: "Cours", jour: "Lundi", heureDebut: "", heureFin: "", classeId: "", isPause: false });
        setIsModalOpen(false);
    };


    const openAddModal = (jour = "Lundi", heureDebut = "") => {
        resetForm();
        setFormData((prev) => ({
            ...prev,
            enseignantId: enseignantSelectionne?.id || "",
            jour,
            heureDebut,
            heureFin: heureDebut ? addMinutes(heureDebut, config.dureeCreneauMinutes) : "",
            classeId: classes.length > 0 ? classes[0].id : "",
        }));
        setIsModalOpen(true);
    };


    const handleSubmit = async (e) => {
        e.preventDefault();
        if (saving) return;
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
        };


        try {
            const url = formData.id ? `${API_URL}/responsable/emploi/${formData.id}` : `${API_URL}/responsable/emploi`;
            const method = formData.id ? "PUT" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json", ...headers },
                body: JSON.stringify(cleanData),
            });


            if (res.ok) {
                fetchData();
                resetForm();
                Swal.fire({ ...swalTheme, icon: "success", title: formData.id ? "Créneau modifié !" : "Créneau créé !", timer: 1500, showConfirmButton: false });
            } else {
                const err = await res.json();
                Swal.fire({ ...swalTheme, icon: "error", title: "Erreur", text: err.message || "Une erreur est survenue." });
            }
        } catch {
            Swal.fire({ ...swalTheme, icon: "error", title: "Erreur réseau" });
        } finally {
            setSaving(false);
        }
    };
    useEffect(() => {
        const fetchInstitutInfo = async () => {
            try {
                const res = await fetch(`${API_URL}/instituts/${institutId}`, { headers });
                const data = await res.json();
                setInstitutInfo(data);
            } catch (err) {
                console.error("Erreur chargement institut", err);
            }
        };
        fetchInstitutInfo();
        // eslint-disable-next-line
    }, []);
    const handleDelete = async (id) => {
        const result = await Swal.fire({
            ...swalTheme,
            title: "Supprimer ce créneau ?",
            text: "Cette action est irréversible.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#F26B63",
            cancelButtonColor: "#303947",
            confirmButtonText: "Oui, supprimer",
            cancelButtonText: "Annuler",
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_URL}/responsable/emploi/${id}`, { method: "DELETE", headers });
                if (res.ok) {
                    fetchData();
                    Swal.fire({ ...swalTheme, icon: "success", title: "Supprimé !", timer: 1200, showConfirmButton: false });
                } else {
                    const err = await res.json();
                    Swal.fire({ ...swalTheme, icon: "error", title: "Erreur", text: err.message || "Suppression impossible." });
                }
            } catch {
                Swal.fire({ ...swalTheme, icon: "error", title: "Erreur réseau" });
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


    const getCoursForSlot = (enseignantId, jour, slotTime) => {
        return emplois.find((e) => {
            if (e.enseignant?.id !== enseignantId || e.jour !== jour) return false;
            const slotMin = timeToMinutes(slotTime);
            return slotMin >= timeToMinutes(e.heureDebut) && slotMin < timeToMinutes(e.heureFin);
        });
    };


    const isStartOfCours = (enseignantId, jour, slotTime) => {
        return emplois.some((e) => e.enseignant?.id === enseignantId && e.jour === jour && e.heureDebut.substring(0, 5) === slotTime);
    };


    const getCoursHeight = (cours) => {
        const debutMin = timeToMinutes(cours.heureDebut);
        const finMin = timeToMinutes(cours.heureFin);
        return Math.max(1, creneaux.filter((s) => { const m = timeToMinutes(s); return m >= debutMin && m < finMin; }).length);
    };


    const isPauseDejeuner = (slotTime) => {
        const m = timeToMinutes(slotTime);
        return m >= timeToMinutes(config.heureDebutPause) && m < timeToMinutes(config.heureFinPause);
    };


    const occupiedCells = useMemo(() => {
        if (!enseignantSelectionne) return {};
        const occupied = {};
        JOURS.forEach((jour) => {
            creneaux.forEach((slot) => {
                const cours = getCoursForSlot(enseignantSelectionne.id, jour, slot);
                const isStart = isStartOfCours(enseignantSelectionne.id, jour, slot);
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
        // eslint-disable-next-line
    }, [enseignantSelectionne, creneaux, emplois]);


    const handlePauseToggle = (checked) => {
        setFormData({ ...formData, isPause: checked, matiere: checked ? "PAUSE" : "", type: checked ? "Pause" : "Cours", salleId: checked ? "" : formData.salleId, classeId: checked ? "" : formData.classeId });
    };


    const downloadTemplate = () => {
        const template = [{
            Enseignant: "Ahmed Ben Ali", Salle: "Salle A1", Matiere: "Algorithmique",
            Type: "Cours", Jour: "Lundi", HeureDebut: "08:00", HeureFin: "09:30", Classe: "L1-Info",
        }];
        const ws = XLSX.utils.json_to_sheet(template);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Modele");
        XLSX.writeFile(wb, "Modele_Import_Emploi.xlsx");
    };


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
                    Swal.fire({ ...swalTheme, icon: "warning", title: "Fichier vide" });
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
                }));
                setFileData(mapped);
            } catch {
                Swal.fire({ ...swalTheme, icon: "error", title: "Erreur de lecture", text: "Le fichier semble corrompu ou mal formaté." });
            }
        };
        reader.readAsBinaryString(file);
    };


    const handleImport = async () => {
        const confirm = await Swal.fire({
            ...swalTheme,
            title: "Remplacer l'emploi du temps ?",
            html: "Tous les créneaux actuels de votre département seront <b>supprimés</b> et remplacés par ceux du fichier.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#F26B63",
            cancelButtonColor: "#303947",
            confirmButtonText: "Oui, remplacer",
            cancelButtonText: "Annuler",
        });
        if (!confirm.isConfirmed) return;


        setImporting(true);
        try {
            const res = await fetch(`${API_URL}/responsable/emploi/bulk`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...headers },
                body: JSON.stringify({ items: fileData }),
            });
            const data = await res.json();
            const { success, errors, supprimes } = data;


            if (errors?.length > 0) {
                Swal.fire({
                    ...swalTheme,
                    icon: "warning",
                    title: "Import partiel",
                    html: `🗑 ${supprimes} ancien(s) créneau(x) supprimé(s)<br/>✅ ${success} ligne(s) importée(s)<br/>⚠️ ${errors.length} erreur(s)<br/><br/><small style="color:#8590A0">${errors[0]}</small>`,
                });
            } else {
                Swal.fire({
                    ...swalTheme,
                    icon: "success",
                    title: "Import réussi !",
                    html: `🗑 ${supprimes} ancien(s) créneau(x) remplacé(s)<br/>✅ ${success} nouveau(x) créneau(x) importé(s).`,
                });
            }
            fetchData();
            setVueImport(false);
            setFileData([]);
            setFileName("");
        } catch {
            Swal.fire({ ...swalTheme, icon: "error", title: "Erreur d'import" });
        } finally {
            setImporting(false);
        }
    };


    if (pageLoading) {
        return (
            <div className="em-loading">
                <div className="em-spinner" />
                <span>Chargement de l'emploi du temps...</span>
            </div>
        );
    }


    if (vueImport) {
        return (
            <div className="em-container">
                <button type="button" className="em-btn-back" onClick={() => { setVueImport(false); setFileData([]); setFileName(""); }}>
                    <FaArrowLeft /> Retour
                </button>


                <section className="em-import-card">
                    <div className="em-import-icon"><FaFileExcel /></div>
                    <h3>Importer via Excel</h3>
                    <p className="em-import-sub">Seuls les enseignants, salles et classes de votre département seront acceptés.</p>


                    <button type="button" className="em-btn-secondary" onClick={downloadTemplate}>
                        <FaDownload /> Télécharger le modèle
                    </button>


                    <label className="em-file-label">
                        <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="em-file-input" />
                        <FaFolderOpen /> Choisir un fichier
                    </label>
                    {fileName && <p className="em-file-name-tag"><FaFileAlt /> {fileName}</p>}


                    {fileData.length > 0 && (
                        <div className="em-preview-wrapper">
                            <p className="em-preview-count">{fileData.length} ligne(s) détectée(s)</p>
                            <table className="em-preview-table">
                                <thead>
                                    <tr><th>Enseignant</th><th>Matière</th><th>Jour</th><th>Horaire</th><th>Salle</th><th>Classe</th></tr>
                                </thead>
                                <tbody>
                                    {fileData.slice(0, 5).map((row, i) => (
                                        <tr key={i}>
                                            <td>{row.enseignantNom || <span className="em-missing">❌ manquant</span>}</td>
                                            <td>{row.matiere || <span className="em-missing">❌ manquant</span>}</td>
                                            <td>{row.jour || <span className="em-missing">❌ manquant</span>}</td>
                                            <td>{row.heureDebut} - {row.heureFin}</td>
                                            <td>{row.salleNom || "-"}</td>
                                            <td>{row.classeNom || "-"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {fileData.length > 5 && <p className="em-preview-more">+ {fileData.length - 5} autre(s) ligne(s)...</p>}
                        </div>
                    )}


                    {fileData.length > 0 && (
                        <button type="button" className="em-btn-submit" onClick={handleImport} disabled={importing}>
                            {importing ? "Importation..." : `Confirmer l'import de ${fileData.length} lignes`}
                        </button>
                    )}
                </section>
            </div>
        );
    }


    return (
        <div className="em-container">
            <div className="em-header-bar">
                {vue === "calendrier" ? (
                    <button type="button" className="em-btn-back" onClick={() => { setVue("liste"); setEnseignantSelectionne(null); }}>
                        <FaArrowLeft /> Retour
                    </button>
                ) : (
                    <h2 className="em-title">Emploi du temps par enseignant</h2>
                )}


                <div className="em-btn-group">
                    <button type="button" className="em-btn-secondary" onClick={() => setIsConfigOpen(true)}>
                        <FaCog /> Horaires
                    </button>
                    {vue === "liste" && (
                        <button type="button" className="em-btn-secondary" onClick={() => setVueImport(true)}>
                            <FaFileExcel /> Importer Excel
                        </button>
                    )}
                    {vue === "calendrier" && (
                        <button type="button" className="em-btn-secondary" onClick={() => window.print()}>
                            <FaFilePdf /> Imprimer PDF
                        </button>
                    )}
                    {vue === "calendrier" && (
                        <button type="button" className="em-btn-primary" onClick={() => openAddModal()}>
                            <FaCalendarPlus /> Nouveau créneau
                        </button>
                    )}
                </div>
            </div>


            {vue === "liste" && (
                enseignants.length === 0 ? (
                    <div className="em-empty-state">
                        <FaUserTie className="em-empty-icon" />
                        <p>Aucun enseignant rattaché à votre département</p>
                    </div>
                ) : (
                    <div className="em-prof-grid">
                        {enseignants.map((ens) => (
                            <div key={ens.id} className="em-prof-card" onClick={() => { setEnseignantSelectionne(ens); setVue("calendrier"); }}>
                                <div className="em-prof-avatar"><FaUserTie /></div>
                                <div className="em-prof-info">
                                    <div className="em-prof-name">{ens.prenom} {ens.nom}</div>
                                    <div className="em-prof-badge">{emplois.filter((e) => e.enseignant?.id === ens.id).length} séance(s)</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )
            )}


            {vue === "calendrier" && enseignantSelectionne && (
                <div className="em-calendrier-wrapper">
                    <div className="em-print-header">
                        <div className="em-print-header-left">
                            {institutInfo?.logo ? (
                                <img
                                    src={`http://localhost:3000/uploads/logos/${institutInfo.logo}`}
                                    alt="logo"
                                    className="em-print-logo-img"
                                />
                            ) : (
                                <div className="em-print-logo">SC</div>
                            )}
                            <div>
                                <div className="em-print-title">{institutInfo?.nom || "SmartClass"}</div>
                                <div className="em-print-subtitle">Emploi du temps — Enseignant</div>
                            </div>
                        </div>
                        <div className="em-print-header-right">
                            <div className="em-print-teacher">{enseignantSelectionne.prenom} {enseignantSelectionne.nom}</div>
                            <div className="em-print-date">Généré le {new Date().toLocaleDateString("fr-FR")}</div>
                        </div>
                    </div>
                    <div className="em-calendrier-title">
                        <div className="em-calendrier-title-icon"><FaUserTie /></div>
                        <span>{enseignantSelectionne.prenom} {enseignantSelectionne.nom}</span>
                    </div>


                    <div className="em-legend-bar">
                        {Object.entries(TYPE_COLORS).filter(([t]) => t !== "pause").map(([type, color]) => (
                            <div key={type} className="em-legend-item">
                                <span className="em-legend-dot" style={{ background: color }} />
                                <span>{type.toUpperCase()}</span>
                            </div>
                        ))}
                    </div>


                    <div className="em-calendrier-scroll">
                        <table className="em-calendrier-table">
                            <thead>
                                <tr>
                                    <th className="em-time-col">Heure</th>
                                    {JOURS.map((jour) => <th key={jour}>{jour}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {creneaux.map((slot) => {
                                    const pause = isPauseDejeuner(slot);
                                    return (
                                        <tr key={slot} className={pause ? "em-pause-row" : ""}>
                                            <td className="em-time-cell">{slot}</td>
                                            {JOURS.map((jour) => {
                                                if (occupiedCells[`${jour}-${slot}`]) return null;
                                                if (pause) {
                                                    return (
                                                        <td key={jour} className="em-pause-cell">
                                                            {jour === JOURS[0] && <span><FaUtensils /> Pause</span>}
                                                        </td>
                                                    );
                                                }
                                                const cours = getCoursForSlot(enseignantSelectionne.id, jour, slot);
                                                const isStart = isStartOfCours(enseignantSelectionne.id, jour, slot);


                                                if (cours && isStart) {
                                                    const height = getCoursHeight(cours);
                                                    const color = TYPE_COLORS[cours.type?.toLowerCase()] || TYPE_COLORS.cours;
                                                    return (
                                                        <td key={jour} className="em-cours-cell" rowSpan={height}>
                                                            <div className="em-cours-bloc" style={{ borderLeft: `3px solid ${color}`, background: `${color}14` }}>
                                                                <div className="em-cours-type-badge" style={{ color, borderColor: color }}>{cours.type}</div>
                                                                <div className="em-cours-matiere">{cours.matiere}</div>
                                                                {cours.type?.toLowerCase() !== "pause" && (
                                                                    <div className="em-cours-details">
                                                                        <span><FaDoorOpen size={10} /> {cours.salle?.nom || "—"}</span>
                                                                        <span><FaUsers size={10} /> {cours.classe?.nom || "—"}</span>
                                                                    </div>
                                                                )}
                                                                <div className="em-cours-time">{cours.heureDebut.substring(0, 5)} - {cours.heureFin.substring(0, 5)}</div>
                                                                <div className="em-cours-actions">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleEdit(cours)}
                                                                        className="em-btn-cours-action edit"
                                                                        title="Modifier le créneau"
                                                                        aria-label="Modifier le créneau"
                                                                    >
                                                                        <FaEdit size={10} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDelete(cours.id)}
                                                                        className="em-btn-cours-action delete"
                                                                        title="Supprimer le créneau"
                                                                        aria-label="Supprimer le créneau"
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
                                                    <td key={jour} className="em-empty-cell" onClick={() => openAddModal(jour, slot)}>
                                                        <span>+</span>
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


            {isModalOpen && (
                <div className="em-overlay" onClick={(e) => e.target.className === "em-overlay" && resetForm()}>
                    <div className="em-modal" role="dialog" aria-modal="true">
                        <header className="em-modal-header">
                            <div className="em-modal-title">
                                <div className="em-modal-title-icon">
                                    {formData.id ? <FaEdit /> : <FaCalendarPlus />}
                                </div>
                                <div>
                                    <h3>{formData.id ? "Modifier Créneau" : "Nouveau Créneau"}</h3>
                                    <span className="em-modal-subtitle">
                                        {formData.id ? "Mise à jour des informations" : "Ajout dans l'emploi du temps"}
                                    </span>
                                </div>
                            </div>
                            <button type="button" className="em-modal-close" onClick={resetForm} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        <form onSubmit={handleSubmit} className="em-form">
                            <label className="em-checkbox-row">
                                <input type="checkbox" checked={formData.isPause} onChange={(e) => handlePauseToggle(e.target.checked)} />
                                <span>Marquer comme Pause</span>
                            </label>


                            <div className="em-form-grid-3">
                                <div className="em-field">
                                    <label htmlFor="em-enseignant"><FaUserTie /> Enseignant *</label>
                                    <div className="em-input-wrap">
                                        <select
                                            id="em-enseignant"
                                            value={formData.enseignantId}
                                            onChange={(e) => setFormData({ ...formData, enseignantId: e.target.value })}
                                            required
                                        >
                                            <option value="" disabled hidden>Choisir...</option>
                                            {enseignants.map((ens) => <option key={ens.id} value={ens.id}>{ens.prenom} {ens.nom}</option>)}
                                        </select>
                                    </div>
                                </div>
                                {!formData.isPause && (
                                    <div className="em-field">
                                        <label htmlFor="em-salle"><FaDoorOpen /> Salle</label>
                                        <div className="em-input-wrap">
                                            <select
                                                id="em-salle"
                                                value={formData.salleId}
                                                onChange={(e) => setFormData({ ...formData, salleId: e.target.value })}
                                            >
                                                <option value="">Choisir...</option>
                                                {salles.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                                            </select>
                                        </div>
                                    </div>
                                )}
                                {!formData.isPause && (
                                    <div className="em-field">
                                        <label htmlFor="em-type"><FaBullseye /> Type</label>
                                        <div className="em-input-wrap">
                                            <select
                                                id="em-type"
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
                                )}
                            </div>


                            {!formData.isPause && (
                                <div className="em-field">
                                    <label htmlFor="em-matiere"><FaBook /> Matière *</label>
                                    <div className="em-input-wrap">
                                        <input
                                            id="em-matiere"
                                            type="text"
                                            placeholder="Ex: Algorithmique"
                                            value={formData.matiere}
                                            onChange={(e) => setFormData({ ...formData, matiere: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>
                            )}


                            {!formData.isPause && (
                                <div className="em-field">
                                    <label htmlFor="em-classe"><FaUsers /> Classe *</label>
                                    <div className="em-input-wrap">
                                        <select
                                            id="em-classe"
                                            value={formData.classeId}
                                            onChange={(e) => setFormData({ ...formData, classeId: e.target.value })}
                                            required
                                        >
                                            <option value="">Choisir une classe</option>
                                            {classes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                                        </select>
                                    </div>
                                </div>
                            )}


                            <div className="em-form-grid-3">
                                <div className="em-field">
                                    <label htmlFor="em-jour"><FaCalendarAlt /> Jour</label>
                                    <div className="em-input-wrap">
                                        <select
                                            id="em-jour"
                                            value={formData.jour}
                                            onChange={(e) => setFormData({ ...formData, jour: e.target.value })}
                                        >
                                            {JOURS.map((j) => <option key={j} value={j}>{j}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="em-field">
                                    <label htmlFor="em-debut"><FaClock /> Début *</label>
                                    <div className="em-input-wrap">
                                        <input
                                            id="em-debut"
                                            type="time"
                                            value={formData.heureDebut}
                                            onChange={(e) => setFormData({ ...formData, heureDebut: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="em-field">
                                    <label htmlFor="em-fin"><FaClock /> Fin *</label>
                                    <div className="em-input-wrap">
                                        <input
                                            id="em-fin"
                                            type="time"
                                            value={formData.heureFin}
                                            onChange={(e) => setFormData({ ...formData, heureFin: e.target.value })}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>


                            <div className="em-form-actions">
                                <button type="button" className="em-btn-cancel" onClick={resetForm} disabled={saving}>Annuler</button>
                                <button type="submit" className="em-btn-submit" disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {isConfigOpen && (
                <div className="em-overlay" onClick={(e) => e.target.className === "em-overlay" && setIsConfigOpen(false)}>
                    <div className="em-modal" role="dialog" aria-modal="true">
                        <header className="em-modal-header">
                            <div className="em-modal-title">
                                <div className="em-modal-title-icon"><FaCog /></div>
                                <div>
                                    <h3>Horaires de l'institut</h3>
                                    <span className="em-modal-subtitle">Configuration globale</span>
                                </div>
                            </div>
                            <button type="button" className="em-modal-close" onClick={() => setIsConfigOpen(false)} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        <div className="em-config-readonly">
                            <div className="em-config-row"><span>Début journée</span><strong>{config.heureDebutJournee}</strong></div>
                            <div className="em-config-row"><span>Fin journée</span><strong>{config.heureFinJournee}</strong></div>
                            <div className="em-config-row"><span>Début pause déjeuner</span><strong>{config.heureDebutPause}</strong></div>
                            <div className="em-config-row"><span>Fin pause déjeuner</span><strong>{config.heureFinPause}</strong></div>
                            <div className="em-config-row"><span>Durée d'un créneau</span><strong>{config.dureeCreneauMinutes} min</strong></div>
                        </div>


                        <p className="em-info-msg">
                            <FaLightbulb /> Ces horaires sont définis par l'administrateur de l'institut et s'appliquent à tous les départements.
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
}


export default GestionEmploiResponsable;