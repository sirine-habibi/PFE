
import { useEffect, useMemo, useState } from "react";
import {
    Search,
    BookOpen,
    CalendarDays,
    Clock,
    MapPin,
    Users,
    ArrowLeft,
    UserRound,
    Activity,
    Brain,
    Eye,
    Smile,
    AlertCircle,
    TrendingUp,
} from "lucide-react";
import "./MesClasses.css";

const API = "http://localhost:3000/enseignant";

const JOURS = [
    "Lundi",
    "Mardi",
    "Mercredi",
    "Jeudi",
    "Vendredi",
    "Samedi",
];

const TYPES = {
    cours: "Cours",
    td: "TD",
    tp: "TP",
};

const ETATS = [
    "ATTENTIF",
    "DISTRAIT",
    "SOMNOLENT",
    "INDETERMINE",
];

const entetes = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const photoUrl = (photo) => {
    if (!photo) return null;

    if (photo.startsWith("http")) return photo;

    return `http://localhost:3000${photo.startsWith("/") ? "" : "/"
        }${photo}`;
};

const nomComplet = (etudiant) =>
    `${etudiant?.prenom || ""} ${etudiant?.nom || ""}`.trim();

const dateLisible = (date) => {
    if (!date) return "—";

    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) return "—";

    return valeur.toLocaleString("fr-FR", {
        dateStyle: "short",
        timeStyle: "medium",
    });
};

const compter = (detections, champ, valeur) =>
    detections.filter(
        (d) => String(d?.[champ] || "").toUpperCase() === valeur
    ).length;

