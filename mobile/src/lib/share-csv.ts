// Scoped CSV share for mobile reports (AD-25/AD-26): builds the CSV from
// exactly the rows the screen shows and hands it to the OS share sheet.
// PDF export stays web-only (AD-25 registered cut).

import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { buildCsvText, feeInvoiceArtifact, type FeeInvoiceRead } from "@classpulse/shared";

export async function shareReportCsv(
  reportName: string,
  fromIso: string,
  toIso: string,
  headers: Array<string | number | null | undefined>,
  rows: Array<Array<string | number | null | undefined>>,
): Promise<void> {
  const csv = buildCsvText(headers, rows);
  const filename = `classpulse-${reportName}-${fromIso}-to-${toIso}.csv`;
  const file = new File(Paths.cache, filename);
  // BOM so Excel opens UTF-8 content correctly (web parity).
  await file.write(`﻿${csv}`);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      dialogTitle: "Share report",
    });
  } else {
    throw new Error("Sharing is not available on this device.");
  }
}

// Per-invoice parent artifact (F21 Phase C, #98): the same shared content
// builder web renders as CSV+PDF; mobile shares the CSV from the OS sheet —
// the school sends it to the parent from its own WhatsApp number (AD-25:
// PDF export stays web-only, the registered cut).

export async function shareInvoiceCsv(invoice: FeeInvoiceRead, schoolName: string): Promise<void> {
  const artifact = feeInvoiceArtifact(invoice, schoolName);
  const csv = buildCsvText(artifact.headers, artifact.rows);
  const file = new File(Paths.cache, `${artifact.filenameStem}.csv`);
  // BOM so Excel opens UTF-8 content correctly (web + report-share parity).
  await file.write(`﻿${csv}`);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      dialogTitle: "Share fee invoice",
    });
  } else {
    throw new Error("Sharing is not available on this device.");
  }
}
