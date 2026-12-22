import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaEnvelope,
  FaLock,
  FaEye,
  FaEyeSlash,
  FaArrowRight,
  FaArrowLeft,
  FaExclamationTriangle,
  FaBullseye,
  FaDoorOpen,
  FaSignal,
  FaClipboardCheck,
} from 'react-icons/fa';
import './login.css';


function Login() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();


  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!identifier || !password) {
      setError('Veuillez remplir tous les champs.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        const isDisabled = data.message?.toLowerCase().includes('désactivé');
        setError(
          isDisabled
            ? '🚫 ' + data.message
            : data.message || 'Identifiant ou mot de passe incorrect'
        );
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('role', data.role);
      localStorage.setItem('userId', data.user?.id || data.id);
      localStorage.setItem('nom', data.nom);
      localStorage.setItem('prenom', data.prenom);
      localStorage.setItem('institutId', data.institutId);

      if (data.user && data.user.institut) {
        localStorage.setItem('institutId', data.user.institut.id);
        localStorage.setItem('institutNom', data.user.institut.nom);
        localStorage.setItem('institutLogo', data.user.institut.logo || '');
      } else if (data.institutId) {
        localStorage.setItem('institutId', data.institutId);
        localStorage.setItem('institutNom', data.institutNom || 'Mon Institut');
      }

      if (data.user && data.user.departement) {
        localStorage.setItem('departementId', data.user.departement.id);
        localStorage.setItem('departementNom', data.user.departement.nom);
      } else if (data.departementId) {
        localStorage.setItem('departementId', data.departementId);
        localStorage.setItem('departementNom', data.departementNom || '');
      }

      sessionStorage.setItem('showWelcome', 'true');

      if (data.role === 'super_admin') {
        window.location.href = '/dashboard/super_admin';
      } else if (data.role === 'admin') {
        window.location.href = '/dashboard/admin';
      } else if (data.role === 'responsable') {
        window.location.href = '/dashboard/responsable';
      } else {
        window.location.href = '/dashboard/enseignant';
      }
    } catch (err) {
      setError('Erreur de connexion au serveur.');
    } finally {
      setLoading(false);
    }
  };


  // Redirige vers la page "Mot de passe oublié"
  const goToForgotPassword = () => {
    navigate('/forgot-password', { state: { identifier } });
  };


  return (
    <div className="login-page lg-enter">
      {/* Panneau gauche — présentation */}
      <aside className="lg-left" aria-label="Présentation de SmartClass">
        <div className="lg-left-top">
          <div className="lg-status">
            <span className="lg-status-dot" aria-hidden="true" />
            <span>Système actif</span>
          </div>
          <h2 className="lg-brand-title">SmartClass</h2>
          <p className="lg-brand-tagline">
            Surveillance intelligente de l'attention en salle, données en direct et suivi pédagogique unifié.
          </p>
        </div>

        <div className="lg-radar-wrap" aria-hidden="true">
          <div className="lg-radar">
            <span className="lg-radar-ring" />
            <span className="lg-radar-ring ring-2" />
            <span className="lg-radar-ring ring-3" />
            <span className="lg-radar-sweep" />
            <span className="lg-radar-dot d1" />
            <span className="lg-radar-dot d2" />
            <span className="lg-radar-dot d3" />
            <span className="lg-radar-dot d4" />
          </div>
        </div>

        <ul className="lg-features">
          <li className="lg-feature">
            <span className="lg-feature-icon"><FaBullseye aria-hidden="true" /></span>
            Analyse d'Attention
          </li>
          <li className="lg-feature">
            <span className="lg-feature-icon"><FaDoorOpen aria-hidden="true" /></span>
            Salles Intelligentes
          </li>
          <li className="lg-feature">
            <span className="lg-feature-icon"><FaSignal aria-hidden="true" /></span>
            Données en Direct
          </li>
          <li className="lg-feature">
            <span className="lg-feature-icon"><FaClipboardCheck aria-hidden="true" /></span>
            Suivi Pédagogique
          </li>
        </ul>
      </aside>


      {/* Panneau droit — formulaire */}
      <main className="lg-right">
        <div className="lg-right-inner">
          <section className="lg-card" aria-labelledby="lg-login-title">
            <header className="lg-header">
              <h1 id="lg-login-title" className="lg-title">Connexion</h1>
              <p className="lg-subtitle">Accédez à votre tableau de bord</p>
            </header>

            <form className="lg-form" onSubmit={handleSubmit}>
              <div className="lg-field">
                <label className="lg-label" htmlFor="lg-identifier">Adresse Email</label>
                <div className="lg-input-wrap">
                  <FaEnvelope className="lg-input-icon" aria-hidden="true" />
                  <input
                    id="lg-identifier"
                    type="text"
                    className="lg-input"
                    placeholder="Email ou nom d'utilisateur"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                  />
                </div>
              </div>

              <div className="lg-field">
                <label className="lg-label" htmlFor="lg-password">Mot de passe</label>
                <div className="lg-input-wrap">
                  <FaLock className="lg-input-icon" aria-hidden="true" />
                  <input
                    id="lg-password"
                    type={showPassword ? 'text' : 'password'}
                    className="lg-input lg-input--toggle"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="lg-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  >
                    {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="lg-forgot-row">
                <button type="button" className="lg-link-btn" onClick={goToForgotPassword}>
                  Mot de passe oublié ?
                </button>
              </div>

              {error && (
                <div className="lg-alert lg-alert--error" role="alert">
                  <FaExclamationTriangle aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className={`lg-submit ${loading ? 'is-loading' : ''}`}
                disabled={loading}
                aria-busy={loading}
              >
                {loading ? (
                  <span className="lg-spinner" aria-hidden="true" />
                ) : (
                  <>
                    Se connecter
                    <FaArrowRight className="lg-submit-arrow" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          </section>

          <button type="button" className="lg-back" onClick={() => navigate('/')}>
            <FaArrowLeft aria-hidden="true" />
            Retour à l'accueil
          </button>

          <p className="lg-footer">
            SmartClass © 2026 — Système de surveillance intelligent
          </p>
        </div>
      </main>
    </div>
  );
}


export default Login;