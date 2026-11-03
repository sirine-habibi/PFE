import React, { useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';
import './Configuration.css';

const Configuration = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleGeocode = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3000/instituts/geocode-all');
      Swal.fire({
        background: '#0d0e12',
        color: '#eef0f3',
        confirmButtonColor: '#b5723c',
        title: 'Géocodage terminé !',
        text: response.data.message || 'Les coordonnées ont été synchronisées.',
        icon: 'success',
        customClass: { confirmButton: 'swal-custom-confirm-btn' }
      });
    } catch (error) {
      Swal.fire({
        background: '#0d0e12',
        color: '#eef0f3',
        confirmButtonColor: '#f43f5e',
        title: 'Erreur',
        text: 'Une erreur est survenue avec l\'API Nominatim.',
        icon: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="config-page">
      <div className="config-glow config-glow-1" />
      <div className="config-glow config-glow-2" />

      <div className="config-container">
        <div className="config-header">
          <button className="config-back-btn" onClick={() => navigate(-1)}>
            ← Retour
          </button>

          <h2 className="config-title">⚙️ Configuration Système</h2>
          <p className="config-subtitle">
            Pilotage et maintenance des paramètres globaux de SMART CLASS.
          </p>
        </div>

        <div className="config-card">
          <div className="config-card-header">
            <div className="config-card-icon">📍</div>
            <div>
              <h3 className="config-card-title">Base de données & Cartographie</h3>
              <p className="config-card-tag">API SYSTEM · OPENSTREETMAP NOMINATIM</p>
            </div>
          </div>

          <p className="config-card-desc">
            Si certains instituts n'apparaissent pas sur la carte de la <strong>Vue Globale</strong> (latitude et longitude manquantes), vous pouvez forcer la recherche et la synchronisation automatique de leurs coordonnées géographiques.
          </p>

          <button
            className={`config-btn ${loading ? 'is-loading' : ''}`}
            onClick={handleGeocode}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="config-spinner" />
                Synchronisation en cours...
              </>
            ) : '🔄 Lancer le géocodage automatique'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Configuration;