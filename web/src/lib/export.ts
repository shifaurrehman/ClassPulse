// Client-side report exports (F18): CSV via Blob, PDF via jspdf + autotable.
// No backend round-trip — exports exactly what the table shows.
// RFC-4180 escaping lives in @classpulse/shared (mobile shares it — AD-25).

import { buildCsvText } from "@classpulse/shared";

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

export async function downloadPdf(
  reportTitle: string,
  schoolName: string,
  fromIso: string,
  toIso: string,
  headers: Array<string | number | null | undefined>,
  rows: Array<Array<string | number | null | undefined>>,
  /** Optional key/value summary block above the table — makes single-entity
   *  reports (e.g. a student's) share-ready for parents/staff. */
  summary?: Array<{ label: string; value: string }>,
) {
  // jspdf + autotable are ~450KB of chunks — loaded on the export click,
  // never on the route. CSV needs no library and stays synchronous.
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: headers.length > 6 ? "landscape" : "portrait" });
  doc.setFontSize(14);
  doc.text(reportTitle, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(110);
  doc.text(`${schoolName} · ${fromIso} to ${toIso} · generated ${new Date().toLocaleDateString()}`, 14, 23);

  let startY = 28;
  if (summary && summary.length > 0) {
    const perRow = 3;
    const summaryRows: string[][] = [];
    for (let i = 0; i < summary.length; i += perRow) {
      summaryRows.push(
        summary.slice(i, i + perRow).flatMap(({ label, value }) => [label, value]),
      );
    }
    autoTable(doc, {
      startY,
      body: summaryRows,
      styles: { fontSize: 9, cellPadding: 2.5, minCellWidth: 26 },
      columnStyles: Object.fromEntries(
        summaryRows[0].map((_, i) => [
          i,
          i % 2 === 0
            ? { fontStyle: "bold" as const, textColor: 87, fillColor: [245, 244, 240] } // label cells
            : { textColor: 28 },
        ]),
      ),
      margin: { left: 14, right: 14 },
    });
    // jsPDF autotable exposes the final cursor position.
    startY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }

  autoTable(doc, {
    startY,
    head: [headers.map((header) => (header === null || header === undefined ? "—" : String(header)))],
    body: rows.map((row) => row.map((cell) => (cell === null || cell === undefined ? "—" : String(cell)))),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: [5, 150, 105] }, // brand emerald 600
    alternateRowStyles: { fillColor: [245, 244, 240] }, // subtle warm
  });

  doc.save(`classpulse-${reportTitle.toLowerCase().replace(/\s+/g, "-")}-${fromIso}-to-${toIso}.pdf`);
}