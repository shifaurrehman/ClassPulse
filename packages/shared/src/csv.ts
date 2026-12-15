// RFC-4180 CSV building — shared by web (Blob download) and mobile
// (share sheet via expo-file-system + expo-sharing — AD-25).

/** RFC-4180 escaping for one CSV cell (exported for unit tests). */
export function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Header + rows → CSV text (one line per row). */
export function buildCsvText(
  headers: Array<string | number | null | undefined>,
  rows: Array<Array<string | number | null | undefined>>,
): string {
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => row.map(csvEscape).join(",")),
  ].join("\n");
}