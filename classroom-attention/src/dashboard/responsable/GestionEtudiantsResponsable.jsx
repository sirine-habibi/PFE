import React, { useState, useEffect, useCallback } from "react";
import {
    FaUserGraduate, FaEnvelope, FaIdCard, FaSearch, FaTrash, FaKey,
    FaSort, FaSortUp, FaSortDown, FaTimes, FaCheckCircle, FaClock,
} from "react-icons/fa";
import Swal from "sweetalert2";
import "./GestionEtudiantsResponsable.css";


const API_URL = "http://localhost:3000";


function GestionEtudiantsResponsable() {
    const [etudiants, setEtudiants] = useState([]);
    const [search, setSearch] = useState("");
    const [isDispoModalOpen, setIsDispoModalOpen] = useState(false);
    const [etudiantsDisponibles, setEtudiantsDisponibles] = useState([]);
    const [loadingDispo, setLoadingDispo] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(6);
    const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });


    const token = localStorage.getItem("token");


    const swalTheme = {
        background: "#151A21",
        color: "#E8EBF0",
        confirmButtonColor: "#3B66E0",
    };


    const fetchEtudiants = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/responsable/etudiants`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.status === 401) {
                Swal.fire({
                    ...swalTheme,
                    icon: "error",
                    title: "Session expirée",
                }).then(() => {
                    localStorage.removeItem("token");
                    window.location.href = "/login";
                });
                return;
            }
            const data = await res.json();
            setEtudiants(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement étudiants", err);
        }
    }, [token]);


    useEffect(() => {
        fetchEtudiants();
    }, [fetchEtudiants]);


    const handleDelete = async (id) => {
        const result = await Swal.fire({
            ...swalTheme,
            title: "Retirer cet étudiant du département ?",
            text: "Il redeviendra disponible pour être rattaché à un autre département, mais son compte ne sera pas supprimé.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#F26B63",
            cancelButtonColor: "#303947",
            confirmButtonText: "Oui, retirer",
            cancelButtonText: "Annuler",
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_URL}/responsable/etudiants/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    Swal.fire({
                        ...swalTheme,
                        title: "Supprimé !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                    });
                    fetchEtudiants();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        ...swalTheme,
                        title: "Erreur",
                        text: errorData.message || "Échec de suppression",
                        icon: "error",
                    });
                }
            } catch {
                Swal.fire({ ...swalTheme, title: "Erreur réseau", icon: "error" });
            }
        }
    };


    const handleResetIdentifiant = async (id, email) => {
        const result = await Swal.fire({
            ...swalTheme,
            title: "Réinitialiser l'identifiant ?",
            html: `Un nouvel identifiant sera généré et envoyé à <b>${email}</b>`,
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3B66E0",
            cancelButtonColor: "#303947",
            confirmButtonText: "Oui, réinitialiser",
            cancelButtonText: "Annuler",
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(
                    `${API_URL}/responsable/etudiants/${id}/reset-identifiant`,
                    {
                        method: "POST",
                        headers: { Authorization: `Bearer ${token}` },
                    }
                );
                if (res.ok) {
                    Swal.fire({
                        ...swalTheme,
                        icon: "success",
                        title: "Identifiant réinitialisé !",
                        text: `Email envoyé à ${email}`,
                    });
                    fetchEtudiants();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        ...swalTheme,
                        title: "Erreur",
                        text: errorData.message || "Échec",
                        icon: "error",
                    });
                }
            } catch {
                Swal.fire({ ...swalTheme, title: "Erreur réseau", icon: "error" });
            }
        }
    };


    const fetchEtudiantsDisponibles = async () => {
        setLoadingDispo(true);
        try {
            const res = await fetch(`${API_URL}/responsable/etudiants/disponibles`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setEtudiantsDisponibles(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement étudiants disponibles", err);
        } finally {
            setLoadingDispo(false);
        }
    };


    const openDispoModal = () => {
        fetchEtudiantsDisponibles();
        setIsDispoModalOpen(true);
    };


    const handleAssigner = async (id) => {
        const result = await Swal.fire({
            ...swalTheme,
            title: "Ajouter cet étudiant à votre département ?",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3B66E0",
            cancelButtonColor: "#303947",
            confirmButtonText: "Oui, ajouter",
            cancelButtonText: "Annuler",
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(
                    `${API_URL}/responsable/etudiants/${id}/assigner`,
                    {
                        method: "PATCH",
                        headers: { Authorization: `Bearer ${token}` },
                    }
                );
                if (res.ok) {
                    Swal.fire({
                        ...swalTheme,
                        title: "Étudiant ajouté !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                    });
                    fetchEtudiantsDisponibles();
                    fetchEtudiants();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        ...swalTheme,
                        title: "Erreur",
                        text: errorData.message || "Échec",
                        icon: "error",
                    });
                }
            } catch {
                Swal.fire({ ...swalTheme, title: "Erreur réseau", icon: "error" });
            }
        }
    };


    const requestSort = (key) => {
        let direction = "asc";
        if (sortConfig.key === key && sortConfig.direction === "asc")
            direction = "desc";
        setSortConfig({ key, direction });
        setCurrentPage(1);
    };


    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="et-sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="et-sort-icon active" />
            : <FaSortDown className="et-sort-icon active" />;
    };


    const etudiantsFiltres = etudiants.filter((e) =>
        `${e.nom} ${e.email} ${e.cin || ""}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );


    const sortedEtudiants = [...etudiantsFiltres].sort((a, b) => {
        const av = a[sortConfig.key] || "";
        const bv = b[sortConfig.key] || "";
        if (av < bv) return sortConfig.direction === "asc" ? -1 : 1;
        if (av > bv) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
    });


    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = sortedEtudiants.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(sortedEtudiants.length / itemsPerPage);
    const paginate = (pageNumber) => setCurrentPage(pageNumber);


    const complets = etudiants.filter((e) => e.statut === "complet").length;
    const enAttente = etudiants.length - complets;


    return (
        <div className="et-container">


            {/* ============ STATS ============ */}
            <section className="et-stats-row">
                <article className="et-stat-card">
                    <div className="et-stat-icon">
                        <FaUserGraduate />
                    </div>
                    <div className="et-stat-info">
                        <span className="et-stat-number">{etudiants.length}</span>
                        <span className="et-stat-label">Total Étudiants</span>
                    </div>
                </article>
                <article className="et-stat-card">
                    <div className="et-stat-icon neutral">
                        <FaCheckCircle />
                    </div>
                    <div className="et-stat-info">
                        <span className="et-stat-number">{complets}</span>
                        <span className="et-stat-label">Profils complétés</span>
                    </div>
                </article>
                <article className="et-stat-card">
                    <div className="et-stat-icon muted">
                        <FaClock />
                    </div>
                    <div className="et-stat-info">
                        <span className="et-stat-number">{enAttente}</span>
                        <span className="et-stat-label">En attente</span>
                    </div>
                </article>
            </section>


            {/* ============ CONTROLES ============ */}
            <div className="et-toolbar">
                <div className={`et-search-bar ${search ? "has-count" : ""}`}>
                    <FaSearch className="et-search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher un étudiant..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                        className="et-search-input"
                    />
                    {search && (
                        <span className="et-search-count">
                            {etudiantsFiltres.length} résultat(s)
                        </span>
                    )}
                </div>


                <button type="button" className="et-btn-dispo" onClick={openDispoModal}>
                    <FaUserGraduate />
                    <span>Étudiants disponibles</span>
                </button>
            </div>


            {/* ============ TABLEAU ============ */}
            <div className="et-table-card">
                <div className="et-table-scroll">
                    <table className="et-table">
                        <colgroup>
                            <col style={{ width: "30%" }} />
                            <col style={{ width: "27%" }} />
                            <col style={{ width: "15%" }} />
                            <col style={{ width: "16%" }} />
                            <col style={{ width: "12%" }} />
                        </colgroup>
                        <thead>
                            <tr>
                                <th className="et-th-sort" onClick={() => requestSort("nom")}>
                                    <span className="et-th-inner">
                                        Étudiant {getSortIcon("nom")}
                                    </span>
                                </th>
                                <th>Email</th>
                                <th>CIN</th>
                                <th>Statut</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="et-empty-state">
                                        <div className="et-empty-icon">
                                            <FaUserGraduate />
                                        </div>
                                        <p>
                                            {search
                                                ? "Aucun étudiant ne correspond à votre recherche"
                                                : "Aucun étudiant rattaché à votre département"}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map((etu) => (
                                    <tr key={etu.id} className="et-tr">
                                        <td>
                                            <div className="et-user-cell">
                                                {etu.photo ? (
                                                    <img
                                                        src={`${API_URL}${etu.photo}`}
                                                        alt=""
                                                        className="et-user-photo"
                                                    />
                                                ) : (
                                                    <div className="et-user-avatar">
                                                        {etu.nom.charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                                <div className="et-user-info">
                                                    <span className="et-user-name">{etu.nom}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="et-email-cell">
                                                <FaEnvelope className="et-cell-icon" />
                                                <span>{etu.email}</span>
                                            </div>
                                        </td>
                                        <td>
                                            {etu.cin ? (
                                                <div className="et-cin-cell">
                                                    <FaIdCard className="et-cell-icon" />
                                                    <span>{etu.cin}</span>
                                                </div>
                                            ) : (
                                                <span className="et-no-data">— N/A</span>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`et-status ${etu.statut === "complet" ? "complet" : "attente"}`}>
                                                <span className="et-status-dot" />
                                                {etu.statut === "complet" ? "Complété" : "En attente"}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="et-actions">
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetIdentifiant(etu.id, etu.email)}
                                                    className="et-action-btn reset"
                                                    title="Réinitialiser l'identifiant"
                                                    aria-label="Réinitialiser l'identifiant"
                                                >
                                                    <FaKey />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(etu.id)}
                                                    className="et-action-btn delete"
                                                    title="Supprimer"
                                                    aria-label="Supprimer"
                                                >
                                                    <FaTrash />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>


            {/* ============ PAGINATION ============ */}
            {totalPages > 1 && (
                <nav className="et-pagination" aria-label="Pagination">
                    <button
                        type="button"
                        onClick={() => paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="et-page-btn"
                    >
                        &lt;
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                        <button
                            type="button"
                            key={i}
                            onClick={() => paginate(i + 1)}
                            className={`et-page-btn ${currentPage === i + 1 ? "active" : ""}`}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="et-page-btn"
                    >
                        &gt;
                    </button>
                </nav>
            )}


            {/* ============ MODAL ETUDIANTS DISPONIBLES ============ */}
            {isDispoModalOpen && (
                <div
                    className="et-overlay"
                    onClick={(e) =>
                        e.target.className === "et-overlay" && setIsDispoModalOpen(false)
                    }
                >
                    <div className="et-modal" role="dialog" aria-modal="true" aria-labelledby="et-dispo-title">
                        <header className="et-modal-header">
                            <div className="et-modal-title">
                                <div className="et-modal-icon">
                                    <FaUserGraduate />
                                </div>
                                <div>
                                    <h3 id="et-dispo-title">Étudiants disponibles</h3>
                                    <span className="et-modal-subtitle">
                                        Non rattachés à un département
                                    </span>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="et-modal-close"
                                onClick={() => setIsDispoModalOpen(false)}
                                aria-label="Fermer"
                            >
                                <FaTimes />
                            </button>
                        </header>


                        {loadingDispo ? (
                            <div className="et-modal-loading">
                                <div className="et-spinner" />
                                <span>Chargement...</span>
                            </div>
                        ) : etudiantsDisponibles.length === 0 ? (
                            <div className="et-empty-dispo">
                                <FaUserGraduate className="et-empty-dispo-icon" />
                                <p>Tous les étudiants sont déjà rattachés à un département.</p>
                            </div>
                        ) : (
                            <div className="et-dispo-list">
                                {etudiantsDisponibles.map((etu) => (
                                    <div key={etu.id} className="et-dispo-item">
                                        <div className="et-user-cell">
                                            {etu.photo ? (
                                                <img
                                                    src={`${API_URL}${etu.photo}`}
                                                    alt=""
                                                    className="et-user-photo"
                                                />
                                            ) : (
                                                <div className="et-user-avatar">
                                                    {etu.nom.charAt(0).toUpperCase()}
                                                </div>
                                            )}
                                            <div className="et-user-info">
                                                <span className="et-user-name">{etu.nom}</span>
                                                <span className="et-user-sub">
                                                    <FaEnvelope className="et-cell-icon" />
                                                    {etu.email}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="et-btn-assigner"
                                            onClick={() => handleAssigner(etu.id)}
                                        >
                                            Ajouter
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}


export default GestionEtudiantsResponsable;