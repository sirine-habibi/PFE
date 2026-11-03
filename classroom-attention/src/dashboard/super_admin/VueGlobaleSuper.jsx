import React, { useState, useMemo } from "react";
import {
  School,
  Users,
  Activity,
  MapPin,
  ArrowUpRight,
  X,
  TrendingUp,
  Building2,
  Globe,
  Award,
  BarChart3
} from "lucide-react";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";
import "./VueGlobaleSuper.css";

const geoUrl = "/data/tunisie.json";

const VueGlobaleSuper = ({ setActivePage, data }) => {
  const [selectedInstitut, setSelectedInstitut] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);

  const stats = {
    instituts: data?.instituts || 0,
    admins: data?.admins || 0,
    onlineAdmins: data?.onlineAdmins || 0,
  };

  // ✅ Calcul des statistiques par ville
  const statsParVille = useMemo(() => {
    if (!data?.locations) return [];

    const villesMap = {};
    data.locations.forEach((inst) => {
      const ville = inst.ville || "Non définie";
      if (!villesMap[ville]) {
        villesMap[ville] = {
          ville,
          count: 0,
          instituts: [],
        };
      }
      villesMap[ville].count++;
      villesMap[ville].instituts.push(inst.nom);
    });

    return Object.values(villesMap).sort((a, b) => b.count - a.count);
  }, [data]);

  // ✅ Total avec coordonnées
  const totalGeolocalises = data?.locations?.filter(i => i.latitude && i.longitude).length || 0;
  const totalSansCoords = (data?.locations?.length || 0) - totalGeolocalises;
  const pourcentageGeoloc = data?.locations?.length
    ? Math.round((totalGeolocalises / data.locations.length) * 100)
    : 0;

  return (
    <div className="vg-container">
      {/* STATS */}
      <div className="vg-stats-grid">
        <div className="vg-card" onClick={() => setActivePage("instituts")}>
          <div className="vg-card-icon"><School size={22} /></div>
          <div className="vg-card-content">
            <p className="vg-label">Instituts</p>
            <h3 className="vg-value">{stats.instituts}</h3>
          </div>
          <div className="vg-card-badge">Total</div>
        </div>

        <div className="vg-card" onClick={() => setActivePage("admins")}>
          <div className="vg-card-icon"><Users size={22} /></div>
          <div className="vg-card-content">
            <p className="vg-label">Administrateurs</p>
            <h3 className="vg-value">{stats.admins}</h3>
          </div>
          <div className="vg-card-badge">Inscrits</div>
        </div>

        <div className="vg-card">
          <div className="vg-card-icon pulse-animation"><Activity size={22} /></div>
          <div className="vg-card-content">
            <p className="vg-label">Admins Actifs</p>
            <h3 className="vg-value">{stats.onlineAdmins}</h3>
          </div>
          <div className="vg-card-badge online">Live</div>
        </div>
      </div>

      {/* CARTE + PANEL */}
      <div className="vg-main-layout">
        <div className="vg-map-section">
          <div className="vg-section-header">
            <div className="vg-title-group">
              <MapPin size={18} />
              <span>Répartition par Gouvernorat (Tunisie)</span>
            </div>
            <button
              className="vg-export-btn"
              onClick={() => setShowDetailsModal(true)}
            >
              <BarChart3 size={14} style={{ marginRight: 6 }} />
              Détails
            </button>
          </div>

          <div className="vg-map-canvas" onClick={() => setSelectedInstitut(null)}>
            <ComposableMap
              projection="geoMercator"
              projectionConfig={{ scale: 4200, center: [9.5, 34] }}
              style={{ width: "100%", height: "100%" }}
            >
              <Geographies geography={geoUrl}>
                {({ geographies }) =>
                  geographies.map((geo) => (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      style={{
                        default: {
                          fill: "#14161b",
                          stroke: "#2a2520",
                          strokeWidth: 0.7,
                          outline: "none"
                        },
                        hover: {
                          fill: "#1e1a16",
                          stroke: "#d99a5b",
                          strokeWidth: 1,
                          outline: "none",
                          cursor: "pointer"
                        },
                        pressed: {
                          fill: "#2a1f14",
                          outline: "none"
                        },
                      }}
                    />
                  ))
                }
              </Geographies>

              {data?.locations?.map((inst, index) => {
                if (!inst.longitude || !inst.latitude) return null;
                const isSelected = selectedInstitut?.nom === inst.nom;
                return (
                  <Marker
                    key={index}
                    coordinates={[inst.longitude, inst.latitude]}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedInstitut(inst);
                    }}
                  >
                    <g style={{ cursor: "pointer" }}>
                      <circle
                        r={isSelected ? 12 : 7}
                        fill={
                          isSelected
                            ? "rgba(217, 154, 91, 0.35)"
                            : "rgba(181, 114, 60, 0.2)"
                        }
                        className={!isSelected ? "pulse-animation" : ""}
                      />
                      <circle
                        r={4}
                        fill={isSelected ? "#ffffff" : "#d99a5b"}
                        stroke={isSelected ? "#d99a5b" : "rgba(217,154,91,0.5)"}
                        strokeWidth={1.5}
                      />
                    </g>
                    <title>{inst.nom}</title>
                  </Marker>

                );
              })}
            </ComposableMap>

            {selectedInstitut && (
              <div className="vg-popup" onClick={(e) => e.stopPropagation()}>
                <School size={18} />
                <div>
                  <div className="vg-popup-title">{selectedInstitut.nom}</div>
                  <div className="vg-popup-sub">📍 {selectedInstitut.ville}</div>
                </div>
                <button onClick={() => setSelectedInstitut(null)}>
                  <X size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* SIDE PANEL */}
        <div className="vg-side-panel">
          <div className="vg-quick-actions">
            <h4>Actions Rapides</h4>
            <button className="vg-btn-main" onClick={() => setActivePage("instituts")}>
              <ArrowUpRight size={16} /> Nouvel Institut
            </button>
            <button className="vg-btn-sub" onClick={() => setActivePage("admins")}>
              Gérer les Accès
            </button>
          </div>

          <div className="vg-activity-feed">
            <h4>Instituts sur la carte</h4>
            {data?.locations?.filter(i => i.latitude && i.longitude).length === 0 ? (
              <p style={{ color: "#8b8a9e", fontSize: "0.85rem", opacity: 0.6 }}>
                Aucun institut avec coordonnées
              </p>
            ) : (
              data?.locations?.filter(i => i.latitude && i.longitude).map((inst, index) => (
                <div
                  key={index}
                  className="vg-feed-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedInstitut(inst);
                  }}
                >
                  <div className="feed-dot"></div>
                  <p>{inst.nom}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ════════ MODALE DÉTAILS ════════ */}
      {showDetailsModal && (
        <div className="details-modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div className="details-modal-card" onClick={(e) => e.stopPropagation()}>

            {/* HEADER */}
            <div className="details-modal-header">
              <div>
                <div className="details-badge">
                  <span className="badge-dot"></span>
                  ANALYSE GÉOGRAPHIQUE
                </div>
                <h2>Répartition détaillée</h2>
                <p>Vue d'ensemble de tous les instituts en Tunisie</p>
              </div>
              <button
                className="btn-close-modal"
                onClick={() => setShowDetailsModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            {/* GRID STATS */}
            <div className="details-stats-grid">
              <div className="details-stat-box">
                <div className="stat-icon-box" style={{ background: 'rgba(168,85,247,0.12)', color: '#a855f7' }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <h3>{stats.instituts}</h3>
                  <p>Total Instituts</p>
                </div>
              </div>

              <div className="details-stat-box">
                <div className="stat-icon-box" style={{ background: 'rgba(34,197,94,0.1)', color: '#22c55e' }}>
                  <Globe size={20} />
                </div>
                <div>
                  <h3>{totalGeolocalises}</h3>
                  <p>Géolocalisés</p>
                </div>
              </div>

              <div className="details-stat-box">
                <div className="stat-icon-box" style={{ background: 'rgba(244,63,94,0.1)', color: '#f43f5e' }}>
                  <MapPin size={20} />
                </div>
                <div>
                  <h3>{totalSansCoords}</h3>
                  <p>Sans coordonnées</p>
                </div>
              </div>

              <div className="details-stat-box">
                <div className="stat-icon-box" style={{ background: 'rgba(245,197,24,0.12)', color: '#f5c518' }}>
                  <TrendingUp size={20} />
                </div>
                <div>
                  <h3>{pourcentageGeoloc}%</h3>
                  <p>Taux de localisation</p>
                </div>
              </div>
            </div>

            {/* SECTION : Top Villes */}
            <div className="details-section">
              <div className="section-title-row">
                <h3>
                  <Award size={16} />
                  Top Villes par nombre d'instituts
                </h3>
                <span className="counter-badge">{statsParVille.length} villes</span>
              </div>

              <div className="cities-list">
                {statsParVille.length > 0 ? (
                  statsParVille.map((item, index) => {
                    const percentage = (item.count / stats.instituts) * 100;
                    return (
                      <div key={index} className="city-item">
                        <div className="city-rank">#{index + 1}</div>
                        <div className="city-info">
                          <div className="city-header">
                            <span className="city-name">📍 {item.ville}</span>
                            <span className="city-count">
                              <strong>{item.count}</strong> institut(s)
                            </span>
                          </div>
                          <div className="progress-bar">
                            <div
                              className="progress-fill"
                              style={{ width: `${percentage}%` }}
                            ></div>
                          </div>
                          <div className="city-instituts">
                            {item.instituts.slice(0, 2).map((inst, i) => (
                              <span key={i} className="inst-pill">{inst}</span>
                            ))}
                            {item.instituts.length > 2 && (
                              <span className="inst-pill more">+{item.instituts.length - 2}</span>
                            )}
                          </div>
                        </div>
                        <div className="city-percentage">
                          {percentage.toFixed(0)}%
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="empty-msg">
                    <p>Aucune donnée disponible</p>
                  </div>
                )}
              </div>
            </div>

            {/* SECTION : Instituts sans coordonnées */}
            {totalSansCoords > 0 && (
              <div className="details-section">
                <div className="warning-banner">
                  <MapPin size={16} />
                  <div>
                    <strong>{totalSansCoords} institut(s)</strong> sans coordonnées GPS
                    <p>Ces instituts n'apparaissent pas sur la carte. Pensez à mettre à jour leur adresse.</p>
                  </div>
                </div>
              </div>
            )}

            {/* FOOTER */}
            <div className="details-modal-footer">
              <button
                className="btn-secondary-modal"
                onClick={() => setShowDetailsModal(false)}
              >
                Fermer
              </button>
              <button
                className="btn-primary-modal"
                onClick={() => {
                  setShowDetailsModal(false);
                  setActivePage("instituts");
                }}
              >
                <ArrowUpRight size={14} />
                Gérer les Instituts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VueGlobaleSuper;