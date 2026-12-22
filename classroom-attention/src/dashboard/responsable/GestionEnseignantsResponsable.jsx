import React, { useState, useEffect, useCallback } from "react";
import {
    FaUserTie, FaEnvelope, FaPhone,
    FaSearch, FaEdit, FaTrash, FaSort, FaSortUp, FaSortDown,
    FaTimes, FaCheckCircle, FaTimesCircle, FaIdBadge,
} from "react-icons/fa";
import Swal from "sweetalert2";
import "./GestionEnseignantsResponsable.css";


const API_URL = "http://localhost:3000";


function GestionEnseignantsResponsable() {
    const [enseignants, setEnseignants] = useState([]);
    const [nom, setNom] = useState("");
    const [prenom, setPrenom] = useState("");
    const [email, setEmail] = useState("");
    const [telephone, setTelephone] = useState("");
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [editId, setEditId] = useState(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isDispoModalOpen, setIsDispoModalOpen] = useState(false);
    const [enseignantsDisponibles, setEnseignantsDisponibles] = useState([]);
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


    const fetchEnseignants = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/responsable/enseignants`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.status === 401) {
                Swal.fire({
                    icon: "error",
                    title: "Session expirée",
                    text: "Veuillez vous reconnecter.",
                    ...swalTheme,
                }).then(() => {
                    localStorage.removeItem("token");
                    window.location.href = "/login";
                });
                return;
            }
            const data = await res.json();
            setEnseignants(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement enseignants", err);
        }
    }, [token]);


    useEffect(() => {
        fetchEnseignants();
    }, [fetchEnseignants]);


    const resetForm = () => {
        setNom(""); setPrenom(""); setEmail(""); setTelephone("");
        setEditId(null); setIsFormModalOpen(false);
    };


    const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);


    const validateForm = () => {
        if (!nom.trim() || !prenom.trim()) {
            Swal.fire({ icon: "warning", title: "Nom et prénom requis", ...swalTheme });
            return false;
        }
        if (!email.trim() || !validateEmail(email)) {
            Swal.fire({ icon: "warning", title: "Email invalide", ...swalTheme });
            return false;
        }
        return true;
    };


    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) return;
        setLoading(true);


        const method = editId ? "PUT" : "POST";
        const url = editId
            ? `${API_URL}/responsable/enseignants/${editId}`
            : `${API_URL}/responsable/enseignants`;


        try {
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ nom, prenom, email, telephone }),
            });


            if (res.ok) {
                Swal.fire({
                    icon: "success",
                    title: editId ? "Enseignant mis à jour !" : "Compte créé !",
                    html: editId
                        ? `Les informations de <b>${nom} ${prenom}</b> ont été modifiées.`
                        : `L'enseignant <b>${nom} ${prenom}</b> a été créé.<br/>
                           <small style="color:#8590A0">Un email avec ses identifiants a été envoyé automatiquement.</small>`,
                    timer: 4000,
                    timerProgressBar: true,
                    ...swalTheme,
                });
                resetForm();
                fetchEnseignants();
            } else {
                const errorData = await res.json();
                let title = "Erreur";
                let text = errorData.message || "Une erreur est survenue.";
                if (res.status === 409) {
                    title = "Email déjà utilisé";
                    text = "Cet email est déjà associé à un autre compte.";
                }
                Swal.fire({ icon: "error", title, text, ...swalTheme });
            }
        } catch {
            Swal.fire({
                icon: "error",
                title: "Erreur réseau",
                text: "Serveur injoignable.",
                ...swalTheme,
            });
        } finally {
            setLoading(false);
        }
    };


    const handleEdit = (ens) => {
        setEditId(ens.id);
        setNom(ens.nom);
        setPrenom(ens.prenom);
        setEmail(ens.email);
        setTelephone(ens.telephone || "");
        setIsFormModalOpen(true);
    };


    const handleDelete = async (id, nomComplet) => {
        const result = await Swal.fire({
            title: "Supprimer cet enseignant ?",
            html: `Vous allez supprimer définitivement <b>${nomComplet}</b>.<br/>
                   <small style="color:#8590A0">Cette action est irréversible.</small>`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#F26B63",
            cancelButtonColor: "#2A3340",
            confirmButtonText: "Oui, supprimer",
            cancelButtonText: "Annuler",
            ...swalTheme,
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(`${API_URL}/responsable/enseignants/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    Swal.fire({
                        title: "Supprimé !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                        ...swalTheme,
                    });
                    fetchEnseignants();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        title: "Erreur",
                        text: errorData.message || "Échec de suppression",
                        icon: "error",
                        ...swalTheme,
                    });
                }
            } catch {
                Swal.fire({ title: "Erreur réseau", icon: "error", ...swalTheme });
            }
        }
    };


    const fetchEnseignantsDisponibles = async () => {
        setLoadingDispo(true);
        try {
            const res = await fetch(`${API_URL}/responsable/enseignants/disponibles`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();
            setEnseignantsDisponibles(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement enseignants disponibles", err);
        } finally {
            setLoadingDispo(false);
        }
    };


    const openDispoModal = () => {
        fetchEnseignantsDisponibles();
        setIsDispoModalOpen(true);
    };


    const handleAssigner = async (id) => {
        const result = await Swal.fire({
            title: "Ajouter cet enseignant à votre département ?",
            icon: "question",
            showCancelButton: true,
            confirmButtonColor: "#3B66E0",
            cancelButtonColor: "#2A3340",
            confirmButtonText: "Oui, ajouter",
            cancelButtonText: "Annuler",
            ...swalTheme,
        });


        if (result.isConfirmed) {
            try {
                const res = await fetch(
                    `${API_URL}/responsable/enseignants/${id}/assigner`,
                    {
                        method: "PATCH",
                        headers: { Authorization: `Bearer ${token}` },
                    }
                );
                if (res.ok) {
                    Swal.fire({
                        title: "Enseignant ajouté !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                        ...swalTheme,
                    });
                    fetchEnseignantsDisponibles();
                    fetchEnseignants();
                } else {
                    const errorData = await res.json();
                    Swal.fire({
                        title: "Erreur",
                        text: errorData.message || "Échec de l'assignation",
                        icon: "error",
                        ...swalTheme,
                    });
                }
            } catch {
                Swal.fire({ title: "Erreur réseau", icon: "error", ...swalTheme });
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
        if (sortConfig.key !== key) return <FaSort className="ge-sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="ge-sort-icon active" />
            : <FaSortDown className="ge-sort-icon active" />;
    };


    const enseignantsFiltres = enseignants.filter((e) =>
        `${e.nom} ${e.prenom} ${e.email}`
            .toLowerCase()
            .includes(search.toLowerCase())
    );


    const sortedEnseignants = [...enseignantsFiltres].sort((a, b) => {
        const av = a[sortConfig.key] || "";
        const bv = b[sortConfig.key] || "";
        if (av < bv) return sortConfig.direction === "asc" ? -1 : 1;
        if (av > bv) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
    });


    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = sortedEnseignants.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(sortedEnseignants.length / itemsPerPage);
    const paginate = (pageNumber) => setCurrentPage(pageNumber);


    const actifs = enseignants.filter((e) => e.isActive).length;
    const inactifs = enseignants.length - actifs;


    return (
        <div className="ge-container">


            {/* ============ STATS ============ */}
            <section className="ge-stats-row" aria-label="Indicateurs des enseignants">
                <article className="ge-stat-card">
                    <div className="ge-stat-icon">
                        <FaUserTie />
                    </div>
                    <div className="ge-stat-info">
                        <span className="ge-stat-number">{enseignants.length}</span>
                        <span className="ge-stat-label">Total Enseignants</span>
                    </div>
                </article>
                <article className="ge-stat-card">
                    <div className="ge-stat-icon neutral">
                        <FaCheckCircle />
                    </div>
                    <div className="ge-stat-info">
                        <span className="ge-stat-number">{actifs}</span>
                        <span className="ge-stat-label">Actifs</span>
                    </div>
                </article>
                <article className="ge-stat-card">
                    <div className="ge-stat-icon muted">
                        <FaTimesCircle />
                    </div>
                    <div className="ge-stat-info">
                        <span className="ge-stat-number">{inactifs}</span>
                        <span className="ge-stat-label">Inactifs</span>
                    </div>
                </article>
            </section>


            {/* ============ BARRE D'OUTILS ============ */}
            <div className="ge-toolbar">
                <div className={`ge-search-bar ${search ? "has-count" : ""}`}>
                    <FaSearch className="ge-search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher un enseignant..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                        className="ge-search-input"
                    />
                    {search && (
                        <span className="ge-search-count">
                            {enseignantsFiltres.length} résultat(s)
                        </span>
                    )}
                </div>


                <button className="ge-btn-dispo" onClick={openDispoModal}>
                    <FaUserTie />
                    <span>Enseignants disponibles</span>
                </button>
            </div>


            {/* ============ TABLEAU ============ */}
            <div className="ge-table-card">
                <div className="ge-table-scroll">
                    <table className="ge-table">
                        <colgroup>
                            <col />
                            <col />
                            <col />
                            <col />
                            <col />
                        </colgroup>
                        <thead>
                            <tr>
                                <th className="ge-th-sort" onClick={() => requestSort("nom")}>
                                    <span className="ge-th-inner">
                                        Enseignant {getSortIcon("nom")}
                                    </span>
                                </th>
                                <th>Email</th>
                                <th>Téléphone</th>
                                <th>Statut</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="ge-empty-state">
                                        <div className="ge-empty-icon"><FaUserTie /></div>
                                        <p>
                                            {search
                                                ? "Aucun enseignant ne correspond à votre recherche"
                                                : "Aucun enseignant rattaché à votre département"}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map((ens) => (
                                    <tr key={ens.id} className="ge-tr">
                                        <td>
                                            <div className="ge-user-cell">
                                                <div className="ge-user-avatar">
                                                    {ens.nom.charAt(0).toUpperCase()}
                                                </div>
                                                <div className="ge-user-info">
                                                    <span className="ge-user-name">
                                                        {ens.nom} {ens.prenom}
                                                    </span>
                                                    <span className="ge-user-username">
                                                        <FaIdBadge className="ge-inline-icon" />
                                                        <span className="ge-mono">@{ens.username}</span>
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="ge-contact-cell">
                                                <FaEnvelope className="ge-inline-icon" />
                                                <span className="ge-contact-text">{ens.email}</span>
                                            </div>
                                        </td>
                                        <td>
                                            {ens.telephone ? (
                                                <div className="ge-contact-cell">
                                                    <FaPhone className="ge-inline-icon" />
                                                    <span className="ge-mono">{ens.telephone}</span>
                                                </div>
                                            ) : (
                                                <span className="ge-muted-text">— N/A</span>
                                            )}
                                        </td>
                                        <td>
                                            <span className={`ge-status ${ens.isActive ? "active" : "inactive"}`}>
                                                <span className="ge-status-dot" />
                                                {ens.isActive ? "Actif" : "Inactif"}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="ge-actions">
                                                <button
                                                    onClick={() => handleEdit(ens)}
                                                    className="ge-action-btn edit"
                                                    title="Modifier"
                                                    aria-label="Modifier"
                                                >
                                                    <FaEdit />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(ens.id, `${ens.nom} ${ens.prenom}`)}
                                                    className="ge-action-btn delete"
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
                <nav className="ge-pagination" aria-label="Pagination">
                    <button
                        onClick={() => paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="ge-page-btn"
                    >
                        &lt;
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                        <button
                            key={i}
                            onClick={() => paginate(i + 1)}
                            className={`ge-page-btn ${currentPage === i + 1 ? "active" : ""}`}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        onClick={() => paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="ge-page-btn"
                    >
                        &gt;
                    </button>
                </nav>
            )}


            {/* ============ MODAL MODIFIER SEULEMENT ============ */}
            {isFormModalOpen && editId && (
                <div
                    className="ge-overlay"
                    onClick={(e) => e.target.className === "ge-overlay" && resetForm()}
                >
                    <div className="ge-modal">
                        <header className="ge-modal-header">
                            <div className="ge-modal-title">
                                <div className="ge-modal-icon">
                                    <FaEdit />
                                </div>
                                <div>
                                    <h3>Modifier l'Enseignant</h3>
                                    <span className="ge-modal-subtitle">
                                        Mise à jour des informations
                                    </span>
                                </div>
                            </div>
                            <button className="ge-modal-close" onClick={resetForm} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        <form onSubmit={handleSubmit} className="ge-form">
                            <div className="ge-form-grid">
                                <div className="ge-field">
                                    <label>Nom *</label>
                                    <div className="ge-input-wrap">
                                        <FaUserTie className="ge-field-icon" />
                                        <input
                                            type="text"
                                            value={nom}
                                            onChange={(e) => setNom(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="ge-field">
                                    <label>Prénom *</label>
                                    <div className="ge-input-wrap">
                                        <FaUserTie className="ge-field-icon" />
                                        <input
                                            type="text"
                                            value={prenom}
                                            onChange={(e) => setPrenom(e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                            </div>


                            <div className="ge-field">
                                <label>Email *</label>
                                <div className="ge-input-wrap">
                                    <FaEnvelope className="ge-field-icon" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>


                            <div className="ge-field">
                                <label>Téléphone</label>
                                <div className="ge-input-wrap">
                                    <FaPhone className="ge-field-icon" />
                                    <input
                                        type="text"
                                        value={telephone}
                                        onChange={(e) => setTelephone(e.target.value)}
                                    />
                                </div>
                            </div>


                            <div className="ge-form-actions">
                                <button
                                    type="button"
                                    className="ge-btn-cancel"
                                    onClick={resetForm}
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    className="ge-btn-submit"
                                    disabled={loading}
                                >
                                    {loading ? "Traitement..." : "Sauvegarder"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {/* ============ MODAL ENSEIGNANTS DISPONIBLES ============ */}
            {isDispoModalOpen && (
                <div
                    className="ge-overlay"
                    onClick={(e) =>
                        e.target.className === "ge-overlay" && setIsDispoModalOpen(false)
                    }
                >
                    <div className="ge-modal">
                        <header className="ge-modal-header">
                            <div className="ge-modal-title">
                                <div className="ge-modal-icon">
                                    <FaUserTie />
                                </div>
                                <div>
                                    <h3>Enseignants disponibles</h3>
                                    <span className="ge-modal-subtitle">
                                        Non rattachés à un département
                                    </span>
                                </div>
                            </div>
                            <button
                                className="ge-modal-close"
                                onClick={() => setIsDispoModalOpen(false)}
                                aria-label="Fermer"
                            >
                                <FaTimes />
                            </button>
                        </header>


                        {loadingDispo ? (
                            <div className="ge-modal-loading">
                                <div className="ge-spinner" />
                                <span>Chargement...</span>
                            </div>
                        ) : enseignantsDisponibles.length === 0 ? (
                            <div className="ge-empty-dispo">
                                <FaUserTie className="ge-empty-dispo-icon" />
                                <p>Tous les enseignants sont déjà rattachés à un département.</p>
                            </div>
                        ) : (
                            <div className="ge-dispo-list">
                                {enseignantsDisponibles.map((ens) => (
                                    <div key={ens.id} className="ge-dispo-item">
                                        <div className="ge-user-cell">
                                            <div className="ge-user-avatar">
                                                {ens.nom.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="ge-user-info">
                                                <span className="ge-user-name">
                                                    {ens.nom} {ens.prenom}
                                                </span>
                                                <span className="ge-user-username">
                                                    <FaEnvelope className="ge-inline-icon" />
                                                    <span className="ge-contact-text">{ens.email}</span>
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            className="ge-btn-assigner"
                                            onClick={() => handleAssigner(ens.id)}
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


export default GestionEnseignantsResponsable;