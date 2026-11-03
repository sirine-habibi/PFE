import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { FaUser, FaEnvelope, FaIdCard, FaImage, FaKey } from "react-icons/fa";

function CompleteProfile() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  // Étapes : 1 = authentification, 2 = formulaire profil, 3 = succès
  const [step, setStep] = useState(1);

  // Étape 1
  const [email, setEmail] = useState("");
  const [identifiant, setIdentifiant] = useState("");
  const [nomPreRempli, setNomPreRempli] = useState("");

  // Étape 2
 
  const [cin, setCin] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [loading, setLoading] = useState(false);
const [photoError, setPhotoError] = useState("");
  useEffect(() => {
    if (!token) {
      Swal.fire({
        icon: "error",
        title: "Lien invalide",
        text: "Ce lien est invalide ou a expiré.",
        background: "#0f111a",
        color: "#fff",
      });
    }
  }, [token]);

  // Étape 1 — Vérification email + identifiant
  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("http://localhost:3000/etudiants/verifier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email, identifiant }),
      });

      const data = await res.json();

      if (res.ok) {
        setNomPreRempli(data.nom);
        setStep(2);
      } else {
        Swal.fire({
          icon: "error",
          title: "Accès refusé",
          text: data.message || "Email ou identifiant incorrect.",
          background: "#0f111a",
          color: "#fff",
          confirmButtonColor: "#00e5ff",
        });
      }
    } catch {
      Swal.fire({
        icon: "error",
        title: "Serveur injoignable",
        background: "#0f111a",
        color: "#fff",
      });
    } finally {
      setLoading(false);
    }
  };

  // Étape 2 — Compléter le profil
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!cin.trim()) {
      Swal.fire({ icon: "warning", title: "CIN requis", background: "#0f111a", color: "#fff", confirmButtonColor: "#00e5ff" });
      return;
    }
