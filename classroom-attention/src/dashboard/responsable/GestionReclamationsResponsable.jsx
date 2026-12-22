import { useEffect, useState, useMemo, useRef } from "react";
import axios from "axios";
import {
    FaExclamationTriangle, FaPlus, FaTimes, FaSearch,
    FaEye, FaSort, FaSortUp, FaSortDown, FaFilePdf,
    FaFileExcel, FaFilter, FaCheckCircle, FaClock,
    FaTimesCircle, FaSpinner, FaTag, FaAlignLeft,
    FaBolt, FaInbox, FaPaperPlane, FaChevronDown,
    FaFolderOpen, FaFlag, FaCalendarAlt, FaCommentDots
} from "react-icons/fa";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { motion, AnimatePresence } from "framer-motion";
import { useSocketContext } from "../../context/SocketContext";
import "./GestionReclamationsResponsable.css";

const API_URL = "http://localhost:3000";

const SWAL_THEME = {
    background: "#151A21",
    color: "#E8EBF0",
    confirmButtonColor: "#3B66E0",
};

const STATUT_CONFIG = {
    ouverte: { label: "En attente", icon: <FaClock /> },
    en_cours: { label: "En cours", icon: <FaSpinner /> },
    resolue: { label: "Résolue", icon: <FaCheckCircle /> },
    rejetee: { label: "Rejetée", icon: <FaTimesCircle /> },
    transferee: { label: "Transférée au Super Admin", icon: <FaExclamationTriangle /> },
};

const PRIORITE_CONFIG = {
    basse: { label: "Basse", color: "#8590A0" },
    moyenne: { label: "Moyenne", color: "#A3ACBA" },
    haute: { label: "Haute", color: "#F0A04B" },
    urgente: { label: "Urgente", color: "#F26B63" },
};

const CATEGORIES = ["technique", "compte", "materiel", "autre"];
const PRIORITES = ["basse", "moyenne", "haute", "urgente"];

const INITIAL_FORM = {
    titre: "", description: "", categorie: "technique", priorite: "moyenne",
};