function MesClasses() {
    const [seances, setSeances] = useState([]);
    const [chargement, setChargement] = useState(true);
    const [recherche, setRecherche] = useState("");

    const [seanceChoisie, setSeanceChoisie] = useState(null);
    const [etudiants, setEtudiants] = useState([]);
    const [chargementEtudiants, setChargementEtudiants] = useState(false);

    const [etudiantChoisi, setEtudiantChoisi] = useState(null);
    const [historiqueIA, setHistoriqueIA] = useState([]);
    const [chargementIA, setChargementIA] = useState(false);
    const [historiquePostures, setHistoriquePostures] = useState([]);

    const [erreur, setErreur] = useState("");
    const [vue, setVue] = useState("seances");

    // Chargement des séances de l'enseignant
    useEffect(() => {
        const chargerSeances = async () => {
            try {
                setChargement(true);
                setErreur("");

                const response = await fetch(`${API}/emploi`, {
                    headers: entetes(),
                });

                if (!response.ok) {
                    throw new Error("Impossible de charger les séances.");
                }

                const data = await response.json();
                setSeances(Array.isArray(data) ? data : []);
            } catch (error) {
                setErreur(error.message);
            } finally {
                setChargement(false);
            }
        };

        chargerSeances();
    }, []);

    // Séances filtrées par recherche
    const seancesFiltrees = useMemo(() => {
        const terme = recherche.toLowerCase().trim();

        if (!terme) return seances;

        return seances.filter((seance) =>
            [
                seance.matiere,
                seance.classe,
                seance.salle,
                TYPES[seance.type] || seance.type,
                JOURS[seance.jour],
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(terme)
        );
    }, [seances, recherche]);

    // Ouvrir une séance et charger automatiquement ses étudiants
    const ouvrirSeance = async (seance) => {
        if (!seance?.classeId) {
            setErreur("Cette séance n'est associée à aucune classe.");
            return;
        }

        setSeanceChoisie(seance);
        setEtudiantChoisi(null);
        setHistoriqueIA([]);
        setErreur("");
        setVue("etudiants");

        try {
            setChargementEtudiants(true);

            const response = await fetch(
                `${API}/classes/${seance.classeId}/etudiants`,
                {
                    headers: entetes(),
                }
            );

            if (!response.ok) {
                throw new Error("Impossible de charger les étudiants.");
            }

            const data = await response.json();
            setEtudiants(Array.isArray(data) ? data : []);
        } catch (error) {
            setEtudiants([]);
            setErreur(error.message);
        } finally {
            setChargementEtudiants(false);
        }
    };

    // Ouvrir la fiche d'un étudiant et charger ses détections
    const ouvrirEtudiant = async (etudiant) => {
        if (!seanceChoisie || !etudiant) return;

        setEtudiantChoisi(etudiant);
        setHistoriqueIA([]);
        setHistoriquePostures([]);
        setErreur("");
        setVue("fiche");

        try {
            setChargementIA(true);

            const url =
                `${API}/classes/${seanceChoisie.classeId}` +
                `/etudiants/${etudiant.id}` +
                `/seances/${seanceChoisie.id}/detections`;

            const response = await fetch(url, {
                headers: entetes(),
            });

            if (!response.ok) {
                throw new Error(
                    "Impossible de charger l'historique IA de cet étudiant."
                );
            }

            const data = await response.json();

            setHistoriqueIA(
                Array.isArray(data?.detections) ? data.detections : []
            );

            setHistoriquePostures(
                Array.isArray(data?.postures) ? data.postures : []
            );
        } catch (error) {
            setErreur(error.message);
        } finally {
            setChargementIA(false);
        }
    };

    const retourSeances = () => {
        setVue("seances");
        setSeanceChoisie(null);
        setEtudiantChoisi(null);
        setHistoriqueIA([]);
        setEtudiants([]);
        setErreur("");
    };

    const retourEtudiants = () => {
        setVue("etudiants");
        setEtudiantChoisi(null);
        setHistoriqueIA([]);
        setErreur("");
    };

    // Statistiques de la séance sélectionnée
    const total = historiqueIA.length;

    const statistiquesEtats = ETATS.map((etat) => ({
        nom: etat,
        nombre: compter(historiqueIA, "etatAttention", etat),
        pourcentage: total
            ? Math.round(
                (compter(historiqueIA, "etatAttention", etat) / total) * 100
            )
            : 0,
    }));

    const totalAttentif = compter(
        historiqueIA,
        "etatAttention",
        "ATTENTIF"
    );

    const totalDistrait = compter(
        historiqueIA,
        "etatAttention",
        "DISTRAIT"
    );

    const totalSomnolent = compter(
        historiqueIA,
        "etatAttention",
        "SOMNOLENT"
    );

    const totalIndetermine = compter(
        historiqueIA,
        "etatAttention",
        "INDETERMINE"
    );

    const totalConnu = total - totalIndetermine;

    const tauxAttention = totalConnu
        ? Math.round((totalAttentif / totalConnu) * 100)
        : 0;

    const emotions = useMemo(() => {
        const resultat = {};

        historiqueIA.forEach((d) => {
            if (d.emotion) {
                resultat[d.emotion] = (resultat[d.emotion] || 0) + 1;
            }
        });

        return Object.entries(resultat).sort((a, b) => b[1] - a[1]);
    }, [historiqueIA]);

    const engagements = useMemo(() => {
        const resultat = {};

        historiqueIA.forEach((d) => {
            if (d.engagement) {
                resultat[d.engagement] =
                    (resultat[d.engagement] || 0) + 1;
            }
        });

        return Object.entries(resultat).sort((a, b) => b[1] - a[1]);
    }, [historiqueIA]);


    const statistiquesPostures = useMemo(() => {
        const resultat = {
            "hand-raising": 0,
            read: 0,
            write: 0,
        };

        historiquePostures.forEach((p) => {
            const classe = String(p.classePosture || "").toLowerCase();

            if (Object.prototype.hasOwnProperty.call(resultat, classe)) {
                resultat[classe]++;
            }
        });

        return Object.entries(resultat);
    }, [historiquePostures]);

    const detectionsTriees = useMemo(
        () =>
            [...historiqueIA].sort(
                (a, b) =>
                    new Date(b.dateDetection) - new Date(a.dateDetection)
            ),
        [historiqueIA]
    );

    const initials = (etudiant) =>
        `${etudiant?.prenom?.[0] || ""}${etudiant?.nom?.[0] || ""}`.toUpperCase();

    return (
        <div className="mes-classes-container">
            {/* VUE 1 : LISTE DES SÉANCES */}
            {vue === "seances" && (
                <>
                    <div className="cls-top">
                        <div>
                            <h2>Mes séances</h2>
                            <p className="ens-sub">
                                Sélectionnez une séance pour consulter les
                                étudiants de sa classe et leurs résultats IA.
                            </p>
                        </div>

                        <div className="ens-search">
                            <Search size={18} />
                            <input
                                type="text"
                                placeholder="Rechercher une séance..."
                                value={recherche}
                                onChange={(e) => setRecherche(e.target.value)}
                            />
                        </div>
                    </div>

                    {erreur && (
                        <div className="ens-error">
                            <AlertCircle size={18} />
                            {erreur}
                        </div>
                    )}

                    {chargement ? (
                        <div className="ens-empty">
                            Chargement des séances...
                        </div>
                    ) : seancesFiltrees.length === 0 ? (
                        <div className="ens-empty">
                            <CalendarDays size={32} />
                            <p>Aucune séance trouvée.</p>
                        </div>
                    ) : (
                        <div className="seances-grid">
                            {seancesFiltrees.map((seance) => (
                                <button
                                    type="button"
                                    className="seance-card"
                                    key={seance.id}
                                    onClick={() => ouvrirSeance(seance)}
                                >
                                    <div className="seance-card-header">
                                        <div className="seance-icon">
                                            <BookOpen size={22} />
                                        </div>

                                        <span className="seance-type">
                                            {TYPES[seance.type] ||
                                                seance.type ||
                                                "Séance"}
                                        </span>
                                    </div>

                                    <h3>
                                        {seance.matiere || "Matière non précisée"}
                                    </h3>

                                    <div className="seance-infos">
                                        <span>
                                            <Users size={16} />
                                            {seance.classe || "Classe —"}
                                        </span>

                                        <span>
                                            <CalendarDays size={16} />
                                            {JOURS[seance.jour] || "Jour —"}
                                        </span>

                                        <span>
                                            <Clock size={16} />
                                            {seance.debut || "—"} -{" "}
                                            {seance.fin || "—"}
                                        </span>

                                        <span>
                                            <MapPin size={16} />
                                            {seance.salle || "Salle —"}
                                        </span>
                                    </div>

                                    <div className="seance-card-footer">
                                        Consulter les étudiants
                                        <span>→</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* VUE 2 : ÉTUDIANTS DE LA SÉANCE */}
            {vue === "etudiants" && (
                <>
                    <div className="navigation-retour">
                        <button
                            type="button"
                            className="btn-retour"
                            onClick={retourSeances}
                        >
                            <ArrowLeft size={18} />
                            Retour aux séances
                        </button>
                    </div>

                    <div className="detail-seance-header">
                        <div className="detail-seance-icon">
                            <BookOpen size={26} />
                        </div>

                        <div>
                            <h2>
                                {seanceChoisie?.matiere || "Séance"}
                            </h2>

                            <p>
                                {seanceChoisie?.classe || "Classe"} ·{" "}
                                {JOURS[seanceChoisie?.jour] || "Jour"} ·{" "}
                                {seanceChoisie?.debut || "—"} -{" "}
                                {seanceChoisie?.fin || "—"}
                            </p>
                        </div>
                    </div>

                    <div className="section-titre">
                        <div>
                            <h3>Étudiants de cette classe</h3>
                            <p>
                                Cliquez sur un étudiant pour consulter sa fiche
                                et ses statistiques de détection.
                            </p>
                        </div>

                        <span className="nombre-etudiants">
                            <Users size={17} />
                            {etudiants.length} étudiants
                        </span>
                    </div>

                    {erreur && (
                        <div className="ens-error">
                            <AlertCircle size={18} />
                            {erreur}
                        </div>
                    )}

                    {chargementEtudiants ? (
                        <div className="ens-empty">
                            Chargement des étudiants...
                        </div>
                    ) : etudiants.length === 0 ? (
                        <div className="ens-empty">
                            <Users size={32} />
                            <p>Aucun étudiant trouvé dans cette classe.</p>
                        </div>
                    ) : (
                        <div className="etudiants-grid">
                            {etudiants.map((etudiant) => (
                                <button
                                    type="button"
                                    className="etudiant-card"
                                    key={etudiant.id}
                                    onClick={() => ouvrirEtudiant(etudiant)}
                                >
                                    <div className="etudiant-avatar">
                                        {photoUrl(etudiant.photo) ? (
                                            <img
                                                src={photoUrl(etudiant.photo)}
                                                alt={nomComplet(etudiant)}
                                                onError={(e) => {
                                                    e.currentTarget.style.display =
                                                        "none";
                                                }}
                                            />
                                        ) : (
                                            <span>{initials(etudiant)}</span>
                                        )}
                                    </div>

                                    <div className="etudiant-card-info">
                                        <h3>{nomComplet(etudiant)}</h3>
                                        <p>
                                            {etudiant.identifiant ||
                                                etudiant.email ||
                                                "Identifiant non disponible"}
                                        </p>
                                    </div>

                                    <span className="etudiant-card-arrow">
                                        →
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* VUE 3 : FICHE DÉTAILLÉE DE L'ÉTUDIANT */}
            {vue === "fiche" && etudiantChoisi && (
                <>
                    <div className="navigation-retour">
                        <button
                            type="button"
                            className="btn-retour"
                            onClick={retourEtudiants}
                        >
                            <ArrowLeft size={18} />
                            Retour aux étudiants
                        </button>
                    </div>

                    <div className="fiche-etudiant-header">
                        <div className="fiche-avatar">
                            {photoUrl(etudiantChoisi.photo) ? (
                                <img
                                    src={photoUrl(etudiantChoisi.photo)}
                                    alt={nomComplet(etudiantChoisi)}
                                    onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                    }}
                                />
                            ) : (
                                <span>{initials(etudiantChoisi)}</span>
                            )}
                        </div>

                        <div className="fiche-identite">
                            <span className="fiche-label">
                                PROFIL ÉTUDIANT
                            </span>

                            <h2>{nomComplet(etudiantChoisi)}</h2>

                            <p>
                                {etudiantChoisi.identifiant ||
                                    "Identifiant non disponible"}
                            </p>

                            <div className="fiche-badges">
                                <span>
                                    {seanceChoisie?.classe || "Classe"}
                                </span>
                                <span>
                                    {seanceChoisie?.matiere || "Séance"}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="fiche-section-heading">
                        <div>
                            <h3>Résultats de détection IA</h3>
                            <p>
                                Statistiques de l'étudiant pour la séance
                                sélectionnée.
                            </p>
                        </div>
                    </div>

                    {erreur && (
                        <div className="ens-error">
                            <AlertCircle size={18} />
                            {erreur}
                        </div>
                    )}

                    {chargementIA ? (
                        <div className="ens-empty">
                            Chargement des détections IA...
                        </div>
                    ) : (
                        <>
                            <div className="ia-resume-grid">
                                <div className="ia-resume-card">
                                    <div className="ia-resume-icon">
                                        <Activity size={21} />
                                    </div>
                                    <span>Total des détections</span>
                                    <strong>{total}</strong>
                                </div>

                                <div className="ia-resume-card">
                                    <div className="ia-resume-icon">
                                        <TrendingUp size={21} />
                                    </div>
                                    <span>Taux d'attention</span>
                                    <strong>
                                        {totalConnu ? `${tauxAttention}%` : "—"}
                                    </strong>
                                </div>

                                <div className="ia-resume-card">
                                    <div className="ia-resume-icon">
                                        <Brain size={21} />
                                    </div>
                                    <span>État le plus fréquent</span>
                                    <strong>
                                        {total
                                            ? statistiquesEtats.sort(
                                                (a, b) =>
                                                    b.nombre - a.nombre
                                            )[0].nombre > 0
                                                ? statistiquesEtats.sort(
                                                    (a, b) =>
                                                        b.nombre - a.nombre
                                                )[0].nom
                                                : "—"
                                            : "—"}
                                    </strong>
                                </div>
                            </div>

                            <div className="fiche-statistiques-grid">
                                <section className="fiche-panel">
                                    <div className="fiche-panel-title">
                                        <Activity size={20} />
                                        <h3>Répartition de l'attention</h3>
                                    </div>

                                    {total === 0 ? (
                                        <p className="ia-no-data">
                                            Aucune détection enregistrée pour
                                            cette séance.
                                        </p>
                                    ) : (
                                        <div className="attention-stat-list">
                                            {statistiquesEtats.map((stat) => (
                                                <div
                                                    className="attention-stat"
                                                    key={stat.nom}
                                                >
                                                    <div className="attention-stat-label">
                                                        <span>{stat.nom}</span>
                                                        <strong>
                                                            {stat.nombre} (
                                                            {stat.pourcentage}%)
                                                        </strong>
                                                    </div>

                                                    <div className="attention-bar">
                                                        <div
                                                            className={`attention-bar-fill ${stat.nom.toLowerCase()}`}
                                                            style={{
                                                                width: `${stat.pourcentage}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                <section className="fiche-panel">
                                    <div className="fiche-panel-title">
                                        <Smile size={20} />
                                        <h3>Émotions détectées</h3>
                                    </div>

                                    {emotions.length === 0 ? (
                                        <p className="ia-no-data">
                                            Aucune émotion enregistrée.
                                        </p>
                                    ) : (
                                        <div className="ia-categories-list">
                                            {emotions.map(([nom, nombre]) => (
                                                <div
                                                    className="ia-category-row"
                                                    key={nom}
                                                >
                                                    <span>{nom}</span>
                                                    <strong>{nombre}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                <section className="fiche-panel">
                                    <div className="fiche-panel-title">
                                        <Brain size={20} />
                                        <h3>Engagement détecté</h3>
                                    </div>

                                    {engagements.length === 0 ? (
                                        <p className="ia-no-data">
                                            Aucune donnée d'engagement
                                            enregistrée.
                                        </p>
                                    ) : (
                                        <div className="ia-categories-list">
                                            {engagements.map(([nom, nombre]) => (
                                                <div
                                                    className="ia-category-row"
                                                    key={nom}
                                                >
                                                    <span>{nom}</span>
                                                    <strong>{nombre}</strong>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            </div>

                            <section className="fiche-panel postures-panel">
                                <div className="fiche-panel-title">
                                    <Activity size={20} />
                                    <h3>Postures détectées</h3>
                                </div>

                                <div className="postures-grid">
                                    {statistiquesPostures.map(([nom, nombre]) => (
                                        <div className="posture-card" key={nom}>
                                            <span>
                                                {nom === "hand-raising"
                                                    ? "🙋 Main levée"
                                                    : nom === "read"
                                                        ? "📖 Lecture"
                                                        : "✍️ Écriture"}
                                            </span>
                                            <strong>{nombre}</strong>
                                            <small>détections</small>
                                        </div>
                                    ))}
                                </div>

                                <div className="postures-total">
                                    Total des détections de posture :
                                    <strong>{historiquePostures.length}</strong>
                                </div>

                                {historiquePostures.length === 0 ? (
                                    <p className="ia-no-data">
                                        Aucune posture enregistrée pour cette séance.
                                    </p>
                                ) : (
                                    <div className="historique-table-wrap">
                                        <table className="historique-table">
                                            <thead>
                                                <tr>
                                                    <th>Date et heure</th>
                                                    <th>Posture</th>
                                                    <th>Confiance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {[...historiquePostures]
                                                    .sort(
                                                        (a, b) =>
                                                            new Date(b.dateDetection) -
                                                            new Date(a.dateDetection)
                                                    )
                                                    .map((posture) => (
                                                        <tr key={posture.id}>
                                                            <td>{dateLisible(posture.dateDetection)}</td>
                                                            <td>
                                                                {posture.classePosture === "hand-raising"
                                                                    ? "Main levée"
                                                                    : posture.classePosture === "read"
                                                                        ? "Lecture"
                                                                        : posture.classePosture === "write"
                                                                            ? "Écriture"
                                                                            : posture.classePosture}
                                                            </td>
                                                            <td>
                                                                {(Number(posture.confiance) * 100).toFixed(1)}%
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>

                            <section className="fiche-panel historique-panel">
                                <div className="fiche-panel-title">
                                    <Clock size={20} />
                                    <h3>Historique chronologique</h3>
                                </div>

                                {detectionsTriees.length === 0 ? (
                                    <p className="ia-no-data">
                                        Aucun historique disponible.
                                    </p>
                                ) : (
                                    <div className="historique-table-wrap">
                                        <table className="historique-table">
                                            <thead>
                                                <tr>
                                                    <th>Date et heure</th>
                                                    <th>Attention</th>
                                                    <th>Émotion</th>
                                                    <th>Engagement</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {detectionsTriees.map(
                                                    (detection) => (
                                                        <tr
                                                            key={detection.id}
                                                        >
                                                            <td>
                                                                {dateLisible(
                                                                    detection.dateDetection
                                                                )}
                                                            </td>
                                                            <td>
                                                                <span
                                                                    className={`etat-badge ${String(
                                                                        detection.etatAttention ||
                                                                        ""
                                                                    ).toLowerCase()}`}
                                                                >
                                                                    {detection.etatAttention ||
                                                                        "—"}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {detection.emotion ||
                                                                    "—"}
                                                            </td>
                                                            <td>
                                                                {detection.engagement ||
                                                                    "—"}
                                                            </td>
                                                        </tr>
                                                    )
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>

                            <div className="fiche-info-limitation">
                                <Eye size={18} />
                                <p>
                                    Les statistiques affichées correspondent
                                    aux informations actuellement enregistrées
                                    dans la base de données. Les données de
                                    posture, de regard et d'orientation de la
                                    tête seront affichées après leur
                                    intégration dans la sauvegarde IA.
                                </p>
                            </div>
                        </>
                    )}
                </>
            )}
        </div>
    );
}

export default MesClasses;