// Validation de la photo obligatoire
if (!photoPreview || !photo) {
      Swal.fire({
        icon: "warning",
        title: "Photo de profil requise",
        text: "Veuillez ajouter votre photo de profil pour valider votre inscription.",
        background: "#0f111a",
        color: "#fff",
        confirmButtonColor: "#00e5ff",
      });
      return; // Bloque l'envoi du formulaire
    }
    setLoading(true);

    const formData = new FormData();
    formData.append("token", token);
    formData.append("cin", cin);
    if (photo) formData.append("photo", photo);

    try {
      const res = await fetch("http://localhost:3000/etudiants/completer", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        setStep(3);
      } else {
        const err = await res.json();
        Swal.fire({
          icon: "error",
          title: "Erreur",
          text: err.message || "Une erreur est survenue.",
          background: "#0f111a",
          color: "#fff",
          confirmButtonColor: "#00e5ff",
        });
      }
    } catch {
      Swal.fire({ icon: "error", title: "Serveur injoignable", background: "#0f111a", color: "#fff" });
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setPhoto(file);
      setPhotoPreview(URL.createObjectURL(file));
      setPhotoError("");
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080808",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "1rem",
      fontFamily: "Arial, sans-serif",
      boxSizing: "border-box"
    }}>
      <div style={{
        background: "#0f111a",
        border: "1px solid rgba(255,255,255,0.05)",
        borderRadius: "16px",
        padding: "1.5rem",
        width: "100%",
        maxWidth: "430px",
        boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
        boxSizing: "border-box"
      }}>
        {/* LOGO */}
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div style={{ fontSize: "1.6rem", fontWeight: "700", color: "#f1f3f9" }}>
            Smart<span style={{ color: "#00e5ff" }}>Class</span>
          </div>
          <p style={{ color: "#78829c", fontSize: "0.9rem", marginTop: "6px" }}>
            {step === 1 && "Vérifiez votre identité pour continuer"}
            {step === 2 && `Bienvenue ${nomPreRempli}, complétez votre profil`}
            {step === 3 && "Profil complété avec succès"}
          </p>
        </div>

        {/* INDICATEUR D'ÉTAPES */}
        {step < 3 && (
          <div style={{ display: "flex", alignItems: "center", marginBottom: "2rem", gap: "8px" }}>
            {[1, 2].map((s) => (
              <React.Fragment key={s}>
                <div style={{
                  width: "32px", height: "32px", borderRadius: "50%",
                  background: step >= s ? "#00e5ff" : "#1e2235",
                  color: step >= s ? "#000" : "#78829c",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontWeight: "700", fontSize: "0.85rem", flexShrink: 0,
                }}>
                  {s}
                </div>
                {s < 2 && (
                  <div style={{ flex: 1, height: "2px", background: step > s ? "#00e5ff" : "#1e2235" }} />
                )}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* ÉTAPE 1 — Authentification */}
        {step === 1 && (
          <form onSubmit={handleVerify} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            <div>
              <label style={{ fontSize: "0.75rem", color: "#78829c", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: "600" }}>
                Adresse Email *
              </label>
              <div style={{ position: "relative", marginTop: "6px" }}>
                <FaEnvelope style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#4a5268", fontSize: "0.9rem" }} />
                <input
                  type="email"
                  placeholder="votre@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: "0.75rem", color: "#78829c", textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: "600" }}>
                Identifiant reçu par email *
              </label>
              <div style={{ position: "relative", marginTop: "6px" }}>
                <FaKey style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#4a5268", fontSize: "0.9rem" }} />
                <input
                  type="text"
                  placeholder="ex: ETU-AB34CD"
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value.toUpperCase())}
                  required
                  style={inputStyle}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} style={btnStyle}>
              {loading ? "Vérification..." : "Vérifier mon identité →"}
            </button>
          </form>
        )}

        {/* ÉTAPE 2 — Formulaire profil */}
        {step === 2 && (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.2rem" }}>
            <div>
              <label style={labelStyle}>Nom (pré-rempli)</label>
              <div style={{ position: "relative", marginTop: "6px" }}>
                <FaUser style={iconStyle} />
                <input type="text" value={nomPreRempli} disabled style={{ ...inputStyle, opacity: 0.5 }} />
              </div>
            </div>

           

            <div>
              <label style={labelStyle}>Numéro CIN *</label>
              <div style={{ position: "relative", marginTop: "6px" }}>
                <FaIdCard style={iconStyle} />
                <input
                  type="text"
                  placeholder="ex: 12345678"
                  value={cin}
                  onChange={(e) => setCin(e.target.value)}
                  required
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Photo de profil </label>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "6px" }}>
                {photoPreview ? (
                  <img src={photoPreview} alt="preview" style={{ width: "56px", height: "56px", borderRadius: "50%", objectFit: "cover", border: "2px solid #00e5ff" }} />
                ) : (
                  <div style={{ width: "56px", height: "56px", borderRadius: "50%", background: "#1e2235", display: "flex", alignItems: "center", justifyContent: "center", color: "#4a5268" }}>
                    <FaUser size={22} />
                  </div>
                )}
                <label style={{ cursor: "pointer", background: "#141724", border: "1px solid rgba(74,82,104,0.5)", borderRadius: "6px", padding: "8px 14px", color: "#f1f3f9", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "8px" }}>
                  <FaImage /> Choisir une photo
                  <input type="file" accept="image/*" onChange={handlePhotoChange} style={{ display: "none" }}  />
                </label>
              </div>
              
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button type="button" onClick={() => setStep(1)} style={{ ...btnStyle, background: "transparent", border: "1px solid #4a5268", color: "#78829c", flex: 1 }}>
                ← Retour
              </button>
              <button type="submit" disabled={loading} style={{ ...btnStyle, flex: 1 }}>
                {loading ? "Envoi..." : "Soumettre mon profil"}
              </button>
            </div>
          </form>
        )}

        {/* ÉTAPE 3 — Succès */}
        {step === 3 && (
          <div style={{ textAlign: "center", padding: "1rem 0" }}>
            <div style={{ width: "72px", height: "72px", borderRadius: "50%", background: "rgba(0,230,118,0.1)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem", fontSize: "2rem" }}>
              ✓
            </div>
            <h3 style={{ color: "#00e676", marginBottom: "12px", fontSize: "1.2rem" }}>Profil complété !</h3>
            <p style={{ color: "#78829c", fontSize: "0.9rem", lineHeight: "1.6" }}>
              Votre profil a été soumis avec succès.<br />
              L'administration a été notifiée et examinera votre dossier.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  background: "#141724",
  border: "1px solid rgba(74,82,104,0.5)",
  borderRadius: "6px",
  padding: "0.65rem 0.75rem 0.65rem 2.5rem",
  color: "#f1f3f9",
  fontSize: "0.9rem",
  outline: "none",
  boxSizing: "border-box",
};

const btnStyle = {
  background: "#00e5ff",
  color: "#000",
  border: "none",
  borderRadius: "6px",
  padding: "0.75rem",
  fontWeight: "700",
  fontSize: "0.95rem",
  cursor: "pointer",
  width: "100%",
};

const labelStyle = {
  fontSize: "0.75rem",
  color: "#78829c",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  fontWeight: "600",
};

const iconStyle = {
  position: "absolute",
  left: "12px",
  top: "50%",
  transform: "translateY(-50%)",
  color: "#4a5268",
  fontSize: "0.9rem",
};

export default CompleteProfile;