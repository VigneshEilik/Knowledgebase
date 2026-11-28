import { File, FileSpreadsheet, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export function fileKind(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return { label: "PDF", tone: "bg-red-500/10 text-red-600 dark:text-red-400", Icon: FileText };
  if (ext === "docx") return { label: "Word", tone: "bg-blue-500/10 text-blue-600 dark:text-blue-400", Icon: FileText };
  if (["xlsx", "xlsm", "csv"].includes(ext))
    return { label: ext === "csv" ? "CSV" : "Excel", tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", Icon: FileSpreadsheet };
  return { label: ext.toUpperCase(), tone: "bg-surface-2 text-muted", Icon: File };
}

export function FileIcon({ filename, className }: { filename: string; className?: string }) {
  const { tone, Icon } = fileKind(filename);
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone, className)}>
      <Icon className="size-4.5" />
    </span>
  );
}
