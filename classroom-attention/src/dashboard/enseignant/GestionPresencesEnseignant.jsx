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

import "./GestionPresencesEnseignant.css";

const API_URL = "http://localhost:3000";

export default function GestionPresencesEnseignant() {
    const [seancesEnseignant, setSeancesEnseignant] = useState([]);
    const [etudiants, setEtudiants] = useState([]);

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

    const headers = useMemo(
        () => ({ Authorization: `Bearer ${token}` }),
        [token]
    );

    // Classes déduites des séances de l'emploi du temps enseignant
    const classes = useMemo(() => {
        const classesUniques = new Map();

        seancesEnseignant.forEach(seance => {
            const classeId = seance.classeId ?? seance.classe?.id;

            if (classeId !== undefined && classeId !== null) {
                classesUniques.set(String(classeId), {
                    id: classeId,
                    nom: seance.classe?.nom || `Classe ${classeId}`,
                });
            }
        });

        return Array.from(classesUniques.values());
    }, [seancesEnseignant]);

    const classeSelectionnee = useMemo(
        () => classes.find(c => String(c.id) === String(classeFiltre)),
        [classes, classeFiltre]
    );

    const seancesClasse = useMemo(
        () =>
            seancesEnseignant.filter(
                seance =>
                    String(seance.classeId ?? seance.classe?.id) ===
                    String(classeFiltre)
            ),
        [seancesEnseignant, classeFiltre]
    );

    const etudiantsFiltres = useMemo(() => {
        const terme = recherche.toLowerCase();

        return etudiants.filter(etudiant => {
            const nom = `${etudiant.prenom || ""} ${etudiant.nom || ""}`
                .toLowerCase();

            return (
                nom.includes(terme) ||
                (etudiant.email || "").toLowerCase().includes(terme)
            );
        });
    }, [etudiants, recherche]);

    // Charger uniquement les séances de l'emploi du temps enseignant
    const chargerDonnees = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            if (!token) {
                throw new Error("Session expirée. Veuillez vous reconnecter.");
            }

            const response = await fetch(`${API_URL}/presences/seances`, {
                headers,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Impossible de récupérer vos séances."
                );
            }

            const liste = Array.isArray(data)
                ? data
                : data.seances ?? [];

            setSeancesEnseignant(liste);

            const classesIds = new Set(
                liste.map(s => String(s.classeId ?? s.classe?.id))
            );

            setClasseFiltre(current =>
                classesIds.has(String(current)) ? current : ""
            );
        } catch (err) {
            setError(err.message || "Une erreur est survenue.");
        } finally {
            setLoading(false);
        }
    }, [headers, token]);

    useEffect(() => {
        chargerDonnees();
    }, [chargerDonnees]);

    // Charger les étudiants de la classe sélectionnée
    useEffect(() => {
        if (!classeFiltre || !token) {
            setEtudiants([]);
            return;
        }

        let annule = false;

        const chargerEtudiants = async () => {
            try {
                setLoadingDetails(true);
                setError("");
                setEtudiants([]);

                setEtudiantSelectionne(null);
                setSeanceSelectionnee(null);
                setHistorique([]);
                setVueModal("");

                const response = await fetch(
                    `${API_URL}/classes/${classeFiltre}/details`,
                    { headers }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Impossible de récupérer les étudiants."
                    );
                }

                if (!annule) {
                    setEtudiants(
                        Array.isArray(data.etudiants) ? data.etudiants : []
                    );
                }
            } catch (err) {
                if (!annule) setError(err.message);
            } finally {
                if (!annule) setLoadingDetails(false);
            }
        };

        chargerEtudiants();

        return () => {
            annule = true;
        };
    }, [classeFiltre, headers, token]);

    const nomEtudiant = etudiant =>
        `${etudiant?.prenom || ""} ${etudiant?.nom || ""}`.trim() ||
        "Étudiant";

    const nomEnseignant = seance => {
        const enseignant = seance?.enseignant;

        if (!enseignant) return "—";
        if (typeof enseignant === "string") return enseignant;

        return (
            enseignant.nom ||
            `${enseignant.prenom || ""} ${enseignant.nom || ""}`.trim() ||
            "—"
        );
    };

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

    const obtenirStatut = statut => {
        switch (statut) {
            case "PRESENT":
                return { label: "Présent", classe: "gp-status-present" };
            case "ABSENT":
                return { label: "Absent", classe: "gp-status-absent" };
            case "RETARD":
                return { label: "En retard", classe: "gp-status-late" };
            default:
                return {
                    label: statut || "Inconnu",
                    classe: "gp-status-unknown",
                };
        }
    };

    const ouvrirSeances = etudiant => {
        setEtudiantSelectionne(etudiant);
        setSeanceSelectionnee(null);
        setHistorique([]);
        setVueModal("seances");
    };

    const ouvrirHistorique = async seance => {
        if (!etudiantSelectionne) return;

        try {
            setLoadingHistorique(true);
            setError("");
            setSeanceSelectionnee(seance);
            setHistorique([]);

            const response = await fetch(
                `${API_URL}/presences/etudiant/${etudiantSelectionne.id}/seance/${seance.id}`,
                { headers }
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

            setStatistiques(
                data.statistiques || {
                    total: 0,
                    present: 0,
                    absent: 0,
                    retard: 0,
                }
            );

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

    return (
        <div className="gp-page">
            <div className="gp-heading">
                <div>
                    <span className="gp-eyebrow">SUIVI PÉDAGOGIQUE</span>
                    <h2>Gestion des présences</h2>
                    <p>
                        Consultez les étudiants et leurs présences pour les
                        classes et séances de votre emploi du temps.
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

            {error && (
                <div className="gp-state gp-error">
                    <FaExclamationCircle />
                    <p>{error}</p>
                    <button onClick={() => setError("")}>Fermer</button>
                </div>
            )}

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

            {classeSelectionnee && (
                <div className="gp-table-panel">
                    <div className="gp-table-header">
                        <div>
                            <h3>{classeSelectionnee.nom}</h3>
                            <p>
                                {etudiants.length} étudiant(s)
                                {" · "}
                                {seancesClasse.length} séance(s) dans votre emploi
                            </p>
                        </div>
                    </div>
                </div>
            )}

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
                            placeholder="Nom, prénom ou email..."
                            value={recherche}
                            onChange={e => setRecherche(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            <div className="gp-table-panel">
                <div className="gp-table-header">
                    <div>
                        <h3>Étudiants de la classe</h3>
                        <p>{etudiantsFiltres.length} étudiant(s)</p>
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
                ) : etudiants.length === 0 ? (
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
                                                <strong>{nomEtudiant(etudiant)}</strong>
                                            </div>
                                        </td>

                                        <td>{etudiant.email || "Non renseigné"}</td>
                                        <td>{classeSelectionnee?.nom || "—"}</td>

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

            <div className="gp-footer-note">
                <FaClipboardCheck />
                <span>
                    Cliquez sur un étudiant, puis choisissez une séance de
                    votre emploi du temps pour consulter son historique.
                </span>
            </div>

            {vueModal === "seances" && (
                <div className="gp-modal-overlay" onClick={fermerModal}>
                    <div className="gp-modal" onClick={e => e.stopPropagation()}>
                        <div className="gp-modal-header">
                            <div>
                                <span className="gp-eyebrow">DOSSIER ÉTUDIANT</span>
                                <h3>{nomEtudiant(etudiantSelectionne)}</h3>
                                <p>
                                    Sélectionnez une séance pour consulter
                                    l'historique.
                                </p>
                            </div>

                            <button className="gp-modal-close" onClick={fermerModal}>
                                <FaTimes />
                            </button>
                        </div>

                        <div className="gp-modal-body">
                            <h4>
                                <FaCalendarAlt />
                                Séances de {classeSelectionnee?.nom}
                            </h4>

                            {seancesClasse.length === 0 ? (
                                <div className="gp-state">
                                    Aucune séance disponible.
                                </div>
                            ) : (
                                <div className="gp-session-list">
                                    {seancesClasse.map(seance => (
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
                                                <strong>{seance.matiere || "Séance"}</strong>
                                                <span>
                                                    {seance.jour || "—"}
                                                    {" · "}
                                                    {seance.heureDebut?.slice(0, 5) || "—"}
                                                    {" - "}
                                                    {seance.heureFin?.slice(0, 5) || "—"}
                                                </span>

                                                <small>
                                                    <FaUserTie /> {nomEnseignant(seance)}
                                                    {" · "}
                                                    <FaMapMarkerAlt />{" "}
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

                            <button className="gp-modal-close" onClick={fermerModal}>
                                <FaTimes />
                            </button>
                        </div>

                        <div className="gp-modal-body">
                            <button className="gp-back-btn" onClick={retournerAuxSeances}>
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
                                                Aucune présence ou absence n'est
                                                enregistrée pour cet étudiant
                                                dans cette séance.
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
                                                                <td>{formaterDate(item.dateSeance)}</td>
                                                                <td className="gp-time">
                                                                    {formaterHeure(item.heureArrivee)}
                                                                </td>
                                                                <td>
                                                                    <span className={`gp-status ${statut.classe}`}>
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