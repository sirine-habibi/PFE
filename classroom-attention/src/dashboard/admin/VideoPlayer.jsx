import React, { useEffect, useRef, useState } from 'react';
import './VideoPlayer.css';

function VideoPlayer({ camera }) {
  const videoRef = useRef(null);
  const token = localStorage.getItem('token');

  const [etat, setEtat] = useState('démarrage');
  const [messageErreur, setMessageErreur] = useState('');

  const demarrerStream = async (estAnnule) => {
    try {
      setEtat('démarrage');
      setMessageErreur('');
      console.log('🎬 Démarrage stream pour:', camera.nom);

      // ✅ Le backend récupère lui-même l'URL RTSP depuis la BDD (sécurité)
      const reponse = await fetch(
        `http://localhost:3000/stream/start/${camera.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!reponse.ok) {
        const err = await reponse.json().catch(() => ({}));
        throw new Error(err.message || 'Backend a refusé le stream');
      }

      const donnees = await reponse.json();
      console.log('✅ Stream ajouté:', donnees.streamName);

      console.log('⏳ Attente initialisation FFmpeg (3s)...');
      await new Promise((resolve) => setTimeout(resolve, 3000));

      // ✅ Vérifie si le composant a été démonté pendant l'attente
      if (estAnnule()) {
        console.log('⛔ Stream annulé (composant démonté)');
        return;
      }

      const videoUrl = `http://localhost:1984/api/stream.mp4?src=${donnees.streamName}`;
      console.log('📺 Chargement URL vidéo:', videoUrl);

      if (videoRef.current) {
        videoRef.current.src = videoUrl;

        // ✅ Timeout de sécurité (15s max avant erreur)
        const timeoutId = setTimeout(() => {
          if (!estAnnule()) {
            setEtat((prevEtat) => {
              if (prevEtat !== 'actif') {
                setMessageErreur('Le flux met trop de temps à répondre.');
                return 'erreur';
              }
              return prevEtat;
            });
          }
        }, 15000);

        videoRef.current.onloadeddata = () => {
          clearTimeout(timeoutId);
          if (!estAnnule()) {
            console.log('✅ Vidéo chargée !');
            setEtat('actif');
          }
        };

        videoRef.current.onerror = (e) => {
          clearTimeout(timeoutId);
          if (!estAnnule()) {
            console.error('❌ Erreur vidéo:', e);
            setEtat('erreur');
            setMessageErreur('Impossible de charger la vidéo');
          }
        };

        videoRef.current.play().catch((err) => {
          console.error('❌ Erreur play (autoplay bloqué ?):', err);
        });
      }
    } catch (erreur) {
      if (!estAnnule()) {
        console.error('❌ Erreur:', erreur);
        setEtat('erreur');
        setMessageErreur(erreur.message);
      }
    }
  };

  const arreterStream = async () => {
    console.log('🛑 Arrêt du stream...');

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }

    try {
      await fetch(
        `http://localhost:3000/stream/stop/${camera.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error('Erreur arrêt:', err);
    }
  };

  useEffect(() => {
    let annule = false; // ✅ Flag anti race-condition

    // ✅ Court-circuit si déjà connue en panne (WebSocket monitoring)
    if (camera.etat === 'panne') {
      setEtat('erreur');
      setMessageErreur('Cette caméra a été détectée hors ligne par le système de surveillance.');
      return () => {
        annule = true;
      };
    }

    demarrerStream(() => annule);

    return () => {
      annule = true;
      arreterStream();
    };
    // eslint-disable-next-line
  }, [camera.id]);

  const relancer = () => {
    let annule = false;
    demarrerStream(() => annule);
  };

  return (
    <div className="vp-conteneur">

      {etat === 'démarrage' && (
        <div className="vp-ecran-chargement">
          <div className="vp-spinner"></div>
          <p className="vp-texte-chargement">Connexion à {camera.nom}...</p>
          <p className="vp-conseil">📺 Chargement du flux vidéo</p>
        </div>
      )}

      {etat === 'erreur' && (
        <div className="vp-ecran-erreur">
          <p style={{ fontSize: '3rem', margin: 0 }}>⚠️</p>
          <h4 style={{ color: '#ff4a5a', margin: 0 }}>Flux indisponible</h4>
          <p className="vp-texte-erreur">{messageErreur}</p>

          <div className="vp-boite-details">
            <p style={{ margin: '0.3rem 0' }}><strong>Caméra :</strong> {camera.nom}</p>
          </div>

          <p className="vp-conseil">💡 Vérifiez que go2rtc est démarré</p>

          <button className="vp-bouton-reessayer" onClick={relancer}>
            🔄 Réessayer
          </button>
        </div>
      )}

      <video
        ref={videoRef}
        autoPlay
        playsInline
        controls
        muted // ✅ CORRIGÉ : autorise l'autoplay
        className="vp-video"
        style={{ display: etat === 'actif' ? 'block' : 'none' }}
      />

      {etat === 'actif' && (
        <div className="vp-badge-live">
          <div className="vp-pulse-rouge"></div>
          <span>LIVE</span>
        </div>
      )}
    </div>
  );
}

export default VideoPlayer;