import { useState, useEffect } from "react";
import { Search, BookOpen, CalendarDays } from "lucide-react";
import "./MesClasses.css";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const TYPES = { cours: "Cours", td: "TD", tp: "TP" };
const API = "http://localhost:3000/enseignant";
const entetes = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

export default function MesClasses() {
    const [classes, setClasses] = useState([]);
    const [seances, setSeances] = useState([]);
    const [chargement, setChargement] = useState(true);
    const [recherche, setRecherche] = useState("");
    const [choisie, setChoisie] = useState(null);
    const [etudiants, setEtudiants] = useState([]);
    useEffect(() => {
        Promise.all([
            fetch(`${API}/classes`, { headers: entetes() }).then((r) => (r.ok ? r.json() : [])),
            fetch(`${API}/emploi`, { headers: entetes() }).then((r) => (r.ok ? r.json() : [])),
        ])
            .then(([c, s]) => {
                setClasses(c);
                setSeances(s);
                if (c.length) setChoisie(c[0].id);
            })
            .catch(() => { })
            .finally(() => setChargement(false));
    }, []);
    useEffect(() => {
        if (!choisie) return;
        fetch(`${API}/classes/${choisie}/etudiants`, { headers: entetes() })
            .then((r) => (r.ok ? r.json() : []))
            .then(setEtudiants)
            .catch(() => setEtudiants([]));
    }, [choisie]);
    const visibles = classes.filter((c) => c.nom.toLowerCase().includes(recherche.toLowerCase()));
    const classe = classes.find((c) => c.id === choisie);
    const seancesClasse = seances
        .filter((s) => classe && s.classeId === classe.id)
        .sort((a, b) => a.jour - b.jour || a.debut.localeCompare(b.debut));

    if (chargement) return <p className="cls-none">Chargement…</p>;

    if (classes.length === 0) {
        return (
            <article className="ens-card ens-empty">
                <h2>Aucune classe</h2>
                <p>Aucun créneau ne vous est encore attribué dans l'emploi du temps.</p>
            </article>
        );
    }

    return (
        <>
            <div className="cls-top">
                <div>
                    <h2>Mes classes</h2>
                    <span className="ens-sub">{classes.length} classe(s) · {seances.length} séances par semaine</span>
                </div>
                <label className="ens-search">
                    <Search size={16} />
                    <input placeholder="Filtrer une classe…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
                </label>
            </div>

            <section className="cls-grid">
                {visibles.map((c) => (
                    <button
                        key={c.id}
                        className={`ens-card cls-card ${c.id === choisie ? "active" : ""}`}
                        onClick={() => setChoisie(c.id)}
                    >
                        <strong>{c.nom}</strong>
                        <span className="cls-filiere">{c.filiere || "—"}</span>
                        <div className="cls-meta">
                            <span><BookOpen size={13} />{c.matieres.join(", ")}</span>
                            <span><CalendarDays size={13} />{c.nbSeances} séance(s) / semaine</span>
                        </div>
                    </button>
                ))}
                {visibles.length === 0 && <p className="cls-none">Aucune classe ne correspond.</p>}
            </section>

            {classe && (
                <>
                    <article className="ens-card">
                        <div className="ens-card-head">
                            <div>
                                <h2>{classe.nom} · séances de la semaine</h2>
                                <span className="ens-sub">{classe.filiere}</span>
                            </div>
                        </div>
                        <div className="ens-table-wrap">
                            <table className="ens-table">
                                <thead>
                                    <tr><th>Jour</th><th>Horaire</th><th>Matière</th><th>Salle</th><th>Type</th></tr>
                                </thead>
                                <tbody>
                                    {seancesClasse.map((s) => (
                                        <tr key={s.id}>
                                            <td className="strong">{JOURS[s.jour]}</td>
                                            <td className="mono">{s.debut} – {s.fin}</td>
                                            <td>{s.matiere}</td>
                                            <td>{s.salle}</td>
                                            <td><span className={`cls-type ${s.type}`}>{TYPES[s.type]}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </article>

                    <article className="ens-card">
                        <div className="ens-card-head">
                            <div>
                                <h2>{classe.nom} · étudiants</h2>
                                <span className="ens-sub">{etudiants.length} étudiant(s)</span>
                            </div>
                        </div>
                        <div className="ens-table-wrap">
                            <table className="ens-table">
                                <thead>
                                    <tr><th>Étudiant</th><th>Identifiant</th><th>Email</th></tr>
                                </thead>
                                <tbody>
                                    {etudiants.map((e) => (
                                        <tr key={e.id}>
                                            <td className="strong">{e.prenom} {e.nom}</td>
                                            <td>{e.identifiant}</td>
                                            <td>{e.email}</td>
                                        </tr>
                                    ))}
                                    {etudiants.length === 0 && (
                                        <tr><td colSpan={3}>Aucun étudiant affecté à cette classe.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </article>
                </>
            )}
        </>
    );
}