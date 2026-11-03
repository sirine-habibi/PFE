
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// =====================
// EXPORT ADMINS
// =====================
export const exportAdminsPDF = (admins) => {
  const doc = new jsPDF();

  // Header
  doc.setFillColor(15, 15, 15);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 0, 0);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SMARTCLASS', 14, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text('Rapport des Administrateurs', 14, 23);
  doc.setFontSize(9);
  doc.text(`Généré le : ${new Date().toLocaleDateString('fr-FR')}`, 150, 23);

  // Tableau
  autoTable(doc, {
    startY: 35,
    head: [['Nom', 'Email', 'Téléphone', 'Institut', 'Date', 'Statut']],
    body: admins.map(a => [
      a.nom,
      a.email,
      a.telephone || '—',
      a.institut?.nom || 'Non assigné',
      new Date(a.createdAt).toLocaleDateString('fr-FR'),
      a.isBlocked ? 'Bloqué' : a.isActive ? 'Actif' : 'En attente'
    ]),
    headStyles: {
      fillColor: [180, 0, 0],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 30, 30]
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    styles: { cellPadding: 4 }
  });

  // Footer
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} / ${pageCount}`, 180, 290);
    doc.text('SmartClass © 2026', 14, 290);
  }

  doc.save(`admins_${new Date().toLocaleDateString('fr-FR')}.pdf`);
};

export const exportAdminsExcel = (admins) => {
  const data = admins.map(a => ({
    'Nom Complet': a.nom,
    'Email': a.email,
    'Téléphone': a.telephone || '—',
    'Institut': a.institut?.nom || 'Non assigné',
    'Date Création': new Date(a.createdAt).toLocaleDateString('fr-FR'),
    'Statut': a.isBlocked ? 'Bloqué' : a.isActive ? 'Actif' : 'En attente'
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();

  // Style colonnes
  ws['!cols'] = [
    { wch: 25 }, { wch: 30 }, { wch: 20 },
    { wch: 35 }, { wch: 15 }, { wch: 15 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Administrateurs');
  XLSX.writeFile(wb, `admins_${new Date().toLocaleDateString('fr-FR')}.xlsx`);
};

// =====================
// EXPORT INSTITUTS
// =====================
export const exportInstitutsPDF = (instituts) => {
  const doc = new jsPDF();

  // Header
  doc.setFillColor(15, 15, 15);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 0, 0);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SMARTCLASS', 14, 15);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(11);
  doc.text('Rapport des Instituts', 14, 23);
  doc.setFontSize(9);
  doc.text(`Généré le : ${new Date().toLocaleDateString('fr-FR')}`, 150, 23);

  // Tableau
  autoTable(doc, {
    startY: 35,
    head: [['Nom', 'Ville', 'Adresse', 'Étudiants', 'Dept.', 'Salles', 'Statut']],
    body: instituts.map(i => [
      i.nom,
      i.ville,
      i.adresse,
      i.effectif,
      i.nbDepartements,
      i.nbSalles,
      i.status
    ]),
    headStyles: {
      fillColor: [180, 0, 0],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [30, 30, 30]
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    styles: { cellPadding: 4 },
    columnStyles: {
      2: { cellWidth: 50 } // adresse plus large
    }
  });

  // Footer
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} / ${pageCount}`, 180, 290);
    doc.text('SmartClass © 2026', 14, 290);
  }

  doc.save(`instituts_${new Date().toLocaleDateString('fr-FR')}.pdf`);
};

export const exportInstitutsExcel = (instituts) => {
  const data = instituts.map(i => ({
    'Nom': i.nom,
    'Ville': i.ville,
    'Adresse': i.adresse,
    'Étudiants': i.effectif,
    'Départements': i.nbDepartements,
    'Salles': i.nbSalles,
    'Statut': i.status
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();

  ws['!cols'] = [
    { wch: 35 }, { wch: 15 }, { wch: 40 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }
  ];

  XLSX.utils.book_append_sheet(wb, ws, 'Instituts');
  XLSX.writeFile(wb, `instituts_${new Date().toLocaleDateString('fr-FR')}.xlsx`);
};