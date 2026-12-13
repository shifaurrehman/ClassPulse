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
}: {
  reportName: string;
  reportTitle: string;
  schoolName: string;
  fromIso: string;
  toIso: string;
  headers: string[];
  rows: Array<Array<string | number | null>>;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          import("@/lib/export").then((m) =>
            m.downloadCsv(reportName, fromIso, toIso, headers, rows),
          )
        }
      >
        <FileDownIcon aria-hidden="true" className="size-4" />
        CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          import("@/lib/export").then((m) =>
            m.downloadPdf(reportTitle, schoolName, fromIso, toIso, headers, rows),
          )
        }
      >
        <FileTextIcon aria-hidden="true" className="size-4" />
        PDF
      </Button>
    </div>
  );
}
