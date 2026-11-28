"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Source } from "@/lib/api";
import { cn } from "@/lib/utils";
import { FileIcon } from "./FileIcon";

export function SourcesPanel({
  sources,
  active,
  onClose,
}: {
  sources: Source[];
  active?: number;
  onClose: () => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (active) listRef.current?.querySelector(`[data-n="${active}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Sources">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl">
        <div className="flex h-14 items-center justify-between border-b border-border px-5">
          <h2 className="font-semibold">Sources</h2>
          <button onClick={onClose} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Close sources">
            <X className="size-4" />
          </button>
        </div>
        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-5">
          {sources.length === 0 && <p className="text-sm text-muted">No sources were used for this answer.</p>}
          {sources.map((s) => (
            <div
              key={s.n}
              data-n={s.n}
              className={cn(
                "rounded-xl border p-4 transition-colors",
                s.n === active ? "border-primary bg-primary-soft/40 ring-3 ring-primary/10" : "border-border",
              )}
            >
              <div className="flex items-start gap-3">
                <FileIcon filename={s.filename} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={s.filename}>
                    {s.filename}
                  </p>
                  <p className="text-xs text-muted capitalize">{s.location}</p>
                </div>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary-soft text-xs font-semibold text-primary">
                  {s.n}
                </span>
              </div>
              <p className="mt-3 border-l-2 border-border pl-3 text-sm leading-relaxed whitespace-pre-wrap text-muted">{s.snippet}</p>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
