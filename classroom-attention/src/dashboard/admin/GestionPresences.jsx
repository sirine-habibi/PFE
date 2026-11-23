
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    FaUserGraduate,
    FaSyncAlt,
    FaCalendarAlt,
    FaChalkboard,
    FaSearch,
    FaTimes,
    FaArrowLeft,
    FaClipboardCheck,
    FaClock,
    FaCheckCircle,
    FaExclamationCircle,
    FaBrain,
    FaMapMarkerAlt,
    FaUserTie,
} from "react-icons/fa";

import "./GestionPresences.css";

const API_URL = "http://localhost:3000";

function GestionPresences() {
    const [classes, setClasses] = useState([]);
    const [details, setDetails] = useState({
        etudiants: [],
        enseignants: [],
        seances: [],
    });

    const [classeFiltre, setClasseFiltre] = useState("");
    const [recherche, setRecherche] = useState("");

    const [etudiantSelectionne, setEtudiantSelectionne] = useState(null);
    const [seanceSelectionnee, setSeanceSelectionnee] = useState(null);

    const [historique, setHistorique] = useState([]);
    const [statistiques, setStatistiques] = useState({
        total: 0,
        present: 0,
        absent: 0,
        retard: 0,
    });

    const [vueModal, setVueModal] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [loadingHistorique, setLoadingHistorique] = useState(false);
    const [error, setError] = useState("");

    const token = localStorage.getItem("token");

    const headers = {
        Authorization: `Bearer ${token}`,
    };

    // ==========================================
    // CHARGER LES CLASSES
    // ==========================================

    const chargerDonnees = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            if (!token) {
                throw new Error("Session expirée. Veuillez vous reconnecter.");
            }

            const response = await fetch(`${API_URL}/classes`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (!response.ok) {
                throw new Error("Impossible de récupérer les classes.");
            }

            const data = await response.json();
            const liste = Array.isArray(data) ? data : [];

            setClasses(liste);

            setClasseFiltre("");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        chargerDonnees();
    }, [chargerDonnees]);

    // ==========================================
    // CHARGER LES ÉTUDIANTS ET LES SÉANCES
    // ==========================================

    useEffect(() => {
        if (!classeFiltre || !token) {
            setDetails({
                etudiants: [],
                enseignants: [],
                seances: [],
            });
            return;
        }

        let annule = false;

        const chargerDetails = async () => {
            try {
                setLoadingDetails(true);
                setError("");

                setDetails({
                    etudiants: [],
                    enseignants: [],
                    seances: [],
                });

                setEtudiantSelectionne(null);
                setSeanceSelectionnee(null);
                setHistorique([]);
                setVueModal("");

                const response = await fetch(
                    `${API_URL}/classes/${classeFiltre}/details`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );

                if (!response.ok) {
                    throw new Error(
                        "Impossible de récupérer les étudiants et les séances."
                    );
                }

                const data = await response.json();

                if (!annule) {
                    setDetails({
                        etudiants: Array.isArray(data.etudiants)
                            ? data.etudiants
                            : [],
                        enseignants: Array.isArray(data.enseignants)
                            ? data.enseignants
                            : [],
                        seances: Array.isArray(data.seances)
                            ? data.seances
                            : [],
                    });
                }
            } catch (err) {
                if (!annule) setError(err.message);
            } finally {
                if (!annule) setLoadingDetails(false);
            }
        };

        chargerDetails();

        return () => {
            annule = true;
        };
    }, [classeFiltre, token]);

    // ==========================================
    // CLASSE SÉLECTIONNÉE
    // ==========================================

    const classeSelectionnee = useMemo(
        () => classes.find(c => String(c.id) === String(classeFiltre)),
        [classes, classeFiltre]
    );

    // ==========================================
    // FILTRER LES ÉTUDIANTS
    // ==========================================

    const etudiantsFiltres = useMemo(() => {
        return details.etudiants.filter(etudiant => {
            const nom = `${etudiant.prenom || ""} ${etudiant.nom || ""}`
                .toLowerCase();

            return nom.includes(recherche.toLowerCase());
        });
    }, [details.etudiants, recherche]);

    // ==========================================
    // FORMATAGE
    // ==========================================

    const formaterDate = date => {
        if (!date) return "—";

        const [annee, mois, jour] = String(date)
            .slice(0, 10)
            .split("-");

        return `${jour}/${mois}/${annee}`;
    };

    const formaterHeure = date => {
        if (!date) return "—";

        return new Date(date).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Africa/Tunis",
        });
    };

    const nomEtudiant = etudiant =>
        `${etudiant?.prenom || ""} ${etudiant?.nom || ""}`.trim() || "Étudiant";

    const nomEnseignant = seance => {
        const enseignant = seance?.enseignant;

        if (!enseignant) return "—";

        if (typeof enseignant === "string") return enseignant;

        return (
            enseignant.nom ||
            enseignant.name ||
            `${enseignant.prenom || ""} ${enseignant.nom || ""}`.trim() ||
            "—"
        );
    };

    const obtenirStatut = statut => {
        switch (statut) {
            case "PRESENT":
                return { label: "Présent", classe: "gp-status-present" };

            case "ABSENT":
                return { label: "Absent", classe: "gp-status-absent" };

            case "RETARD":
                return { label: "En retard", classe: "gp-status-late" };

            default:
                return { label: statut || "Inconnu", classe: "gp-status-unknown" };
        }
    };

    // ==========================================
    // CLIQUER SUR UN ÉTUDIANT
    // ==========================================

    const ouvrirSeances = etudiant => {
        setEtudiantSelectionne(etudiant);
        setSeanceSelectionnee(null);
        setHistorique([]);
        setVueModal("seances");
    };

    // ==========================================
    // CLIQUER SUR UNE SÉANCE
    // ==========================================

    const ouvrirHistorique = async seance => {
        if (!etudiantSelectionne) return;

        try {
            setLoadingHistorique(true);
            setError("");

            setSeanceSelectionnee(seance);
            setHistorique([]);
            setStatistiques({
                total: 0,
                present: 0,
                absent: 0,
                retard: 0,
            });

            const response = await fetch(
                `${API_URL}/presences/etudiant/${etudiantSelectionne.id}/seance/${seance.id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de récupérer l'historique."
                );
            }

            setHistorique(
                Array.isArray(data.historique) ? data.historique : []
            );

            setStatistiques(data.statistiques || {
                total: 0,
                present: 0,
                absent: 0,
                retard: 0,
            });

            setVueModal("historique");
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingHistorique(false);
        }
    };

    // ==========================================
    // FERMER LA FENÊTRE
    // ==========================================

    const fermerModal = () => {
        setVueModal("");
        setEtudiantSelectionne(null);
        setSeanceSelectionnee(null);
        setHistorique([]);
    };

    // ==========================================
    // RETOUR AUX SÉANCES
    // ==========================================

    const retournerAuxSeances = () => {
        setVueModal("seances");
        setSeanceSelectionnee(null);
    };

    // ==========================================
    // AFFICHAGE
    // ==========================================

    return (
        <div className="gp-page">

            {/* EN-TÊTE */}
            <div className="gp-heading">
                <div>
                    <span className="gp-eyebrow">SUIVI PÉDAGOGIQUE</span>
                    <h2>Gestion des présences</h2>
                    <p>
                        Consultez les étudiants et leur historique de présence
                        par séance.
                    </p>
                </div>

                <button
                    className="gp-refresh-btn"
                    onClick={chargerDonnees}
                    disabled={loading}
                >
                    <FaSyncAlt className={loading ? "gp-spinning" : ""} />
                    Actualiser
                </button>
            </div>

            {/* ERREUR */}
            {error && (
                <div className="gp-state gp-error">
                    <FaExclamationCircle />
                    <p>{error}</p>
                    <button onClick={() => setError("")}>Fermer</button>
                </div>
            )}

            {/* SÉLECTION DE CLASSE */}
            <div className="gp-filter-panel">
                <div className="gp-filter-title">
                    <div>
                        <FaChalkboard />
                        <strong>Sélection de la classe</strong>
                    </div>
                </div>

                <div className="gp-filters">
                    <div className="gp-filter-control">
                        <FaChalkboard />

                        <select
                            value={classeFiltre}
                            onChange={e => {
                                setClasseFiltre(e.target.value);
                                setRecherche("");
                            }}
                        >
                            <option value="">Choisir une classe</option>

                            {classes.map(classe => (
                                <option key={classe.id} value={classe.id}>
                                    {classe.nom}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* INFORMATIONS CLASSE */}
            {classeSelectionnee && (
                <div className="gp-table-panel">
                    <div className="gp-table-header">
                        <div>
                            <h3>{classeSelectionnee.nom}</h3>
                            <p>
                                {classeSelectionnee.niveau || "—"}
                                {" · "}
                                {details.etudiants.length} étudiant(s)
                                {" · "}
                                {details.seances.length} séance(s)
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* RECHERCHE */}
            <div className="gp-filter-panel">
                <div className="gp-filter-title">
                    <div>
                        <FaSearch />
                        <strong>Rechercher un étudiant</strong>
                    </div>
                </div>

                <div className="gp-filters">
                    <div className="gp-search-box">
                        <FaSearch />
                        <input
                            type="text"
                            placeholder="Nom ou prénom de l'étudiant..."
                            value={recherche}
                            onChange={e => setRecherche(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* LISTE DES ÉTUDIANTS */}
            <div className="gp-table-panel">
                <div className="gp-table-header">
                    <div>
                        <h3>Étudiants de la classe</h3>
                        <p>
                            {etudiantsFiltres.length} étudiant(s)
                        </p>
                    </div>

                    <span className="gp-live-label">
                        <span />
                        Données SmartClass
                    </span>
                </div>

                {loading || loadingDetails ? (
                    <div className="gp-state">
                        <div className="gp-loader" />
                        <p>Chargement des données...</p>
                    </div>
                ) : !classeFiltre ? (
                    <div className="gp-state">
                        <FaChalkboard className="gp-empty-icon" />
                        <strong>Aucune classe sélectionnée</strong>
                    </div>
                ) : details.etudiants.length === 0 ? (
                    <div className="gp-state">
                        <FaUserGraduate className="gp-empty-icon" />
                        <strong>Aucun étudiant dans cette classe</strong>
                    </div>
                ) : etudiantsFiltres.length === 0 ? (
                    <div className="gp-state">
                        <strong>Aucun étudiant trouvé.</strong>
                    </div>
                ) : (
                    <div className="gp-table-scroll">
                        <table className="gp-table">
                            <thead>
                                <tr>
                                    <th>Étudiant</th>
                                    <th>Email</th>
                                    <th>Classe</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {etudiantsFiltres.map(etudiant => (
                                    <tr key={etudiant.id}>
                                        <td>
                                            <div className="gp-student">
                                                <div className="gp-student-avatar">
                                                    {nomEtudiant(etudiant)
                                                        .charAt(0)
                                                        .toUpperCase()}
                                                </div>

                                                <strong>
                                                    {nomEtudiant(etudiant)}
                                                </strong>
                                            </div>
                                        </td>

                                        <td>{etudiant.email || "Non renseigné"}</td>

                                        <td>
                                            {classeSelectionnee?.nom || "—"}
                                        </td>

                                        <td>
                                            <button
                                                className="gp-details-btn"
                                                onClick={() => ouvrirSeances(etudiant)}
                                            >
                                                <FaCalendarAlt />
                                                Voir les séances
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* NOTE */}
            <div className="gp-footer-note">
                <FaClipboardCheck />
                <span>
                    Cliquez sur un étudiant pour consulter ses séances,
                    puis choisissez une séance pour voir son historique.
                </span>
            </div>

            {/* =====================================
                MODALE DES SÉANCES
            ===================================== */}

            {vueModal === "seances" && (
                <div className="gp-modal-overlay" onClick={fermerModal}>
                    <div
                        className="gp-modal"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="gp-modal-header">
                            <div>
                                <span className="gp-eyebrow">
                                    DOSSIER ÉTUDIANT
                                </span>

                                <h3>{nomEtudiant(etudiantSelectionne)}</h3>

                                <p>
                                    Sélectionnez une séance pour consulter
                                    l'historique.
                                </p>
                            </div>

                            <button
                                className="gp-modal-close"
                                onClick={fermerModal}
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <div className="gp-modal-body">
                            <h4>
                                <FaCalendarAlt />
                                Séances de {classeSelectionnee?.nom}
                            </h4>

                            {details.seances.length === 0 ? (
                                <div className="gp-state">
                                    Aucune séance disponible.
                                </div>
                            ) : (
                                <div className="gp-session-list">
                                    {details.seances.map(seance => (
                                        <button
                                            key={seance.id}
                                            className="gp-session-item"
                                            onClick={() => ouvrirHistorique(seance)}
                                            disabled={loadingHistorique}
                                        >
                                            <div className="gp-session-icon">
                                                <FaCalendarAlt />
                                            </div>

                                            <div className="gp-session-info">
                                                <strong>
                                                    {seance.matiere || "Séance"}
                                                </strong>

                                                <span>
                                                    {seance.jour || "—"}
                                                    {" · "}
                                                    {seance.heureDebut || seance.debut || "—"}
                                                    {" - "}
                                                    {seance.heureFin || seance.fin || "—"}
                                                </span>

                                                <small>
                                                    <FaUserTie />
                                                    {" "}
                                                    {nomEnseignant(seance)}
                                                    {" · "}
                                                    <FaMapMarkerAlt />
                                                    {" "}
                                                    {typeof seance.salle === "object"
                                                        ? seance.salle?.nom || "—"
                                                        : seance.salle || "—"}
                                                </small>
                                            </div>

                                            <span className="gp-session-arrow">
                                                Consulter →
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* =====================================
                MODALE HISTORIQUE ET STATISTIQUES
            ===================================== */}

            {vueModal === "historique" && (
                <div className="gp-modal-overlay" onClick={fermerModal}>
                    <div
                        className="gp-modal gp-modal-large"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="gp-modal-header">
                            <div>
                                <span className="gp-eyebrow">
                                    HISTORIQUE DES PRÉSENCES
                                </span>

                                <h3>{nomEtudiant(etudiantSelectionne)}</h3>

                                <p>
                                    {seanceSelectionnee?.matiere || "Séance"}
                                    {" · "}
                                    {seanceSelectionnee?.jour || ""}
                                </p>
                            </div>

                            <button
                                className="gp-modal-close"
                                onClick={fermerModal}
                            >
                                <FaTimes />
                            </button>
                        </div>

                        <div className="gp-modal-body">
                            <button
                                className="gp-back-btn"
                                onClick={retournerAuxSeances}
                            >
                                <FaArrowLeft />
                                Retour aux séances
                            </button>

                            {loadingHistorique ? (
                                <div className="gp-state">
                                    <div className="gp-loader" />
                                    <p>Chargement de l'historique...</p>
                                </div>
                            ) : (
                                <>
                                    {/* STATISTIQUES */}
                                    <div className="gp-history-stats">
                                        <div className="gp-history-stat">
                                            <FaClipboardCheck />
                                            <div>
                                                <strong>{statistiques.total}</strong>
                                                <span>Total</span>
                                            </div>
                                        </div>

                                        <div className="gp-history-stat gp-history-present">
                                            <FaCheckCircle />
                                            <div>
                                                <strong>{statistiques.present}</strong>
                                                <span>Présences</span>
                                            </div>
                                        </div>

                                        <div className="gp-history-stat gp-history-absent">
                                            <FaExclamationCircle />
                                            <div>
                                                <strong>{statistiques.absent}</strong>
                                                <span>Absences</span>
                                            </div>
                                        </div>

                                        <div className="gp-history-stat gp-history-late">
                                            <FaClock />
                                            <div>
                                                <strong>{statistiques.retard}</strong>
                                                <span>Retards</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* HISTORIQUE */}
                                    <div className="gp-history-heading">
                                        <h4>
                                            <FaCalendarAlt />
                                            Historique par date
                                        </h4>
                                    </div>

                                    {historique.length === 0 ? (
                                        <div className="gp-state">
                                            <FaClipboardCheck className="gp-empty-icon" />
                                            <strong>Aucun enregistrement</strong>
                                            <p>
                                                Aucune présence ou absence
                                                n'est enregistrée pour cet
                                                étudiant dans cette séance.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="gp-table-scroll">
                                            <table className="gp-table">
                                                <thead>
                                                    <tr>
                                                        <th>Date</th>
                                                        <th>Heure d'arrivée</th>
                                                        <th>Statut</th>
                                                        <th>Source</th>
                                                    </tr>
                                                </thead>

                                                <tbody>
                                                    {historique.map(item => {
                                                        const statut = obtenirStatut(item.statut);

                                                        return (
                                                            <tr key={item.id}>
                                                                <td>
                                                                    {formaterDate(item.dateSeance)}
                                                                </td>

                                                                <td className="gp-time">
                                                                    {formaterHeure(item.heureArrivee)}
                                                                </td>

                                                                <td>
                                                                    <span
                                                                        className={`gp-status ${statut.classe}`}
                                                                    >
                                                                        {statut.label}
                                                                    </span>
                                                                </td>

                                                                <td>
                                                                    {item.source === "IA" ? (
                                                                        <span className="gp-source gp-source-ia">
                                                                            <FaBrain /> IA
                                                                        </span>
                                                                    ) : item.source === "MANUEL" ? (
                                                                        <span className="gp-source gp-source-manuel">
                                                                            Manuelle
                                                                        </span>
                                                                    ) : "—"}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default GestionPresences;
