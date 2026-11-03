import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import { 
  Lock, 
  Eye, 
  EyeOff, 
  ShieldCheck, 
  Check, 
  AlertCircle,
  ArrowRight 
} from "lucide-react";
import "./ChangePassword.css";

const ChangePassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  // Configuration SweetAlert harmonisée
  const swalConfig = {
    background: "#0a0a0a",
    color: "#ffffff",
    confirmButtonColor: "#a3e635",
    cancelButtonColor: "#1f2937",
  };

  // 🔍 Vérification du token au chargement
  useEffect(() => {
    if (!token) {
      Swal.fire({
        ...swalConfig,
        title: "Lien invalide",
        text: "Aucun token fourni dans l'URL.",
        icon: "error",
      }).then(() => navigate("/login"));
    }
  }, [token, navigate]);

  // 💪 Calcul de la force du mot de passe
  useEffect(() => {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    setPasswordStrength(strength);
  }, [password]);

  const getStrengthLabel = () => {
    if (passwordStrength <= 1) return { text: "Faible", color: "#ef4444" };
    if (passwordStrength <= 3) return { text: "Moyen", color: "#f59e0b" };
    return { text: "Fort", color: "#a3e635" };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation
    if (password !== confirmPassword) {
      return Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: "Les mots de passe ne correspondent pas.",
        icon: "warning",
      });
    }

    if (password.length < 8) {
      return Swal.fire({
        ...swalConfig,
        title: "Mot de passe trop court",
        text: "Le mot de passe doit contenir au moins 8 caractères.",
        icon: "warning",
      });
    }

    setLoading(true);
    try {
      await axios.post("http://localhost:3000/users/change-password-with-token", {
        token,
        newPassword: password,
      });

      await Swal.fire({
        ...swalConfig,
        title: "Succès ! 🎉",
        text: "Votre mot de passe a été modifié avec succès.",
        icon: "success",
        confirmButtonText: "Se connecter",
      });

      navigate("/login");
    } catch (err) {
      Swal.fire({
        ...swalConfig,
        title: "Erreur",
        text: err.response?.data?.message || "Une erreur est survenue.",
        icon: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  if (!token) return null;

  return (
    <div className="change-pwd-page">
      {/* Effets de fond */}
      <div className="bg-glow glow-1"></div>
      <div className="bg-glow glow-2"></div>

      <div className="change-pwd-card">
        {/* Header */}
        <div className="card-header">
          <div className="icon-wrapper">
            <ShieldCheck size={36} />
          </div>
          <h1>Nouveau Mot de Passe</h1>
          <p>Définissez un mot de passe sécurisé pour votre compte <strong>SmartClass</strong></p>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="change-pwd-form">
          {/* Nouveau mot de passe */}
          <div className="form-group">
            <label>Nouveau mot de passe</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                type={showPwd ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 caractères"
                required
              />
              <button
                type="button"
                className="toggle-pwd"
                onClick={() => setShowPwd(!showPwd)}
              >
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Indicateur de force */}
            {password && (
              <div className="strength-meter">
                <div className="strength-bars">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <div
                      key={level}
                      className="bar"
                      style={{
                        background: level <= passwordStrength 
                          ? getStrengthLabel().color 
                          : "rgba(255,255,255,0.1)",
                      }}
                    />
                  ))}
                </div>
                <span style={{ color: getStrengthLabel().color }}>
                  {getStrengthLabel().text}
                </span>
              </div>
            )}
          </div>

          {/* Confirmation */}
          <div className="form-group">
            <label>Confirmer le mot de passe</label>
            <div className="input-wrapper">
              <Lock size={18} className="input-icon" />
              <input
                type={showConfirmPwd ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Retapez le mot de passe"
                required
              />
              <button
                type="button"
                className="toggle-pwd"
                onClick={() => setShowConfirmPwd(!showConfirmPwd)}
              >
                {showConfirmPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {/* Indicateur de correspondance */}
            {confirmPassword && (
              <div className={`match-indicator ${password === confirmPassword ? "match" : "no-match"}`}>
                {password === confirmPassword ? (
                  <><Check size={14} /> Les mots de passe correspondent</>
                ) : (
                  <><AlertCircle size={14} /> Les mots de passe ne correspondent pas</>
                )}
              </div>
            )}
          </div>

          {/* Recommandations */}
          <div className="recommendations">
            <p className="rec-title">💡 Recommandations</p>
            <ul>
              <li className={password.length >= 8 ? "valid" : ""}>
                Au moins 8 caractères
              </li>
              <li className={/[A-Z]/.test(password) ? "valid" : ""}>
                Une lettre majuscule
              </li>
              <li className={/[0-9]/.test(password) ? "valid" : ""}>
                Un chiffre
              </li>
              <li className={/[^A-Za-z0-9]/.test(password) ? "valid" : ""}>
                Un caractère spécial (!@#$...)
              </li>
            </ul>
          </div>

          {/* Bouton submit */}
          <button
            type="submit"
            disabled={loading || password !== confirmPassword || password.length < 8}
            className="btn-submit"
          >
            {loading ? (
              <>
                <div className="spinner"></div>
                Modification en cours...
              </>
            ) : (
              <>
                <Check size={18} />
                Modifier le mot de passe
                <ArrowRight size={18} />
              </>
            )}
          </button>

          {/* Lien retour */}
          <p className="back-link">
            <a href="/login">← Retour à la connexion</a>
          </p>
        </form>
      </div>

      {/* Footer */}
      <p className="footer-text">
        © 2025 SmartClass - Plateforme de gestion académique
      </p>
    </div>
  );
};

export default ChangePassword;