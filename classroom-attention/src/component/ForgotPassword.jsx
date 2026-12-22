import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    FaEnvelope,
    FaLock,
    FaArrowRight,
    FaArrowLeft,
    FaExclamationTriangle,
    FaCheckCircle,
    FaCheck,
} from 'react-icons/fa';
import './login.css';
import './ForgotPassword.css';


const STEPS = [
    { key: 'request', label: 'Email' },
    { key: 'verify', label: 'Code' },
    { key: 'newPassword', label: 'Mot de passe' },
];


function ForgotPassword() {
    const navigate = useNavigate();
    const location = useLocation();

    const [step, setStep] = useState('request'); // 'request' | 'verify' | 'newPassword' | 'done'
    const [identifier, setIdentifier] = useState(location.state?.identifier || '');
    const [code, setCode] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const currentIndex = STEPS.findIndex((s) => s.key === step);

    const goBackToLogin = () => navigate('/login');


    // Étape 1 — demande d'envoi du code par email
    const handleRequestCode = async (e) => {
        e.preventDefault();
        setError('');

        if (!identifier) {
            setError('Veuillez saisir votre adresse email.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('http://localhost:3000/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.message || "Cet email n'existe pas.");
                return;
            }

            setStep('verify');
        } catch (err) {
            setError('Erreur de connexion au serveur.');
        } finally {
            setLoading(false);
        }
    };


    // Étape 2 — vérification du code
    const handleVerifyCode = async (e) => {
        e.preventDefault();
        setError('');

        if (!code || code.length !== 6) {
            setError('Veuillez saisir le code à 6 chiffres.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('http://localhost:3000/auth/verify-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, code }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.message || 'Code invalide ou expiré.');
                return;
            }

            setStep('newPassword');
        } catch (err) {
            setError('Erreur de connexion au serveur.');
        } finally {
            setLoading(false);
        }
    };


    // Étape 3 — nouveau mot de passe
    const handleResetPassword = async (e) => {
        e.preventDefault();
        setError('');

        if (newPassword.length < 8) {
            setError('Le mot de passe doit contenir au moins 8 caractères.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setError('Les mots de passe ne correspondent pas.');
            return;
        }

        setLoading(true);
        try {
            const response = await fetch('http://localhost:3000/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier, code, newPassword }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.message || 'Une erreur est survenue.');
                return;
            }

            setSuccess(data.message || 'Mot de passe réinitialisé avec succès.');
            setStep('done');
        } catch (err) {
            setError('Erreur de connexion au serveur.');
        } finally {
            setLoading(false);
        }
    };


    // Renvoyer le code
    const handleResendCode = async () => {
        setError('');
        setLoading(true);
        try {
            const response = await fetch('http://localhost:3000/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ identifier }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.message || 'Impossible de renvoyer le code.');
                return;
            }

            setCode('');
        } catch (err) {
            setError('Erreur de connexion au serveur.');
        } finally {
            setLoading(false);
        }
    };


    const errorBlock = error && (
        <div className="lg-alert lg-alert--error" role="alert">
            <FaExclamationTriangle aria-hidden="true" />
            <span>{error}</span>
        </div>
    );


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
            </aside>


            {/* Panneau droit — étapes */}
            <main className="lg-right">
                <div className="lg-right-inner">
                    <section className="lg-card" aria-labelledby="lg-forgot-title">

                        {/* Indicateur d'étapes */}
                        {step !== 'done' && (
                            <ol className="lg-steps" aria-label="Progression">
                                {STEPS.map((s, i) => (
                                    <li
                                        key={s.key}
                                        className={`lg-step ${i === currentIndex ? 'is-active' : ''} ${i < currentIndex ? 'is-done' : ''}`}
                                        aria-current={i === currentIndex ? 'step' : undefined}
                                    >
                                        <span className="lg-step-num">
                                            {i < currentIndex ? <FaCheck aria-hidden="true" /> : i + 1}
                                        </span>
                                        <span className="lg-step-label">{s.label}</span>
                                    </li>
                                ))}
                            </ol>
                        )}

                        {/* Étape 1 — email */}
                        {step === 'request' && (
                            <>
                                <header className="lg-header">
                                    <h1 id="lg-forgot-title" className="lg-title">Mot de passe oublié</h1>
                                    <p className="lg-subtitle">
                                        Saisissez votre adresse email. Un code de vérification vous sera envoyé.
                                    </p>
                                </header>

                                <form className="lg-form" onSubmit={handleRequestCode}>
                                    <div className="lg-field">
                                        <label className="lg-label" htmlFor="lg-forgot-email">Adresse email</label>
                                        <div className="lg-input-wrap">
                                            <FaEnvelope className="lg-input-icon" aria-hidden="true" />
                                            <input
                                                id="lg-forgot-email"
                                                type="text"
                                                className="lg-input"
                                                placeholder="votre@email.com"
                                                value={identifier}
                                                onChange={(e) => setIdentifier(e.target.value)}
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    {errorBlock}

                                    <button type="submit" className="lg-submit" disabled={loading}>
                                        {loading ? (
                                            <span className="lg-spinner" aria-hidden="true" />
                                        ) : (
                                            <>
                                                Envoyer le code
                                                <FaArrowRight className="lg-submit-arrow" aria-hidden="true" />
                                            </>
                                        )}
                                    </button>
                                </form>
                            </>
                        )}


                        {/* Étape 2 — code */}
                        {step === 'verify' && (
                            <>
                                <header className="lg-header">
                                    <h1 id="lg-forgot-title" className="lg-title">Vérification</h1>
                                    <p className="lg-subtitle">
                                        Un code à 6 chiffres a été envoyé à <strong>{identifier}</strong>.
                                    </p>
                                </header>

                                <form className="lg-form" onSubmit={handleVerifyCode}>
                                    <div className="lg-field">
                                        <label className="lg-label" htmlFor="lg-forgot-code">Code de vérification</label>
                                        <input
                                            id="lg-forgot-code"
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={6}
                                            className="lg-input lg-input--code"
                                            placeholder="000000"
                                            value={code}
                                            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                            autoFocus
                                        />
                                    </div>

                                    {errorBlock}

                                    <button
                                        type="button"
                                        className="lg-link-btn lg-resend"
                                        onClick={handleResendCode}
                                        disabled={loading}
                                    >
                                        Renvoyer le code
                                    </button>

                                    <button type="submit" className="lg-submit" disabled={loading}>
                                        {loading ? (
                                            <span className="lg-spinner" aria-hidden="true" />
                                        ) : (
                                            <>
                                                Vérifier
                                                <FaArrowRight className="lg-submit-arrow" aria-hidden="true" />
                                            </>
                                        )}
                                    </button>
                                </form>
                            </>
                        )}


                        {/* Étape 3 — nouveau mot de passe */}
                        {step === 'newPassword' && (
                            <>
                                <header className="lg-header">
                                    <h1 id="lg-forgot-title" className="lg-title">Nouveau mot de passe</h1>
                                    <p className="lg-subtitle">
                                        Code vérifié <FaCheck className="lg-inline-icon" aria-hidden="true" /> Choisissez votre nouveau mot de passe.
                                    </p>
                                </header>

                                <form className="lg-form" onSubmit={handleResetPassword}>
                                    <div className="lg-field">
                                        <label className="lg-label" htmlFor="lg-new-password">Nouveau mot de passe</label>
                                        <div className="lg-input-wrap">
                                            <FaLock className="lg-input-icon" aria-hidden="true" />
                                            <input
                                                id="lg-new-password"
                                                type="password"
                                                className="lg-input"
                                                placeholder="Minimum 8 caractères"
                                                value={newPassword}
                                                onChange={(e) => setNewPassword(e.target.value)}
                                                autoComplete="new-password"
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    <div className="lg-field">
                                        <label className="lg-label" htmlFor="lg-confirm-password">Confirmer le mot de passe</label>
                                        <div className="lg-input-wrap">
                                            <FaLock className="lg-input-icon" aria-hidden="true" />
                                            <input
                                                id="lg-confirm-password"
                                                type="password"
                                                className="lg-input"
                                                placeholder="Retapez le mot de passe"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                autoComplete="new-password"
                                            />
                                        </div>
                                    </div>

                                    {errorBlock}

                                    <button type="submit" className="lg-submit" disabled={loading}>
                                        {loading ? (
                                            <span className="lg-spinner" aria-hidden="true" />
                                        ) : (
                                            <>
                                                Valider
                                                <FaArrowRight className="lg-submit-arrow" aria-hidden="true" />
                                            </>
                                        )}
                                    </button>
                                </form>
                            </>
                        )}


                        {/* Étape 4 — succès */}
                        {step === 'done' && (
                            <>
                                <header className="lg-header">
                                    <h1 id="lg-forgot-title" className="lg-title">Mot de passe modifié</h1>
                                </header>

                                <div className="lg-alert lg-alert--success" role="status">
                                    <FaCheckCircle aria-hidden="true" />
                                    <span>{success}</span>
                                </div>

                                <button type="button" className="lg-submit" onClick={goBackToLogin}>
                                    Retour à la connexion
                                    <FaArrowRight className="lg-submit-arrow" aria-hidden="true" />
                                </button>
                            </>
                        )}
                    </section>

                    {step !== 'done' && (
                        <button type="button" className="lg-back" onClick={goBackToLogin}>
                            <FaArrowLeft aria-hidden="true" />
                            Retour à la connexion
                        </button>
                    )}

                    <p className="lg-footer">
                        SmartClass © 2026 — Système de surveillance intelligent
                    </p>
                </div>
            </main>
        </div>
    );
}


export default ForgotPassword;