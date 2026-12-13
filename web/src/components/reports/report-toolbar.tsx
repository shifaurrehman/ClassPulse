"use client";

import { FileDownIcon, FileTextIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/** CSV + PDF export pair for one report table (F18). */
export function ExportButtons({
  reportName,
  reportTitle,
  schoolName,
  fromIso,
  toIso,
  headers,
  rows,
  pdfPrimary = false,
}: {
  reportName: string;
  reportTitle: string;
  schoolName: string;
  fromIso: string;
  toIso: string;
  headers: string[];
  rows: Array<Array<string | number | null>>;
  pdfPrimary?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-medium"
        onClick={() =>
          import("@/lib/export").then((m) =>
            m.downloadCsv(reportName, fromIso, toIso, headers, rows),
          )
        }
      >
        <FileDownIcon aria-hidden="true" className="size-3.5" />
        Export CSV
      </Button>
      <Button
        variant={pdfPrimary ? "default" : "outline"}
        className="h-9 gap-2 rounded-lg px-3.5 text-[13px] font-semibold"
        onClick={() =>
          import("@/lib/export").then((m) =>
            m.downloadPdf(reportTitle, schoolName, fromIso, toIso, headers, rows),
          )
        }
      >
        <FileTextIcon aria-hidden="true" className="size-3.5" />
        Download PDF
      </Button>
    </div>
  );
}
