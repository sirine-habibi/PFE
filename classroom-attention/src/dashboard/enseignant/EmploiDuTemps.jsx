import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, DoorOpen, Users } from "lucide-react";
import "./EmploiDuTemps.css";

const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const H_DEBUT = 8;
const H_FIN = 18;
const PX_HEURE = 64;

const TYPES = { cours: "Cours", td: "TD", tp: "TP" };

const toMin = (t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
};

const lundiDe = (date) => {
    const d = new Date(date);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    d.setHours(0, 0, 0, 0);
    return d;
};
// Place côte à côte les séances qui se chevauchent
const placer = (liste) => {
    const tri = liste.map((s) => ({ ...s })).sort((a, b) => toMin(a.debut) - toMin(b.debut));
    const res = [];
    let groupe = [];
    let fin = -1;

    const vider = () => {
        const cols = [];
        groupe.forEach((s) => {
            let c = cols.findIndex((f) => f <= toMin(s.debut));
            if (c === -1) { c = cols.length; cols.push(0); }
            cols[c] = toMin(s.fin);
            s.col = c;
        });
        groupe.forEach((s) => res.push({ ...s, nbCols: cols.length }));
        groupe = [];
    };

    tri.forEach((s) => {
        if (groupe.length && toMin(s.debut) >= fin) { vider(); fin = -1; }
        groupe.push(s);
        fin = Math.max(fin, toMin(s.fin));
    });
    if (groupe.length) vider();
    return res;
};

export default function EmploiDuTemps() {
    const [semaine, setSemaine] = useState(0);
    const [seances, setSeances] = useState([]);

    useEffect(() => {
        fetch("http://localhost:3000/enseignant/emploi", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
            .then((r) => (r.ok ? r.json() : []))
            .then(setSeances)
            .catch(() => setSeances([]));
    }, []);

    const lundi = lundiDe(new Date());
    lundi.setDate(lundi.getDate() + semaine * 7);
    const dates = JOURS.map((_, i) => {
        const d = new Date(lundi);
        d.setDate(lundi.getDate() + i);
        return d;
    });

    const maintenant = new Date();
    const jourActuel = semaine === 0 ? (maintenant.getDay() + 6) % 7 : -1;
    const minActuelle = maintenant.getHours() * 60 + maintenant.getMinutes();
    const heures = Array.from({ length: H_FIN - H_DEBUT }, (_, i) => H_DEBUT + i);
    const hauteur = (H_FIN - H_DEBUT) * PX_HEURE;

    const titre = `${dates[0].toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} – ${dates[5].toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;
    const totalHeures = seances.reduce((s, c) => s + (toMin(c.fin) - toMin(c.debut)) / 60, 0);

    return (
        <article className="ens-card edt">
            <div className="edt-head">
                <div>
                    <h2>Emploi du temps</h2>
                    <span className="ens-sub">{titre} · {seances.length} séances · {totalHeures} h</span>
                </div>
                <div className="edt-controls">
                    <div className="edt-legend">
                        {Object.entries(TYPES).map(([k, v]) => (
                            <span key={k} className={`t-${k}`}><i />{v}</span>
                        ))}
                    </div>
                    <button className="edt-btn" onClick={() => setSemaine(semaine - 1)} aria-label="Semaine précédente">
                        <ChevronLeft size={16} />
                    </button>
                    <button className="edt-btn edt-today" onClick={() => setSemaine(0)} disabled={semaine === 0}>
                        Aujourd'hui
                    </button>
                    <button className="edt-btn" onClick={() => setSemaine(semaine + 1)} aria-label="Semaine suivante">
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>

            <div className="edt-scroll">
                <div className="edt-grid">
                    <div className="edt-corner" />
                    {dates.map((d, i) => (
                        <div key={i} className={`edt-day-head ${i === jourActuel ? "today" : ""}`}>
                            <span>{JOURS[i]}</span>
                            <strong>{d.getDate()}</strong>
                        </div>
                    ))}

                    <div className="edt-hours" style={{ height: hauteur }}>
                        {heures.map((h) => (
                            <span key={h} style={{ top: (h - H_DEBUT) * PX_HEURE }}>{String(h).padStart(2, "0")}:00</span>
                        ))}
                    </div>

                    {JOURS.map((_, i) => (
                        <div key={i} className={`edt-col ${i === jourActuel ? "today" : ""}`} style={{ height: hauteur }}>
                            {i === jourActuel && minActuelle >= H_DEBUT * 60 && minActuelle <= H_FIN * 60 && (
                                <div className="edt-now" style={{ top: ((minActuelle - H_DEBUT * 60) / 60) * PX_HEURE }} />
                            )}
                            {placer(seances.filter((s) => s.jour === i)).map((s) => {
                                const h = Math.max(((toMin(s.fin) - toMin(s.debut)) / 60) * PX_HEURE - 4, 24);
                                const compact = h < 56;
                                return (
                                    <div
                                        key={s.id}
                                        className={`edt-slot t-${s.type} ${compact ? "compact" : ""}`}
                                        title={`${s.matiere}\n${s.debut} – ${s.fin}\n${s.classe} · ${s.salle}`}
                                        style={{
                                            top: ((toMin(s.debut) - H_DEBUT * 60) / 60) * PX_HEURE,
                                            height: h,
                                            left: `calc(${(s.col / s.nbCols) * 100}% + 4px)`,
                                            width: `calc(${100 / s.nbCols}% - 8px)`,
                                            right: "auto",
                                        }}
                                    >
                                        <strong>{s.matiere}</strong>
                                        <span className="edt-time">{s.debut} – {s.fin}</span>
                                        {!compact && (
                                            <>
                                                <span className="edt-meta"><Users size={12} />{s.classe}</span>
                                                <span className="edt-meta"><DoorOpen size={12} />{s.salle}</span>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </article>
    );
}