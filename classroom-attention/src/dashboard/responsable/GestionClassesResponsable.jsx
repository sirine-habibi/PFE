import React, { useState, useEffect, useCallback } from "react";
import {
    FaLayerGroup, FaGraduationCap, FaSearch, FaEdit, FaTrash,
    FaSort, FaSortUp, FaSortDown, FaTimes,
} from "react-icons/fa";
import Swal from "sweetalert2";
import "./GestionClassesResponsable.css";


const API_URL = "http://localhost:3000";


function GestionClassesResponsable() {
    const [classes, setClasses] = useState([]);
    const [nom, setNom] = useState("");
    const [niveau, setNiveau] = useState("");
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [editId, setEditId] = useState(null);
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage] = useState(6);
    const [sortConfig, setSortConfig] = useState({ key: "nom", direction: "asc" });


    const token = localStorage.getItem("token");


    const swalTheme = {
        background: "#151A21",
        color: "#E8EBF0",
        confirmButtonColor: "#3B66E0",
    };


    const fetchClasses = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/responsable/classes`, {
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
            setClasses(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error("Erreur chargement classes", err);
        }
    }, [token]);


    useEffect(() => {
        fetchClasses();
    }, [fetchClasses]);


    const resetForm = () => {
        setNom("");
        setNiveau("");
        setEditId(null);
        setIsFormModalOpen(false);
    };


    const validateForm = () => {
        if (!nom.trim()) {
            Swal.fire({ icon: "warning", title: "Nom requis", ...swalTheme });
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
            ? `${API_URL}/responsable/classes/${editId}`
            : `${API_URL}/responsable/classes`;


        try {
            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ nom, niveau }),
            });


            if (res.ok) {
                Swal.fire({
                    icon: "success",
                    title: editId ? "Classe mise à jour !" : "Classe créée !",
                    timer: 2000,
                    showConfirmButton: false,
                    ...swalTheme,
                });
                resetForm();
                fetchClasses();
            } else {
                const errorData = await res.json();
                Swal.fire({
                    icon: "error",
                    title: "Erreur",
                    text: errorData.message || "Une erreur est survenue.",
                    ...swalTheme,
                });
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


    const handleEdit = (classe) => {
        setEditId(classe.id);
        setNom(classe.nom);
        setNiveau(classe.niveau || "");
        setIsFormModalOpen(true);
    };


    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: "Supprimer cette classe ?",
            text: "Cette action est irréversible.",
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
                const res = await fetch(`${API_URL}/responsable/classes/${id}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    Swal.fire({
                        title: "Supprimée !",
                        icon: "success",
                        timer: 1500,
                        showConfirmButton: false,
                        ...swalTheme,
                    });
                    fetchClasses();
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


    const requestSort = (key) => {
        let direction = "asc";
        if (sortConfig.key === key && sortConfig.direction === "asc") direction = "desc";
        setSortConfig({ key, direction });
        setCurrentPage(1);
    };


    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="gc-sort-icon" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="gc-sort-icon active" />
            : <FaSortDown className="gc-sort-icon active" />;
    };


    const classesFiltrees = classes.filter((c) =>
        `${c.nom} ${c.niveau || ""}`.toLowerCase().includes(search.toLowerCase())
    );


    const sortedClasses = [...classesFiltrees].sort((a, b) => {
        const av = a[sortConfig.key] || "";
        const bv = b[sortConfig.key] || "";
        if (av < bv) return sortConfig.direction === "asc" ? -1 : 1;
        if (av > bv) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
    });


    const indexOfLastItem = currentPage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentItems = sortedClasses.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(sortedClasses.length / itemsPerPage);
    const paginate = (pageNumber) => setCurrentPage(pageNumber);


    /* ── Stats ── */
    const niveaux = [...new Set(classes.map((c) => c.niveau).filter(Boolean))];


    return (
        <div className="gc-container">


            {/* ============ STATS ============ */}
            <section className="gc-stats-row" aria-label="Indicateurs des classes">
                <article className="gc-stat-card">
                    <div className="gc-stat-icon">
                        <FaLayerGroup />
                    </div>
                    <div className="gc-stat-info">
                        <span className="gc-stat-number">{classes.length}</span>
                        <span className="gc-stat-label">Total Classes</span>
                    </div>
                </article>
                <article className="gc-stat-card">
                    <div className="gc-stat-icon">
                        <FaGraduationCap />
                    </div>
                    <div className="gc-stat-info">
                        <span className="gc-stat-number">{niveaux.length}</span>
                        <span className="gc-stat-label">Niveaux distincts</span>
                    </div>
                </article>
                <article className="gc-stat-card">
                    <div className="gc-stat-icon muted">
                        <FaSearch />
                    </div>
                    <div className="gc-stat-info">
                        <span className="gc-stat-number">{classesFiltrees.length}</span>
                        <span className="gc-stat-label">Résultats filtrés</span>
                    </div>
                </article>
            </section>


            {/* ============ BARRE D'OUTILS ============ */}
            <div className="gc-toolbar">
                <div className={`gc-search-bar ${search ? "has-count" : ""}`}>
                    <FaSearch className="gc-search-icon" />
                    <input
                        type="text"
                        placeholder="Rechercher une classe ou un niveau..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                        className="gc-search-input"
                    />
                    {search && (
                        <span className="gc-search-count">{classesFiltrees.length} résultat(s)</span>
                    )}
                </div>
            </div>


            {/* ============ TABLEAU ============ */}
            <div className="gc-table-card">
                <div className="gc-table-scroll">
                    <table className="gc-table">
                        <colgroup>
                            <col />
                            <col />
                            <col />
                        </colgroup>
                        <thead>
                            <tr>
                                <th
                                    className="gc-th-sort"
                                    onClick={() => requestSort("nom")}
                                >
                                    <span className="gc-th-inner">
                                        Classe {getSortIcon("nom")}
                                    </span>
                                </th>
                                <th
                                    className="gc-th-sort"
                                    onClick={() => requestSort("niveau")}
                                >
                                    <span className="gc-th-inner">
                                        Niveau {getSortIcon("niveau")}
                                    </span>
                                </th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {currentItems.length === 0 ? (
                                <tr>
                                    <td colSpan="3" className="gc-empty-state">
                                        <div className="gc-empty-icon">
                                            <FaLayerGroup />
                                        </div>
                                        <p>
                                            {search
                                                ? "Aucune classe ne correspond à votre recherche"
                                                : "Aucune classe enregistrée dans votre département"}
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                currentItems.map((classe) => (
                                    <tr key={classe.id} className="gc-tr">
                                        <td>
                                            <div className="gc-class-cell">
                                                <div className="gc-class-avatar">
                                                    {classe.nom.charAt(0).toUpperCase()}
                                                </div>
                                                <div className="gc-class-info">
                                                    <span className="gc-class-name">{classe.nom}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            {classe.niveau ? (
                                                <span className="gc-niveau-tag">
                                                    <FaGraduationCap className="gc-niveau-icon" />
                                                    {classe.niveau}
                                                </span>
                                            ) : (
                                                <span className="gc-no-data">— Non précisé</span>
                                            )}
                                        </td>
                                        <td>
                                            <div className="gc-actions">
                                                <button
                                                    onClick={() => handleEdit(classe)}
                                                    className="gc-action-btn edit"
                                                    title="Modifier"
                                                    aria-label="Modifier"
                                                >
                                                    <FaEdit />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(classe.id)}
                                                    className="gc-action-btn delete"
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
                <nav className="gc-pagination" aria-label="Pagination">
                    <button
                        onClick={() => paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="gc-page-btn"
                    >
                        &lt;
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                        <button
                            key={i}
                            onClick={() => paginate(i + 1)}
                            className={`gc-page-btn ${currentPage === i + 1 ? "active" : ""}`}
                        >
                            {i + 1}
                        </button>
                    ))}
                    <button
                        onClick={() => paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="gc-page-btn"
                    >
                        &gt;
                    </button>
                </nav>
            )}


            {/* ============ MODAL MODIFIER SEULEMENT ============ */}
            {isFormModalOpen && editId && (
                <div
                    className="gc-overlay"
                    onClick={(e) => e.target.className === "gc-overlay" && resetForm()}
                >
                    <div className="gc-modal">
                        <header className="gc-modal-header">
                            <div className="gc-modal-title">
                                <div className="gc-modal-icon">
                                    <FaEdit />
                                </div>
                                <div>
                                    <h3>Modifier la Classe</h3>
                                    <span className="gc-modal-subtitle">
                                        Mise à jour des informations
                                    </span>
                                </div>
                            </div>
                            <button className="gc-modal-close" onClick={resetForm} aria-label="Fermer">
                                <FaTimes />
                            </button>
                        </header>


                        <form onSubmit={handleSubmit} className="gc-form">
                            <div className="gc-field">
                                <label>Nom de la classe *</label>
                                <div className="gc-input-wrap">
                                    <FaLayerGroup className="gc-field-icon" />
                                    <input
                                        type="text"
                                        placeholder="ex: L3 Info A"
                                        value={nom}
                                        onChange={(e) => setNom(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>


                            <div className="gc-field">
                                <label>Niveau</label>
                                <div className="gc-input-wrap">
                                    <FaGraduationCap className="gc-field-icon" />
                                    <input
                                        type="text"
                                        placeholder="ex: Licence 3"
                                        value={niveau}
                                        onChange={(e) => setNiveau(e.target.value)}
                                    />
                                </div>
                            </div>


                            <div className="gc-form-actions">
                                <button
                                    type="button"
                                    className="gc-btn-cancel"
                                    onClick={resetForm}
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    className="gc-btn-submit"
                                    disabled={loading}
                                >
                                    {loading ? "Traitement..." : "Sauvegarder"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}


export default GestionClassesResponsable;