import React, { useEffect, useState } from "react";
import "./WelcomeScreen.css";

/**
 * Écran de bienvenue affiché une seule fois, juste après le login,
 * avant le montage du dashboard. Purement cosmétique — ne bloque pas
 * le chargement des données du dashboard en arrière-plan.
 *
 * Props :
 * - nom, prenom      : identité de l'utilisateur connecté
 * - institutNom       : nom de l'institut (optionnel)
 * - institutLogo       : nom du fichier logo (optionnel, servi via /uploads/logos/)
 * - role              : "admin" | "responsable" | "enseignant" | "super_admin"
 * - onFinish          : callback appelé une fois l'animation terminée
 */
function WelcomeScreen({ nom, prenom, institutNom, institutLogo, role, onFinish }) {
    const [phase, setPhase] = useState("enter"); // enter -> hold -> exit

    useEffect(() => {
        const t1 = setTimeout(() => setPhase("hold"), 150);
        const t2 = setTimeout(() => setPhase("exit"), 1600);
        const t3 = setTimeout(() => onFinish?.(), 2000);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
        };
        // eslint-disable-next-line
    }, []);

    const roleLabel = {
        super_admin: "Super Administrateur",
        admin: "Administrateur",
        responsable: "Responsable de Département",
        enseignant: "Espace Enseignant",
    }[role] || "";

    return (
        <div className={`ws-overlay ws-${phase}`}>
            <div className="ws-bg-grid" />
            <div className="ws-glow" />

            <div className="ws-content">
                <div className="ws-logo-ring">
                    <div className="ws-logo-ring-pulse" />
                    {institutLogo ? (
                        <img
                            src={`http://localhost:3000/uploads/logos/${institutLogo}`}
                            alt="logo"
                            className="ws-logo-img"
                        />
                    ) : (
                        <div className="ws-logo-fallback">SC</div>
                    )}
                </div>

                <div className="ws-text-block">
                    <p className="ws-eyebrow">{roleLabel}</p>
                    <h1 className="ws-welcome">
                        Bienvenue, <span className="ws-name">{prenom} {nom}</span>
                    </h1>
                    {institutNom && <p className="ws-institut">{institutNom}</p>}
                </div>

                <div className="ws-progress-track">
                    <div className="ws-progress-fill" />
                </div>
            </div>
        </div>
    );
}

export default WelcomeScreen;