function CustomSelect({ value, onChange, options, icon: Icon, className = "", ariaLabel }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    const current = options.find((o) => o.value === value);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (ref.current && !ref.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const choisir = (val) => {
        onChange(val);
        setOpen(false);
    };

    return (
        <div
            className={`rec-select ${className}`}
            ref={ref}
            onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
        >
            <button
                type="button"
                className={`rec-select-trigger ${open ? "open" : ""}`}
                onClick={() => setOpen((o) => !o)}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-label={ariaLabel}
            >
                {Icon && <Icon className="rec-select-icon" aria-hidden="true" />}
                <span className="rec-select-value">
                    {current?.label || "Sélectionner"}
                </span>
                <FaChevronDown
                    aria-hidden="true"
                    className={`rec-select-chevron ${open ? "rotated" : ""}`}
                />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.ul
                        className="rec-select-list"
                        role="listbox"
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                    >
                        {options.map((o) => (
                            <li
                                key={o.value}
                                role="option"
                                aria-selected={o.value === value}
                                tabIndex={0}
                                className={`rec-select-option ${o.value === value ? "active" : ""}`}
                                onClick={() => choisir(o.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        choisir(o.value);
                                    }
                                }}
                            >
                                {o.color && (
                                    <span
                                        className="rec-select-dot"
                                        style={{ background: o.color }}
                                        aria-hidden="true"
                                    />
                                )}
                                {o.label}
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

export default function GestionReclamationsResponsable() {
    const [reclamations, setReclamations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showFormModal, setShowFormModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedRec, setSelectedRec] = useState(null);
    const [form, setForm] = useState(INITIAL_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [filterStatut, setFilterStatut] = useState("tous");
    const [filterPriorite, setFilterPriorite] = useState("tous");
    const [sortConfig, setSortConfig] = useState({ key: "createdAt", direction: "desc" });
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    const token = localStorage.getItem("token");
    const { socket } = useSocketContext();
    const responsableId = Number(localStorage.getItem("userId"));

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/reclamations-internes/mine`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setReclamations(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error(err);
            Swal.fire({
                ...SWAL_THEME,
                icon: "error",
                title: "Erreur de chargement",
                text: "Impossible de charger vos réclamations.",
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    useEffect(() => {
        if (!socket || !responsableId) return;

        const handler = (recMiseAJour) => {
            setReclamations((prev) =>
                prev.map((r) => (r.id === recMiseAJour.id ? recMiseAJour : r))
            );
        };

        socket.on(`reclamation_interne_maj_${responsableId}`, handler);

        return () => { socket.off(`reclamation_interne_maj_${responsableId}`, handler); };
    }, [socket, responsableId]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError("");
        if (!form.titre.trim()) {
            setFormError("Le titre est obligatoire.");
            return;
        }
        if (form.description.trim().length < 10) {
            setFormError("La description doit contenir au moins 10 caractères.");
            return;
        }
        setSubmitting(true);
        try {
            await axios.post(`${API_URL}/reclamations-internes`, form, {
                headers: { Authorization: `Bearer ${token}` },
            });
            Swal.fire({
                ...SWAL_THEME,
                icon: "success",
                title: "Réclamation envoyée !",
                text: "Votre réclamation a été transmise à l'administrateur.",
                timer: 2500,
                timerProgressBar: true,
            });
            closeFormModal();
            fetchData();
        } catch (err) {
            setFormError(err.response?.data?.message || "Erreur lors de l'envoi.");
        } finally {
            setSubmitting(false);
        }
    };

    const closeFormModal = () => {
        setForm(INITIAL_FORM);
        setFormError("");
        setShowFormModal(false);
    };

    const viewDetails = (rec) => {
        setSelectedRec(rec);
        setShowDetailModal(true);
    };

    const requestSort = (key) => {
        setSortConfig((prev) => ({
            key,
            direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
        }));
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <FaSort className="rec-sort-icon" aria-hidden="true" />;
        return sortConfig.direction === "asc"
            ? <FaSortUp className="rec-sort-icon active" aria-hidden="true" />
            : <FaSortDown className="rec-sort-icon active" aria-hidden="true" />;
    };

    const renderSortableTh = (key, label) => (
        <th
            scope="col"
            aria-sort={
                sortConfig.key === key
                    ? sortConfig.direction === "asc" ? "ascending" : "descending"
                    : "none"
            }
        >
            <button type="button" className="rec-th-btn" onClick={() => requestSort(key)}>
                {label}
                {getSortIcon(key)}
            </button>
        </th>
    );

    const processed = useMemo(() => {
        let data = [...reclamations];
        if (searchTerm)
            data = data.filter((r) =>
                `${r.titre} ${r.description} ${r.categorie}`
                    .toLowerCase().includes(searchTerm.toLowerCase())
            );
        if (filterStatut !== "tous")
            data = data.filter((r) => r.statut === filterStatut);
        if (filterPriorite !== "tous")
            data = data.filter((r) => r.priorite === filterPriorite);
        data.sort((a, b) => {
            const vA = a[sortConfig.key] ?? "";
            const vB = b[sortConfig.key] ?? "";
            if (vA < vB) return sortConfig.direction === "asc" ? -1 : 1;
            if (vA > vB) return sortConfig.direction === "asc" ? 1 : -1;
            return 0;
        });
        return data;
    }, [reclamations, searchTerm, filterStatut, filterPriorite, sortConfig]);

    const totalPages = Math.ceil(processed.length / ITEMS_PER_PAGE);
    const paginated = processed.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const stats = useMemo(() => ({
        total: reclamations.length,
        ouverte: reclamations.filter((r) => r.statut === "ouverte").length,
        en_cours: reclamations.filter((r) => r.statut === "en_cours").length,
        resolue: reclamations.filter((r) => r.statut === "resolue").length,
        rejetee: reclamations.filter((r) => r.statut === "rejetee").length,
    }), [reclamations]);

    const exportPDF = () => {
        const doc = new jsPDF();
        doc.text("SmartClass - Mes Réclamations", 14, 20);
        autoTable(doc, {
            head: [["Titre", "Catégorie", "Priorité", "Statut", "Date"]],
            body: processed.map((r) => [
                r.titre,
                r.categorie,
                PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                STATUT_CONFIG[r.statut]?.label || r.statut,
                new Date(r.createdAt).toLocaleDateString("fr-FR"),
            ]),
            startY: 30,
            headStyles: { fillColor: [59, 102, 224] },
        });
        doc.save("Reclamations.pdf");
    };

    const exportExcel = () => {
        const ws = XLSX.utils.json_to_sheet(
            processed.map((r) => ({
                Titre: r.titre,
                Catégorie: r.categorie,
                Priorité: PRIORITE_CONFIG[r.priorite]?.label || r.priorite,
                Statut: STATUT_CONFIG[r.statut]?.label || r.statut,
                Description: r.description,
                Date: new Date(r.createdAt).toLocaleDateString("fr-FR"),
            }))
        );
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Reclamations");
        XLSX.writeFile(wb, "Reclamations.xlsx");
    };

    const renderPriorite = (priorite) => {
        const cle = PRIORITE_CONFIG[priorite] ? priorite : "moyenne";
        return (
            <span className={`rec-priority rec-priority--${cle}`}>
                <span className="rec-signal" aria-hidden="true">
                    <i /><i /><i /><i />
                </span>
                {PRIORITE_CONFIG[cle].label}
            </span>
        );
    };

    return (
        <div className="rec-page">

            {/* FILTRES PAR STATUT */}
            <section className="rec-stats" aria-label="Filtrer par statut">
                {[
                    { label: "Total", value: stats.total, key: "tous" },
                    { label: "En attente", value: stats.ouverte, key: "ouverte" },
                    { label: "En cours", value: stats.en_cours, key: "en_cours" },
                    { label: "Résolues", value: stats.resolue, key: "resolue" },
                    { label: "Rejetées", value: stats.rejetee, key: "rejetee" },
                ].map((s) => {
                    const actif = filterStatut === s.key;
                    return (
                        <motion.button
                            type="button"
                            key={s.key}
                            className={`rec-stat rec-stat--${s.key} ${actif ? "active" : ""}`}
                            onClick={() => { setFilterStatut(s.key); setCurrentPage(1); }}
                            aria-pressed={actif}
                            whileHover={{ y: -2 }}
                            transition={{ duration: 0.18 }}
                        >
                            <span className="rec-stat-value">{s.value}</span>
                            <span className="rec-stat-label">{s.label}</span>
                        </motion.button>
                    );
                })}
            </section>

            {/* BARRE D'OUTILS */}
            <section className="rec-controls">
                <div className="rec-search" role="search">
                    <FaSearch className="rec-search-icon" aria-hidden="true" />
                    <input
                        type="text"
                        aria-label="Rechercher une réclamation"
                        placeholder="Rechercher une réclamation..."
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                    {searchTerm && (
                        <button
                            type="button"
                            className="rec-search-clear"
                            onClick={() => setSearchTerm("")}
                            aria-label="Effacer la recherche"
                        >
                            <FaTimes aria-hidden="true" />
                        </button>
                    )}
                </div>

                <div className="rec-toolbar">
                    <CustomSelect
                        icon={FaFilter}
                        ariaLabel="Filtrer par priorité"
                        value={filterPriorite}
                        onChange={(val) => { setFilterPriorite(val); setCurrentPage(1); }}
                        className="rec-select--filter"
                        options={[
                            { value: "tous", label: "Toutes priorités" },
                            ...PRIORITES.map((p) => ({
                                value: p,
                                label: PRIORITE_CONFIG[p].label,
                                color: PRIORITE_CONFIG[p].color,
                            })),
                        ]}
                    />

                    <button type="button" className="rec-btn-primary" onClick={() => setShowFormModal(true)}>
                        <FaPlus aria-hidden="true" />
                        <span>Signaler un problème</span>
                    </button>

                    <button
                        type="button"
                        className="rec-btn-ghost"
                        onClick={exportPDF}
                        disabled={processed.length === 0}
                    >
                        <FaFilePdf aria-hidden="true" />
                        <span>PDF</span>
                    </button>

                    <button
                        type="button"
                        className="rec-btn-ghost"
                        onClick={exportExcel}
                        disabled={processed.length === 0}
                    >
                        <FaFileExcel aria-hidden="true" />
                        <span>Excel</span>
                    </button>
                </div>
            </section>

            {/* TABLEAU */}
            <section className="rec-table-card">
                <div className="rec-table-scroll">
                    <table className="rec-table" aria-busy={loading}>
                        <thead>
                            <tr>
                                {renderSortableTh("titre", "Titre")}
                                {renderSortableTh("categorie", "Catégorie")}
                                {renderSortableTh("priorite", "Priorité")}
                                {renderSortableTh("statut", "Statut")}
                                {renderSortableTh("createdAt", "Date")}
                                <th scope="col">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                [...Array(3)].map((_, i) => (
                                    <tr key={i} className="rec-skeleton-row">
                                        <td><div className="rec-skeleton rec-skeleton--title" /></td>
                                        <td><div className="rec-skeleton rec-skeleton--short" /></td>
                                        <td><div className="rec-skeleton rec-skeleton--short" /></td>
                                        <td><div className="rec-skeleton rec-skeleton--short" /></td>
                                        <td><div className="rec-skeleton rec-skeleton--short" /></td>
                                        <td><div className="rec-skeleton rec-skeleton--icon" /></td>
                                    </tr>
                                ))
                            ) : paginated.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="rec-empty-cell">
                                        <div className="rec-empty">
                                            <FaInbox aria-hidden="true" />
                                            <p>
                                                {searchTerm || filterStatut !== "tous"
                                                    ? "Aucune réclamation ne correspond à vos filtres"
                                                    : "Aucune réclamation envoyée pour le moment"
                                                }
                                            </p>
                                            {!searchTerm && filterStatut === "tous" && (
                                                <button
                                                    type="button"
                                                    className="rec-btn-primary"
                                                    onClick={() => setShowFormModal(true)}
                                                >
                                                    <FaPlus aria-hidden="true" />
                                                    Signaler un problème
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                <AnimatePresence>
                                    {paginated.map((rec) => {
                                        const statutKey = STATUT_CONFIG[rec.statut] ? rec.statut : "ouverte";
                                        const sc = STATUT_CONFIG[statutKey];
                                        return (
                                            <motion.tr
                                                key={rec.id}
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                exit={{ opacity: 0 }}
                                            >
                                                <td>
                                                    <div className="rec-title-cell">
                                                        <span className="rec-title">{rec.titre}</span>
                                                        <span className="rec-description">
                                                            {rec.description.length > 45
                                                                ? rec.description.substring(0, 45) + "…"
                                                                : rec.description}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span className="rec-tag">{rec.categorie}</span>
                                                </td>

                                                <td>
                                                    {renderPriorite(rec.priorite)}
                                                </td>

                                                <td>
                                                    <span className={`rec-status rec-status--${statutKey}`}>
                                                        {sc.icon}
                                                        {sc.label}
                                                    </span>
                                                </td>

                                                <td className="rec-date">
                                                    {new Date(rec.createdAt).toLocaleDateString("fr-FR")}
                                                </td>

                                                <td className="rec-td-actions">
                                                    <button
                                                        type="button"
                                                        className="rec-icon-btn"
                                                        onClick={() => viewDetails(rec)}
                                                        title="Voir détails"
                                                        aria-label="Voir détails"
                                                    >
                                                        <FaEye aria-hidden="true" />
                                                    </button>
                                                </td>
                                            </motion.tr>
                                        );
                                    })}
                                </AnimatePresence>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            {/* PAGINATION */}
            {!loading && totalPages > 1 && (
                <nav className="rec-pagination" aria-label="Pagination">
                    <span className="rec-pagination-info">
                        {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                        {Math.min(currentPage * ITEMS_PER_PAGE, processed.length)} sur {processed.length}
                    </span>

                    <div className="rec-pagination-controls">
                        <button
                            type="button"
                            onClick={() => setCurrentPage(1)}
                            disabled={currentPage === 1}
                            className="rec-page-btn"
                            aria-label="Première page"
                        >
                            «
                        </button>
                        <button
                            type="button"
                            onClick={() => setCurrentPage(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="rec-page-btn"
                            aria-label="Page précédente"
                        >
                            &lt;
                        </button>

                        <div className="rec-page-numbers">
                            {[...Array(totalPages)].map((_, i) => {
                                const page = i + 1;
                                const show = page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                                const dots = Math.abs(page - currentPage) === 2 && page !== 1 && page !== totalPages;
                                if (dots) return <span key={i} className="rec-page-dots" aria-hidden="true">…</span>;
                                if (!show) return null;
                                const actif = currentPage === page;
                                return (
                                    <button
                                        type="button"
                                        key={i}
                                        onClick={() => setCurrentPage(page)}
                                        className={`rec-page-btn ${actif ? "active" : ""}`}
                                        aria-current={actif ? "page" : undefined}
                                    >
                                        {page}
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={() => setCurrentPage(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="rec-page-btn"
                            aria-label="Page suivante"
                        >
                            &gt;
                        </button>
                        <button
                            type="button"
                            onClick={() => setCurrentPage(totalPages)}
                            disabled={currentPage === totalPages}
                            className="rec-page-btn"
                            aria-label="Dernière page"
                        >
                            »
                        </button>
                    </div>
                </nav>
            )}

            {/* MODALE FORMULAIRE */}
            <AnimatePresence>
                {showFormModal && (
                    <motion.div
                        className="rec-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={closeFormModal}
                    >
                        <motion.div
                            className="rec-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="rec-form-titre"
                            initial={{ opacity: 0, y: 16, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 16, scale: 0.98 }}
                            transition={{ duration: 0.2 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <header className="rec-modal-header">
                                <div className="rec-modal-heading">
                                    <span className="rec-modal-icon" aria-hidden="true">
                                        <FaExclamationTriangle />
                                    </span>
                                    <h3 id="rec-form-titre">Signaler un problème à l'administrateur</h3>
                                </div>
                                <button
                                    type="button"
                                    className="rec-modal-close"
                                    onClick={closeFormModal}
                                    aria-label="Fermer"
                                >
                                    <FaTimes aria-hidden="true" />
                                </button>
                            </header>

                            <form onSubmit={handleSubmit} className="rec-form">
                                <div className="rec-field">
                                    <label htmlFor="rec-titre">Titre *</label>
                                    <div className="rec-input">
                                        <FaTag className="rec-input-icon" aria-hidden="true" />
                                        <input
                                            id="rec-titre"
                                            type="text"
                                            placeholder="Ex : Salle B302 en désordre"
                                            value={form.titre}
                                            onChange={(e) => setForm({ ...form, titre: e.target.value })}
                                            required
                                            autoComplete="off"
                                        />
                                    </div>
                                </div>

                                <div className="rec-form-row">
                                    <div className="rec-field">
                                        <span className="rec-label">Catégorie</span>
                                        <CustomSelect
                                            icon={FaFolderOpen}
                                            ariaLabel="Catégorie"
                                            value={form.categorie}
                                            onChange={(val) => setForm({ ...form, categorie: val })}
                                            className="rec-select--field"
                                            options={CATEGORIES.map((c) => ({
                                                value: c,
                                                label: c.charAt(0).toUpperCase() + c.slice(1),
                                            }))}
                                        />
                                    </div>

                                    <div className="rec-field">
                                        <span className="rec-label">Priorité</span>
                                        <CustomSelect
                                            icon={FaBolt}
                                            ariaLabel="Priorité"
                                            value={form.priorite}
                                            onChange={(val) => setForm({ ...form, priorite: val })}
                                            className="rec-select--field"
                                            options={PRIORITES.map((p) => ({
                                                value: p,
                                                label: PRIORITE_CONFIG[p].label,
                                                color: PRIORITE_CONFIG[p].color,
                                            }))}
                                        />
                                    </div>
                                </div>

                                <div className="rec-field">
                                    <label htmlFor="rec-description">Description *</label>
                                    <div className="rec-input rec-input--multi">
                                        <FaAlignLeft className="rec-input-icon" aria-hidden="true" />
                                        <textarea
                                            id="rec-description"
                                            className="rec-textarea"
                                            placeholder="Décrivez le problème en détail (min. 10 caractères)..."
                                            value={form.description}
                                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                                            rows={4}
                                            required
                                        />
                                    </div>
                                </div>

                                {formError && (
                                    <div className="rec-error" role="alert">
                                        <FaExclamationTriangle aria-hidden="true" />
                                        <span>{formError}</span>
                                    </div>
                                )}

                                <div className="rec-form-actions">
                                    <button type="button" className="rec-btn-ghost" onClick={closeFormModal}>
                                        Annuler
                                    </button>
                                    <button type="submit" className="rec-btn-primary" disabled={submitting}>
                                        {submitting
                                            ? <><span className="rec-spinner" aria-hidden="true" /> Envoi en cours...</>
                                            : <><FaPaperPlane aria-hidden="true" /> Envoyer la réclamation</>
                                        }
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* MODALE DÉTAIL */}
            <AnimatePresence>
                {showDetailModal && selectedRec && (
                    <motion.div
                        className="rec-overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowDetailModal(false)}
                    >
                        <motion.div
                            className="rec-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="rec-detail-titre"
                            initial={{ opacity: 0, y: 16, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 16, scale: 0.98 }}
                            transition={{ duration: 0.2 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <header className="rec-modal-header">
                                <div className="rec-modal-heading">
                                    <span className="rec-modal-icon" aria-hidden="true">
                                        <FaEye />
                                    </span>
                                    <h3 id="rec-detail-titre">Détail de la réclamation</h3>
                                </div>
                                <button
                                    type="button"
                                    className="rec-modal-close"
                                    onClick={() => setShowDetailModal(false)}
                                    aria-label="Fermer"
                                >
                                    <FaTimes aria-hidden="true" />
                                </button>
                            </header>

                            <div className="rec-details">
                                <div className="rec-details-identity">
                                    <h4>{selectedRec.titre}</h4>
                                    <span className="rec-details-id">#{selectedRec.id}</span>
                                </div>

                                <div className="rec-details-grid">
                                    <div className="rec-detail">
                                        <span className="rec-detail-label">
                                            <FaFolderOpen aria-hidden="true" />
                                            Catégorie
                                        </span>
                                        <span className="rec-detail-value">
                                            {selectedRec.categorie.charAt(0).toUpperCase() + selectedRec.categorie.slice(1)}
                                        </span>
                                    </div>

                                    <div className="rec-detail">
                                        <span className="rec-detail-label">
                                            <FaBolt aria-hidden="true" />
                                            Priorité
                                        </span>
                                        <span className="rec-detail-value">
                                            {renderPriorite(selectedRec.priorite)}
                                        </span>
                                    </div>

                                    <div className="rec-detail">
                                        <span className="rec-detail-label">
                                            <FaFlag aria-hidden="true" />
                                            Statut
                                        </span>
                                        <span className="rec-detail-value">
                                            <span className={`rec-status rec-status--${selectedRec.statut}`}>
                                                {STATUT_CONFIG[selectedRec.statut]?.icon}
                                                {STATUT_CONFIG[selectedRec.statut]?.label}
                                            </span>
                                        </span>
                                    </div>

                                    <div className="rec-detail">
                                        <span className="rec-detail-label">
                                            <FaCalendarAlt aria-hidden="true" />
                                            Date
                                        </span>
                                        <span className="rec-detail-value">
                                            {new Date(selectedRec.createdAt).toLocaleDateString("fr-FR")}
                                        </span>
                                    </div>

                                    <div className="rec-detail rec-detail--full">
                                        <span className="rec-detail-label">
                                            <FaAlignLeft aria-hidden="true" />
                                            Description
                                        </span>
                                        <span className="rec-detail-value rec-detail-text">
                                            {selectedRec.description}
                                        </span>
                                    </div>

                                    {selectedRec.reponseAdmin && (
                                        <div className="rec-detail rec-detail--full rec-detail--reponse">
                                            <span className="rec-detail-label">
                                                <FaCommentDots aria-hidden="true" />
                                                Réponse de l'administrateur
                                            </span>
                                            <span className="rec-detail-value rec-detail-text">
                                                {selectedRec.reponseAdmin}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}