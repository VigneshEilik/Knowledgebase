"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { MenuItem, MenuLabel, MenuSeparator, Dropdown } from "@/components/ui/dropdown";
import { Field, Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { useWorkspace } from "@/lib/workspace";

function WsIcon({ name }: { name: string }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-semibold text-white dark:from-zinc-600 dark:to-zinc-800">
      {name.trim()[0]?.toUpperCase() ?? "W"}
    </span>
  );
}

export default function WorkspaceSwitcher() {
  const { me, workspace, switchWorkspace, reloadMe } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!workspace || !me) return null;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const ws = await api.createWorkspace(name.trim());
      await reloadMe(ws.id);
      setCreating(false);
      setName("");
      router.push("/documents");
      toast.success(`Workspace "${ws.name}" created`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dropdown
        className="w-full"
        trigger={({ toggle }) => (
          <button
            onClick={toggle}
            className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface p-2 text-left transition-colors hover:bg-surface-2"
          >
            <WsIcon name={workspace.name} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{workspace.name}</span>
              <span className="block text-xs text-muted capitalize">
                {workspace.role} · {workspace.member_count} member{workspace.member_count === 1 ? "" : "s"}
              </span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted" />
          </button>
        )}
      >
        {(close) => (
          <>
            <MenuLabel>Workspaces</MenuLabel>
            {me.workspaces.map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  close();
                  if (w.id !== workspace.id) {
                    switchWorkspace(w.id);
                    router.push("/chat");
                  }
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2"
              >
                <WsIcon name={w.name} />
                <span className="min-w-0 flex-1 truncate">{w.name}</span>
                {w.id === workspace.id && <Check className="size-4 text-primary" />}
              </button>
            ))}
            <MenuSeparator />
            <MenuItem
              icon={Plus}
              onClick={() => {
                close();
                setCreating(true);
              }}
            >
              Create workspace
            </MenuItem>
          </>
        )}
      </Dropdown>

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title="Create a workspace"
        description="Workspaces keep documents, members and chats separate — e.g. one per team or client."
      >
        <form onSubmit={create} className="space-y-5">
          <Field label="Workspace name">
            {(id) => <Input id={id} required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. HR Team" />}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={busy} disabled={!name.trim()}>
              Create workspace
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
