"use client";

import { CloudUpload, Globe, Lock } from "lucide-react";
import { useRef, useState } from "react";
import { FileIcon } from "@/components/chat/FileIcon";
import { uploadDocument, type Visibility } from "@/lib/api";
import { ACCEPTED_FILES, MAX_UPLOAD_MB } from "@/lib/config";
import { useToast } from "@/lib/toast";
import { cn, formatBytes } from "@/lib/utils";

interface QueueItem {
  key: string;
  file: File;
  progress: number;
  error?: string;
}

const EXT = ACCEPTED_FILES.split(",");

export default function UploadZone({ canShare, onUploaded }: { canShare: boolean; onUploaded: () => void }) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [visibility, setVisibility] = useState<Visibility>(canShare ? "workspace" : "private");
  const [queue, setQueue] = useState<QueueItem[]>([]);

  async function handle(files: FileList | File[]) {
    const list = Array.from(files);
    const items: QueueItem[] = [];
    for (const file of list) {
      const ext = "." + (file.name.split(".").pop() ?? "").toLowerCase();
      if (!EXT.includes(ext)) {
        toast.error(`${file.name}: unsupported type. Use PDF, Word (.docx), Excel (.xlsx) or CSV.`);
        continue;
      }
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        toast.error(`${file.name} is larger than ${MAX_UPLOAD_MB} MB.`);
        continue;
      }
      items.push({ key: `${file.name}-${file.size}-${Math.random()}`, file, progress: 0 });
    }
    if (!items.length) return;
    setQueue((q) => [...q, ...items]);

    let ok = 0;
    for (const item of items) {
      try {
        await uploadDocument(item.file, visibility, (p) =>
          setQueue((q) => q.map((x) => (x.key === item.key ? { ...x, progress: p } : x))),
        );
        ok++;
        setQueue((q) => q.filter((x) => x.key !== item.key));
        onUploaded();
      } catch (e) {
        setQueue((q) => q.map((x) => (x.key === item.key ? { ...x, error: (e as Error).message } : x)));
      }
    }
    if (ok) toast.success(`${ok} file${ok > 1 ? "s" : ""} uploaded — indexing in the background.`);
  }

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) handle(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragging ? "border-primary bg-primary-soft/50" : "border-border bg-surface hover:border-primary/50 hover:bg-surface-2/50",
        )}
      >
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <CloudUpload className="size-6" />
        </span>
        <p className="mt-4 text-sm font-medium">
          <span className="text-primary">Click to upload</span> or drag and drop
        </p>
        <p className="mt-1 text-xs text-muted">PDF, Word, Excel or CSV · up to {MAX_UPLOAD_MB} MB each</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILES}
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handle(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">Visible to:</span>
        <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
          {(
            [
              { v: "workspace", label: "Everyone in workspace", icon: Globe },
              { v: "private", label: "Only me", icon: Lock },
            ] as const
          ).map((o) => {
            const disabled = o.v === "workspace" && !canShare;
            return (
              <button
                key={o.v}
                disabled={disabled}
                title={disabled ? "Only workspace admins can share documents with everyone" : undefined}
                onClick={() => setVisibility(o.v)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  visibility === o.v ? "bg-primary-soft text-primary" : "text-muted hover:text-fg",
                )}
              >
                <o.icon className="size-3.5" /> {o.label}
              </button>
            );
          })}
        </div>
      </div>

      {queue.length > 0 && (
        <ul className="space-y-2">
          {queue.map((q) => (
            <li key={q.key} className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3">
              <FileIcon filename={q.file.name} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{q.file.name}</span>
                  <span className="shrink-0 text-xs text-muted">{formatBytes(q.file.size)}</span>
                </div>
                {q.error ? (
                  <p className="mt-1 text-xs text-danger">{q.error}</p>
                ) : (
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round(q.progress * 100)}%` }} />
                  </div>
                )}
              </div>
              {q.error && (
                <button onClick={() => setQueue((x) => x.filter((i) => i.key !== q.key))} className="text-xs text-muted hover:text-fg">
                  Dismiss
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
