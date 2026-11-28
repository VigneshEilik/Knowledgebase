"use client";

import { CircleAlert, CircleCheck, FileText, Globe, LoaderCircle, Lock, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileIcon, fileKind } from "@/components/chat/FileIcon";
import UploadZone from "@/components/documents/UploadZone";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge, Card, EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { api, type DocumentItem } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { cn, formatBytes, timeAgo } from "@/lib/utils";
import { isAdminRole, useWorkspace } from "@/lib/workspace";

type Filter = "all" | "workspace" | "private";

function StatusBadge({ doc }: { doc: DocumentItem }) {
  if (doc.status === "processing")
    return (
      <Badge tone="warning">
        <LoaderCircle className="size-3 animate-spin" /> Indexing
      </Badge>
    );
  if (doc.status === "failed")
    return (
      <span title={doc.error ?? undefined}>
        <Badge tone="danger">
          <CircleAlert className="size-3" /> Failed
        </Badge>
      </span>
    );
  return (
    <Badge tone="success">
      <CircleCheck className="size-3" /> Ready
    </Badge>
  );
}

export default function DocumentsPage() {
  const { workspace } = useWorkspace();
  const toast = useToast();
  const [docs, setDocs] = useState<DocumentItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [toDelete, setToDelete] = useState<DocumentItem | null>(null);
  const isAdmin = isAdminRole(workspace?.role);

  const load = useCallback(async () => {
    try {
      setDocs(await api.documents());
    } catch (e) {
      toast.error((e as Error).message);
      setDocs((d) => d ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setDocs(null);
    load();
  }, [load, workspace?.id]);

  // Poll while anything is still indexing
  const processing = docs?.some((d) => d.status === "processing");
  useEffect(() => {
    if (!processing) return;
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [processing, load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (docs ?? []).filter(
      (d) => (filter === "all" || d.visibility === filter) && (!q || d.filename.toLowerCase().includes(q)),
    );
  }, [docs, query, filter]);

  const ready = docs?.filter((d) => d.status === "ready").length ?? 0;
  const totalChunks = docs?.reduce((a, d) => a + d.chunk_count, 0) ?? 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader title="Documents" description="Upload files to make them searchable in chat. Private files are only visible to you." />

      <div className="mb-8 grid grid-cols-3 gap-3">
        {[
          { label: "Documents", value: docs?.length ?? "–" },
          { label: "Ready", value: docs ? ready : "–" },
          { label: "Indexed passages", value: docs ? totalChunks.toLocaleString() : "–" },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <p className="text-xs text-muted">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{s.value}</p>
          </Card>
        ))}
      </div>

      <UploadZone key={workspace?.id} canShare={isAdmin} onUploaded={load} />

      <Card className="mt-8 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search documents…" className="pl-9" aria-label="Search documents" />
          </div>
          <div className="inline-flex rounded-lg border border-border bg-surface-2/50 p-0.5 text-xs font-medium">
            {(["all", "workspace", "private"] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-md px-3 py-1.5 transition-colors",
                  filter === f ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
                )}
              >
                {f === "all" ? "All" : f === "workspace" ? "Shared" : "Private"}
              </button>
            ))}
          </div>
        </div>

        {docs === null ? (
          <div className="flex justify-center py-16">
            <Spinner className="size-6" />
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={docs.length === 0 ? "No documents yet" : "No matching documents"}
            description={docs.length === 0 ? "Upload PDFs, Word or Excel files above to start asking questions." : "Try a different search or filter."}
          />
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden bg-surface-2/50 text-left text-xs text-muted md:table-header-group">
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Access</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Size</th>
                <th className="px-4 py-2.5 font-medium">Added</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((d) => {
                const canDelete = d.is_owner || (d.visibility === "workspace" && isAdmin);
                return (
                  <tr key={d.id} className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:table-row md:p-0 hover:bg-surface-2/40">
                    <td className="flex min-w-0 flex-1 basis-full items-center gap-3 md:table-cell md:px-4 md:py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <FileIcon filename={d.filename} />
                        <div className="min-w-0">
                          <p className="truncate font-medium" title={d.filename}>
                            {d.filename}
                          </p>
                          <p className="text-xs text-muted">
                            {fileKind(d.filename).label}
                            {d.status === "ready" && ` · ${d.chunk_count} passages`}
                            {d.status === "failed" && d.error && <span className="text-danger"> · {d.error}</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="md:px-4 md:py-3">
                      {d.visibility === "workspace" ? (
                        <Badge tone="primary">
                          <Globe className="size-3" /> Shared
                        </Badge>
                      ) : (
                        <Badge>
                          <Lock className="size-3" /> Private
                        </Badge>
                      )}
                    </td>
                    <td className="md:px-4 md:py-3">
                      <StatusBadge doc={d} />
                    </td>
                    <td className="text-xs text-muted tabular-nums md:px-4 md:py-3 md:text-sm">{formatBytes(d.size_bytes)}</td>
                    <td className="text-xs text-muted md:px-4 md:py-3 md:text-sm" title={new Date(d.created_at).toLocaleString()}>
                      {timeAgo(d.created_at)}
                      {!d.is_owner && d.uploader_email && <span className="block text-xs">by {d.uploader_email}</span>}
                    </td>
                    <td className="ml-auto md:px-2 md:py-3">
                      {canDelete && (
                        <button
                          onClick={() => setToDelete(d)}
                          className="rounded-md p-2 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                          aria-label={`Delete ${d.filename}`}
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete document?"
        description={
          <>
            <span className="font-medium text-fg">{toDelete?.filename}</span> will be removed from search. Past chat
            answers that cited it will keep their text.
          </>
        }
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await api.deleteDocument(toDelete.id);
            setDocs((ds) => ds?.filter((x) => x.id !== toDelete.id) ?? null);
            toast.success("Document deleted");
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}
