import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    FaClipboardCheck,
    FaUserGraduate,
    FaCalendarAlt,
    FaSearch,
    FaSyncAlt,
    FaCheckCircle,
    FaExclamationCircle,
    FaClock,
    FaTimes,
    FaArrowLeft,
    FaBrain,
    FaChalkboard,
    FaUserTie,
    FaMapMarkerAlt,
} from "react-icons/fa";

import "./GestionPresencesResponsable.css";

const API_URL = "http://localhost:3000";

function GestionPresencesResponsable() {
    const token = localStorage.getItem("token");

    const [classes, setClasses] = useState([]);
    const [classeId, setClasseId] = useState("");
    const [details, setDetails] = useState({
        etudiants: [],
        enseignants: [],
        seances: [],
    });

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
    const [loadingClasses, setLoadingClasses] = useState(true);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [loadingHistorique, setLoadingHistorique] = useState(false);
    const [error, setError] = useState("");

    const headers = {
        Authorization: `Bearer ${token}`,
    };

    // ==========================================
    // CHARGER LES CLASSES DU DÉPARTEMENT
    // ==========================================

    const chargerClasses = useCallback(async () => {
        try {
            setLoadingClasses(true);
            setError("");

            if (!token) {
                throw new Error("Session expirée. Veuillez vous reconnecter.");
            }

            const response = await fetch(`${API_URL}/responsable/classes`, {
                headers,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Impossible de charger les classes.");
            }

            setClasses(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingClasses(false);
        }
    }, [token]);

    useEffect(() => {
        chargerClasses();
    }, [chargerClasses]);

    // ==========================================
    // CHARGER LES ÉTUDIANTS ET SÉANCES
    // ==========================================

    useEffect(() => {
        if (!classeId || !token) {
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

                const response = await fetch(
                    `${API_URL}/classes/${classeId}/details`,
                    { headers }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Impossible de charger les détails de la classe."
                    );
                }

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
    }, [classeId, token]);

    // ==========================================
    // CLASSE SÉLECTIONNÉE
    // ==========================================

    const classeSelectionnee = useMemo(
        () => classes.find(c => String(c.id) === String(classeId)),
        [classes, classeId]
    );

    // ==========================================
    // RECHERCHE ÉTUDIANTS
    // ==========================================

    const etudiantsFiltres = useMemo(() => {
        return details.etudiants.filter(etudiant => {
            const texte = `${etudiant.prenom || ""} ${etudiant.nom || ""} ${etudiant.email || ""}`
                .toLowerCase();

            return texte.includes(recherche.toLowerCase());
        });
    }, [details.etudiants, recherche]);

    // ==========================================
    // FORMATAGE
    // ==========================================

    const nomEtudiant = etudiant =>
        `${etudiant?.prenom || ""} ${etudiant?.nom || ""}`.trim() || "Étudiant";

    const nomEnseignant = seance => {
        const enseignant = seance?.enseignant;

        if (!enseignant) return "—";
        if (typeof enseignant === "string") return enseignant;

        return (
            `${enseignant.prenom || ""} ${enseignant.nom || ""}`.trim() ||
            enseignant.name ||
            "—"
        );
    };

    const formaterDate = date => {
        if (!date) return "—";

        const [annee, mois, jour] = String(date).slice(0, 10).split("-");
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

    const obtenirStatut = statut => {
        switch (statut) {
            case "PRESENT":
                return { label: "Présent", classe: "gpr-present" };
            case "ABSENT":
                return { label: "Absent", classe: "gpr-absent" };
            case "RETARD":
                return { label: "En retard", classe: "gpr-retard" };
            default:
                return { label: statut || "Inconnu", classe: "gpr-inconnu" };
        }
    };

    // ==========================================
    // OUVRIR LES SÉANCES D'UN ÉTUDIANT
    // ==========================================

    const ouvrirSeances = etudiant => {
        setEtudiantSelectionne(etudiant);
        setSeanceSelectionnee(null);
        setHistorique([]);
        setVueModal("seances");
    };

    // ==========================================
    // OUVRIR L'HISTORIQUE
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
                { headers }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Impossible de récupérer l'historique.");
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

    const fermerModal = () => {
        setVueModal("");
        setEtudiantSelectionne(null);
        setSeanceSelectionnee(null);
        setHistorique([]);
    };

    const retournerAuxSeances = () => {
        setVueModal("seances");
        setSeanceSelectionnee(null);
    };

    // ==========================================
    // AFFICHAGE
    // ==========================================

    return (
        <div className="gpr-container">

            {/* EN-TÊTE */}
            <header className="gpr-heading">
                <div className="gpr-heading-text">
                    <span className="gpr-eyebrow">SUIVI PÉDAGOGIQUE</span>
                    <h2>Gestion des présences</h2>
                    <p>
                        Consultez les présences des étudiants de votre département.
                    </p>
                </div>

                <button
                    type="button"
                    className="gpr-refresh"
                    onClick={chargerClasses}
                    disabled={loadingClasses}
                >
                    <FaSyncAlt
                        aria-hidden="true"
                        className={loadingClasses ? "gpr-spin" : ""}
                    />
                    Actualiser
                </button>
            </header>

            {/* ERREUR */}
            {error && (
                <div className="gpr-error" role="alert">
                    <FaExclamationCircle aria-hidden="true" />
                    <span>{error}</span>
                    <button
                        type="button"
                        className="gpr-error-close"
                        onClick={() => setError("")}
                        aria-label="Fermer le message d'erreur"
                    >
                        <FaTimes aria-hidden="true" />
                    </button>
                </div>
            )}

            {/* STATISTIQUES */}
            <section className="gpr-stats" aria-label="Indicateurs">
                <article className="gpr-stat">
                    <span className="gpr-stat-icon">
                        <FaChalkboard aria-hidden="true" />
                    </span>
                    <div className="gpr-stat-text">
                        <strong>{classes.length}</strong>
                        <span>Classes du département</span>
                    </div>
                </article>

                <article className="gpr-stat">
                    <span className="gpr-stat-icon">
                        <FaUserGraduate aria-hidden="true" />
                    </span>
                    <div className="gpr-stat-text">
                        <strong>{details.etudiants.length}</strong>
                        <span>Étudiants</span>
                    </div>
                </article>

                <article className="gpr-stat">
                    <span className="gpr-stat-icon">
                        <FaCalendarAlt aria-hidden="true" />
                    </span>
                    <div className="gpr-stat-text">
                        <strong>{details.seances.length}</strong>
                        <span>Séances</span>
                    </div>
                </article>
            </section>

            {/* SÉLECTION CLASSE */}
            <section className="gpr-panel">
                <div className="gpr-panel-heading">
                    <div className="gpr-panel-icon">
                        <FaChalkboard aria-hidden="true" />
                    </div>
                    <div>
                        <h3 id="gpr-classe-titre">Sélection de la classe</h3>
                        <p>Choisissez une classe de votre département.</p>
                    </div>
                </div>

                <div className="gpr-select-wrap">
                    <select
                        className="gpr-select"
                        aria-labelledby="gpr-classe-titre"
                        value={classeId}
                        onChange={e => {
                            setClasseId(e.target.value);
                            setRecherche("");
                            setVueModal("");
                            setEtudiantSelectionne(null);
                        }}
                        disabled={loadingClasses}
                    >
                        <option value="">Choisir une classe</option>
                        {classes.map(classe => (
                            <option key={classe.id} value={classe.id}>
                                {classe.nom} {classe.niveau ? `— ${classe.niveau}` : ""}
                            </option>
                        ))}
                    </select>
                </div>

                {loadingClasses && (
                    <p className="gpr-muted">Chargement des classes...</p>
                )}
            </section>

            {/* TABLEAU ÉTUDIANTS */}
            {classeId && (
                <section className="gpr-panel">
                    <div className="gpr-table-heading">
                        <span className="gpr-eyebrow">CLASSE SÉLECTIONNÉE</span>
                        <h3>{classeSelectionnee?.nom}</h3>
                        <p>
                            {classeSelectionnee?.niveau || "Niveau non précisé"}
                            {" · "}
                            {details.etudiants.length} étudiant(s)
                        </p>
                    </div>

                    <div className="gpr-search" role="search">
                        <FaSearch aria-hidden="true" />
                        <input
                            type="text"
                            aria-label="Rechercher par nom, prénom ou email"
                            placeholder="Rechercher par nom, prénom ou email..."
                            value={recherche}
                            onChange={e => setRecherche(e.target.value)}
                        />
                    </div>

                    {loadingDetails ? (
                        <div className="gpr-empty" role="status">
                            <div className="gpr-loader" />
                            Chargement des étudiants...
                        </div>
                    ) : details.etudiants.length === 0 ? (
                        <div className="gpr-empty">
                            <FaUserGraduate aria-hidden="true" />
                            <strong>Aucun étudiant dans cette classe.</strong>
                        </div>
                    ) : etudiantsFiltres.length === 0 ? (
                        <div className="gpr-empty">
                            Aucun étudiant trouvé.
                        </div>
                    ) : (
                        <div className="gpr-table-scroll">
                            <table className="gpr-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Étudiant</th>
                                        <th scope="col">Email</th>
                                        <th scope="col">Classe</th>
                                        <th scope="col">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {etudiantsFiltres.map(etudiant => (
                                        <tr key={etudiant.id}>
                                            <td>
                                                <div className="gpr-student">
                                                    <span className="gpr-avatar" aria-hidden="true">
                                                        {nomEtudiant(etudiant)
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </span>
                                                    <strong>{nomEtudiant(etudiant)}</strong>
                                                </div>
                                            </td>

                                            <td className="gpr-cell-email">
                                                {etudiant.email || "Non renseigné"}
                                            </td>

                                            <td>{classeSelectionnee?.nom || "—"}</td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="gpr-details-btn"
                                                    onClick={() => ouvrirSeances(etudiant)}
                                                >
                                                    <FaCalendarAlt aria-hidden="true" />
                                                    Voir les séances
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}

            {!classeId && !loadingClasses && (
                <section className="gpr-empty-panel">
                    <FaChalkboard aria-hidden="true" />
                    <h3>Aucune classe sélectionnée</h3>
                    <p>Choisissez une classe pour afficher ses étudiants.</p>
                </section>
            )}

            {/* MODALE SÉANCES */}
            {vueModal === "seances" && (
                <div className="gpr-overlay" onClick={fermerModal}>
                    <div
                        className="gpr-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="gpr-seances-titre"
                        onClick={e => e.stopPropagation()}
                    >
                        <header className="gpr-modal-header">
                            <div className="gpr-modal-titles">
                                <span className="gpr-eyebrow">DOSSIER ÉTUDIANT</span>
                                <h3 id="gpr-seances-titre">{nomEtudiant(etudiantSelectionne)}</h3>
                                <p>{etudiantSelectionne?.email || "Email non renseigné"}</p>
                            </div>

                            <button
                                type="button"
                                className="gpr-close"
                                onClick={fermerModal}
                                aria-label="Fermer"
                            >
                                <FaTimes aria-hidden="true" />
                            </button>
                        </header>

                        <div className="gpr-modal-body">
                            <h4 className="gpr-modal-subtitle">
                                <FaCalendarAlt aria-hidden="true" />
                                Séances de {classeSelectionnee?.nom}
                            </h4>

                            {details.seances.length === 0 ? (
                                <div className="gpr-empty">
                                    Aucune séance disponible.
                                </div>
                            ) : (
                                <div className="gpr-session-list">
                                    {details.seances.map(seance => (
                                        <button
                                            type="button"
                                            key={seance.id}
                                            className="gpr-session"
                                            onClick={() => ouvrirHistorique(seance)}
                                            disabled={loadingHistorique}
                                        >
                                            <span className="gpr-session-icon">
                                                <FaCalendarAlt aria-hidden="true" />
                                            </span>

                                            <span className="gpr-session-info">
                                                <strong>{seance.matiere || "Séance"}</strong>

                                                <span className="gpr-session-time">
                                                    {seance.jour || "—"}
                                                    {" · "}
                                                    {seance.heureDebut || seance.debut || "—"}
                                                    {" - "}
                                                    {seance.heureFin || seance.fin || "—"}
                                                </span>

                                                <small className="gpr-session-meta">
                                                    <FaUserTie aria-hidden="true" /> {nomEnseignant(seance)}
                                                    {" · "}
                                                    <FaMapMarkerAlt aria-hidden="true" />{" "}
                                                    {typeof seance.salle === "object"
                                                        ? seance.salle?.nom || "—"
                                                        : seance.salle || "—"}
                                                </small>
                                            </span>

                                            <span className="gpr-consult">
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

            {/* MODALE HISTORIQUE */}
            {vueModal === "historique" && (
                <div className="gpr-overlay" onClick={fermerModal}>
                    <div
                        className="gpr-modal gpr-modal-large"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="gpr-historique-titre"
                        onClick={e => e.stopPropagation()}
                    >
                        <header className="gpr-modal-header">
                            <div className="gpr-modal-titles">
                                <span className="gpr-eyebrow">HISTORIQUE DES PRÉSENCES</span>
                                <h3 id="gpr-historique-titre">{nomEtudiant(etudiantSelectionne)}</h3>
                                <p>
                                    {seanceSelectionnee?.matiere || "Séance"}
                                    {" · "}
                                    {seanceSelectionnee?.jour || ""}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="gpr-close"
                                onClick={fermerModal}
                                aria-label="Fermer"
                            >
                                <FaTimes aria-hidden="true" />
                            </button>
                        </header>

                        <div className="gpr-modal-body">
                            <button
                                type="button"
                                className="gpr-back"
                                onClick={retournerAuxSeances}
                            >
                                <FaArrowLeft aria-hidden="true" />
                                Retour aux séances
                            </button>

                            {loadingHistorique ? (
                                <div className="gpr-empty" role="status">
                                    Chargement de l'historique...
                                </div>
                            ) : (
                                <>
                                    <div className="gpr-history-stats">
                                        <article className="gpr-history-card gpr-h-total">
                                            <FaClipboardCheck aria-hidden="true" />
                                            <strong>{statistiques.total}</strong>
                                            <span>Total</span>
                                        </article>

                                        <article className="gpr-history-card gpr-h-present">
                                            <FaCheckCircle aria-hidden="true" />
                                            <strong>{statistiques.present}</strong>
                                            <span>Présences</span>
                                        </article>

                                        <article className="gpr-history-card gpr-h-absent">
                                            <FaExclamationCircle aria-hidden="true" />
                                            <strong>{statistiques.absent}</strong>
                                            <span>Absences</span>
                                        </article>

                                        <article className="gpr-history-card gpr-h-retard">
                                            <FaClock aria-hidden="true" />
                                            <strong>{statistiques.retard}</strong>
                                            <span>Retards</span>
                                        </article>
                                    </div>

                                    <h4 className="gpr-history-title">
                                        <FaCalendarAlt aria-hidden="true" />
                                        Historique par date
                                    </h4>

                                    {historique.length === 0 ? (
                                        <div className="gpr-empty">
                                            <FaClipboardCheck aria-hidden="true" />
                                            <strong>Aucun enregistrement</strong>
                                            <p>
                                                Aucune présence ou absence n'est enregistrée
                                                pour cet étudiant dans cette séance.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="gpr-table-scroll">
                                            <table className="gpr-table">
                                                <thead>
                                                    <tr>
                                                        <th scope="col">Date</th>
                                                        <th scope="col">Heure d'arrivée</th>
                                                        <th scope="col">Statut</th>
                                                        <th scope="col">Source</th>
                                                    </tr>
                                                </thead>

                                                <tbody>
                                                    {historique.map(item => {
                                                        const statut = obtenirStatut(item.statut);

                                                        return (
                                                            <tr key={item.id}>
                                                                <td>{formaterDate(item.dateSeance)}</td>
                                                                <td>{formaterHeure(item.heureArrivee)}</td>
                                                                <td>
                                                                    <span className={`gpr-status ${statut.classe}`}>
                                                                        {statut.label}
                                                                    </span>
                                                                </td>
                                                                <td>
                                                                    {item.source === "IA" ? (
                                                                        <span className="gpr-source">
                                                                            <FaBrain aria-hidden="true" /> IA
                                                                        </span>
                                                                    ) : item.source === "MANUEL" ? (
                                                                        "Manuelle"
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

export default GestionPresencesResponsable;