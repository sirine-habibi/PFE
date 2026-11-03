import { useEffect, useState } from "react";
import axios from "axios";
import io from "socket.io-client";
import "./GestionReclamationsSuper.css";

const API_URL = "http://localhost:3000";
const socket = io(API_URL);

export default function GestionReclamationsSuper() {
  const [reclamations, setReclamations] = useState([]);
  const [stats, setStats] = useState(null);
  const [filterStatut, setFilterStatut] = useState("");
  const [selected, setSelected] = useState(null);
  const [reponse, setReponse] = useState("");

  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };
  const statutFilterLabels = {
    "": "Toutes",
    ouverte: "En attente",
    en_cours: "En cours",
    resolue: "Approuvée",
    rejetee: "Rejetée",
  };

  const fetchData = async () => {
    try {
      const params = filterStatut ? { statut: filterStatut } : {};
      const [recRes, statsRes] = await Promise.all([
        axios.get(`${API_URL}/reclamations`, { headers, params }),
        axios.get(`${API_URL}/reclamations/stats`, { headers }),
      ]);
      setReclamations(recRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterStatut]);

  useEffect(() => {
    socket.on("nouvelle_reclamation", () => {
      fetchData();
    });
    return () => socket.off("nouvelle_reclamation");
  }, []);

  const handleOpen = (rec) => {
    setSelected(rec);
    setReponse(rec.reponseSuperAdmin || "");
  };

  const handleRespond = async (statut) => {
    try {
      await axios.patch(
        `${API_URL}/reclamations/${selected.id}`,
        { statut, reponseSuperAdmin: reponse },
        { headers },
      );
      setSelected(null);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="sa-reclamations-page">
      <h1>Réclamations</h1>

      {stats && (
        <div className="sa-stats-row">
          <div className="sa-stat-card">
            <span>Total</span>
            <strong>{stats.total}</strong>
          </div>
          <div className="sa-stat-card orange">
            <span>En attente</span>
            <strong>{stats.ouvertes}</strong>
          </div>
          <div className="sa-stat-card blue">
            <span>En cours</span>
            <strong>{stats.enCours}</strong>
          </div>
          <div className="sa-stat-card green">
            <span>Approuvées</span>
            <strong>{stats.resolues}</strong>
          </div>
          <div className="sa-stat-card red">
            <span>Urgentes</span>
            <strong>{stats.urgentes}</strong>
          </div>
        </div>
      )}

      <div className="sa-filters">
        {["", "ouverte", "en_cours", "resolue", "rejetee"].map((s) => (
          <button
            key={s}
            className={filterStatut === s ? "active" : ""}
            onClick={() => setFilterStatut(s)}
          >
            {statutFilterLabels[s]}
          </button>
        ))}
      </div>

      <div className="sa-reclamations-table">
        {reclamations.length === 0 ? (
          <div className="sa-empty-state">
            Aucune réclamation pour ce filtre.
          </div>
        ) : (
          reclamations.map((r) => (
            <div
              key={r.id}
              className="sa-reclamation-row"
              onClick={() => handleOpen(r)}
            >
              <div className="sa-row-main">
                <span className={`sa-priorite-dot p-${r.priorite}`}></span>
                <div>
                  <h4>{r.titre}</h4>
                  <p>
                    {r.institutNom} · {r.admin?.nom || "Administrateur supprimé"}
                  </p>
                </div>
              </div>
              <span className={`sa-statut-tag s-${r.statut}`}>
                {statutFilterLabels[r.statut]}
              </span>
            </div>
          ))
        )}
      </div>

      {selected && (
        <div className="sa-modal-overlay" onClick={() => setSelected(null)}>
          <div className="sa-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{selected.titre}</h2>
            <p className="sa-modal-meta">
              {selected.institutNom} · {selected.categorie} · Priorité:{" "}
              {selected.priorite}
              {!selected.admin && " · Administrateur supprimé"}
            </p>
            <p className="sa-modal-desc">{selected.description}</p>

            <label>Réponse</label>
            <textarea
              rows={4}
              value={reponse}
              onChange={(e) => setReponse(e.target.value)}
              placeholder="Écrire une réponse à l'admin..."
            />

            <div className="sa-modal-actions">
              <button
                className="btn-en-cours"
                onClick={() => handleRespond("en_cours")}
              >
                Marquer en cours
              </button>
              <button
                className="btn-resolue"
                onClick={() => handleRespond("resolue")}
              >
                Résoudre
              </button>
              <button
                className="btn-rejetee"
                onClick={() => handleRespond("rejetee")}
              >
                Rejeter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}