// Client-side report exports (F18): CSV via Blob, PDF via jspdf + autotable.
// No backend round-trip — exports exactly what the table shows.
// RFC-4180 escaping lives in @classpulse/shared (mobile shares it — AD-25).

import { buildCsvText } from "@classpulse/shared";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function downloadCsv(
  reportName: string,
  fromIso: string,
  toIso: string,
  headers: Array<string | number | null | undefined>,
  rows: Array<Array<string | number | null | undefined>>,
) {
  const csv = buildCsvText(headers, rows);
  // BOM so Excel opens UTF-8 content correctly.
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" });
  download(blob, `classpulse-${reportName}-${fromIso}-to-${toIso}.csv`);
}

export function downloadPdf(
  reportTitle: string,
  schoolName: string,
  fromIso: string,
  toIso: string,
  headers: Array<string | number | null | undefined>,
  rows: Array<Array<string | number | null | undefined>>,
) {
  const doc = new jsPDF({ orientation: headers.length > 6 ? "landscape" : "portrait" });
  doc.setFontSize(14);
  doc.text(reportTitle, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(`${schoolName} · ${fromIso} to ${toIso} · generated ${new Date().toLocaleDateString()}`, 14, 23);

  autoTable(doc, {
    startY: 28,
    head: [headers.map((header) => (header === null || header === undefined ? "—" : String(header)))],
    body: rows.map((row) => row.map((cell) => (cell === null || cell === undefined ? "—" : String(cell)))),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [5, 150, 105] }, // brand emerald 600
    alternateRowStyles: { fillColor: [245, 244, 240] }, // subtle warm
  });

  doc.save(`classpulse-${reportTitle.toLowerCase().replace(/\s+/g, "-")}-${fromIso}-to-${toIso}.pdf`);
}