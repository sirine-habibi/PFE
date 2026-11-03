import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './login.css';


function Login({ onBack }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // --- Mot de passe oublié (flow en 3 étapes) ---
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'verify' | 'newPassword' | 'done'
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');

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
      } else if (data.institutId) {
        localStorage.setItem('institutId', data.institutId);
        localStorage.setItem('institutNom', data.institutNom || "Mon Institut");
      }
      if (data.user && data.user.institut) {
        localStorage.setItem('institutId', data.user.institut.id);
        localStorage.setItem('institutNom', data.user.institut.nom);
        localStorage.setItem('institutLogo', data.user.institut.logo || '');
      } else if (data.institutId) {
        localStorage.setItem('institutId', data.institutId);
        localStorage.setItem('institutNom', data.institutNom || "Mon Institut");
      }
      if (data.user && data.user.departement) {
        localStorage.setItem('departementId', data.user.departement.id);
        localStorage.setItem('departementNom', data.user.departement.nom);
      } else if (data.departementId) {
        localStorage.setItem('departementId', data.departementId);
        localStorage.setItem('departementNom', data.departementNom || "");
      }

      if (data.role === 'super_admin') {
        sessionStorage.setItem("showWelcome", "true");
        window.location.href = '/dashboard/super_admin';
      } else if (data.role === 'admin') {
        sessionStorage.setItem("showWelcome", "true");
        window.location.href = '/dashboard/admin';
      } else if (data.role === 'responsable') {
        sessionStorage.setItem("showWelcome", "true");
        window.location.href = '/dashboard/responsable';
      } else {
        sessionStorage.setItem("showWelcome", "true");
        window.location.href = '/dashboard/enseignant';
      }

    } catch (err) {
      setError('Erreur de connexion au serveur.');
    } finally {
      setLoading(false);
    }
  };

  // --- Ouvre la modale ---
  const openForgotModal = () => {
    setForgotError('');
    setForgotSuccess('');
    setForgotStep('request');
    setForgotIdentifier(identifier || '');
    setForgotCode('');
    setForgotNewPassword('');
    setForgotConfirmPassword('');
    setForgotOpen(true);
  };

  const closeForgotModal = () => {
    if (forgotLoading) return;
    setForgotOpen(false);
  };

  // Étape 1 — demande d'envoi du code par email
  const handleRequestCode = async (e) => {
    e.preventDefault();
    setForgotError('');

    if (!forgotIdentifier) {
      setForgotError('Veuillez saisir votre adresse email.');
      return;
    }

    setForgotLoading(true);
    try {
      const response = await fetch('http://localhost:3000/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setForgotError(data.message || "Cet email n'existe pas.");
        return;
      }

      setForgotStep('verify');
    } catch (err) {
      setForgotError('Erreur de connexion au serveur.');
    } finally {
      setForgotLoading(false);
    }
  };

  // ✅ Étape 2 — vérification du code SEUL (pas de mot de passe encore)
  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setForgotError('');

    if (!forgotCode || forgotCode.length !== 6) {
      setForgotError('Veuillez saisir le code à 6 chiffres.');
      return;
    }

    setForgotLoading(true);
    try {
      const response = await fetch('http://localhost:3000/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier,
          code: forgotCode,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setForgotError(data.message || 'Code invalide ou expiré.');
        return;
      }

      // ✅ Code correct → on affiche les champs mot de passe
      setForgotStep('newPassword');
    } catch (err) {
      setForgotError('Erreur de connexion au serveur.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Étape 3 — nouveau mot de passe (le code a déjà été vérifié)
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError('');

    if (forgotNewPassword.length < 8) {
      setForgotError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Les mots de passe ne correspondent pas.');
      return;
    }

    setForgotLoading(true);
    try {
      const response = await fetch('http://localhost:3000/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: forgotIdentifier,
          code: forgotCode,
          newPassword: forgotNewPassword,
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setForgotError(data.message || 'Une erreur est survenue.');
        return;
      }

      setForgotSuccess(data.message || 'Mot de passe réinitialisé avec succès.');
      setForgotStep('done');
    } catch (err) {
      setForgotError('Erreur de connexion au serveur.');
    } finally {
      setForgotLoading(false);
    }
  };

  // Renvoyer le code depuis l'étape verify
  const handleResendCode = async () => {
    setForgotError('');
    setForgotLoading(true);
    try {
      const response = await fetch('http://localhost:3000/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setForgotError(data.message || "Impossible de renvoyer le code.");
        return;
      }
      setForgotCode('');
      setForgotError('');
    } catch (err) {
      setForgotError('Erreur de connexion au serveur.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="login-page login-enter">
      {/* Panneau gauche — visuel */}
      <div className="login-left">
        <div className="login-left-overlay" />
        <div className="scan-radar">
          <div className="scan-ring" />
          <div className="scan-ring ring-2" />
          <div className="scan-ring ring-3" />
          <div className="scan-sweep" />
          <div className="scan-dot d1" />
          <div className="scan-dot d2" />
          <div className="scan-dot d3" />
          <div className="scan-dot d4" />
        </div>

        <div className="login-left-content">
          <div className="login-brand-mark">
            <span className="login-brand-dot" />
            <span className="login-brand-eyebrow">Système actif</span>
          </div>
          <h2 className="login-brand-title">SmartClass</h2>
          <p className="login-brand-tagline">
            Surveillance intelligente de l'attention en salle, données en direct et suivi pédagogique unifié.
          </p>
          <div className="badge-floating badge-1">Analyse d'Attention</div>
          <div className="badge-floating badge-2">Salles Intelligentes</div>
          <div className="badge-floating badge-3">Données en Direct</div>
          <div className="badge-floating badge-4">Suivi Pédagogique</div>
        </div>
      </div>

      {/* Panneau droit — formulaire */}
      <div className="login-right">
        <div className="login-form-wrapper">
          <div className="login-header">
            <h1 className="login-title">Connexion</h1>
            <p className="login-subtitle">Accédez à votre tableau de bord</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="input-group">
              <label className="input-label">Adresse Email</label>
              <div className="input-wrapper">
                <span className="input-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </span>
                <input
                  type="text"
                  className="login-input"
                  placeholder="Email ou nom d'utilisateur"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label">Mot de passe</label>
              <div className="input-wrapper">
                <span className="input-icon">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="login-input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="forgot-wrapper">
              <button type="button" className="forgot-link" onClick={openForgotModal}>
                Mot de passe oublié ?
              </button>
            </div>
            {error && <div className="error-message">⚠️ {error}</div>}

            <button type="submit" className={`login-submit-btn ${loading ? 'loading' : ''}`} disabled={loading}>
              {loading ? (
                <span className="spinner" />
              ) : (
                <>
                  Se connecter
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12" />
                    <polyline points="12 5 19 12 12 19" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="back-home" onClick={() => navigate('/')}>
            ← Retour à l'accueil
          </div>
          <p className="login-footer">
            SmartClass © 2026 — Système de surveillance intelligent
          </p>
        </div>
      </div>

      {/* Modale — Mot de passe oublié */}
      {forgotOpen && (
        <div className="forgot-modal-overlay" onClick={closeForgotModal}>
          <div className="forgot-modal" onClick={(e) => e.stopPropagation()}>

            {/* Étape 1 — email */}
            {forgotStep === 'request' && (
              <>
                <h3 className="forgot-modal-title">Mot de passe oublié</h3>
                <p className="forgot-modal-subtitle">
                  Saisissez votre adresse email. Un code de vérification vous sera envoyé.
                </p>

                <form onSubmit={handleRequestCode}>
                  <div className="input-group">
                    <label className="input-label">Adresse email</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                      </span>
                      <input
                        type="text"
                        className="login-input"
                        placeholder="votre@email.com"
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        autoFocus
                      />
                    </div>
                  </div>

                  {forgotError && <div className="error-message" style={{ marginTop: 14 }}>⚠️ {forgotError}</div>}

                  <div className="forgot-modal-actions">
                    <button type="button" className="forgot-modal-cancel" onClick={closeForgotModal}>
                      Annuler
                    </button>
                    <button type="submit" className="forgot-modal-submit" disabled={forgotLoading}>
                      {forgotLoading ? <span className="spinner" /> : 'Envoyer le code'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* ✅ Étape 2 — SEULEMENT le code */}
            {forgotStep === 'verify' && (
              <>
                <h3 className="forgot-modal-title">Vérification</h3>
                <p className="forgot-modal-subtitle">
                  Un code à 6 chiffres a été envoyé à <strong>{forgotIdentifier}</strong>.
                </p>

                <form onSubmit={handleVerifyCode}>
                  <div className="input-group">
                    <label className="input-label">Code de vérification</label>
                    <div className="input-wrapper">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        className="login-input"
                        style={{ paddingLeft: 16, letterSpacing: '4px', textAlign: 'center' }}
                        placeholder="000000"
                        value={forgotCode}
                        onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, ''))}
                        autoFocus
                      />
                    </div>
                  </div>

                  {forgotError && <div className="error-message" style={{ marginTop: 14 }}>⚠️ {forgotError}</div>}

                  <button
                    type="button"
                    className="forgot-link"
                    style={{ marginTop: 12 }}
                    onClick={handleResendCode}
                    disabled={forgotLoading}
                  >
                    Renvoyer le code
                  </button>

                  <div className="forgot-modal-actions">
                    <button type="button" className="forgot-modal-cancel" onClick={closeForgotModal}>
                      Annuler
                    </button>
                    <button type="submit" className="forgot-modal-submit" disabled={forgotLoading}>
                      {forgotLoading ? <span className="spinner" /> : 'Vérifier'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* ✅ Étape 3 — nouveau mot de passe (affiché seulement si code validé) */}
            {forgotStep === 'newPassword' && (
              <>
                <h3 className="forgot-modal-title">Nouveau mot de passe</h3>
                <p className="forgot-modal-subtitle">
                  Code vérifié ✅ Choisissez votre nouveau mot de passe.
                </p>

                <form onSubmit={handleResetPassword}>
                  <div className="input-group">
                    <label className="input-label">Nouveau mot de passe</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </span>
                      <input
                        type="password"
                        className="login-input"
                        placeholder="Minimum 8 caractères"
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        autoComplete="new-password"
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="input-group" style={{ marginTop: 16 }}>
                    <label className="input-label">Confirmer le mot de passe</label>
                    <div className="input-wrapper">
                      <span className="input-icon">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </span>
                      <input
                        type="password"
                        className="login-input"
                        placeholder="Retapez le mot de passe"
                        value={forgotConfirmPassword}
                        onChange={(e) => setForgotConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                      />
                    </div>
                  </div>

                  {forgotError && <div className="error-message" style={{ marginTop: 14 }}>⚠️ {forgotError}</div>}

                  <div className="forgot-modal-actions">
                    <button type="button" className="forgot-modal-cancel" onClick={closeForgotModal}>
                      Annuler
                    </button>
                    <button type="submit" className="forgot-modal-submit" disabled={forgotLoading}>
                      {forgotLoading ? <span className="spinner" /> : 'Valider'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {/* Étape 4 — succès */}
            {forgotStep === 'done' && (
              <>
                <h3 className="forgot-modal-title">Mot de passe oublié</h3>
                <div className="success-message">✅ {forgotSuccess}</div>
                <div className="forgot-modal-actions">
                  <button type="button" className="forgot-modal-submit" style={{ flex: 1 }} onClick={closeForgotModal}>
                    Fermer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;