"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, Input, PasswordInput } from "@/components/ui/input";
import { Card, PageHeader } from "@/components/ui/misc";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { applyTheme, getThemePref, type ThemePref } from "@/lib/theme";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { isAdminRole, useWorkspace } from "@/lib/workspace";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <Card className="grid gap-6 p-6 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <div>{children}</div>
    </Card>
  );
}

export default function SettingsPage() {
  const { me, workspace, reloadMe } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(workspace?.name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [password, setPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [theme, setTheme] = useState<ThemePref>("system");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isAdmin = isAdminRole(workspace?.role);
  const isOwner = workspace?.role === "owner";

  useEffect(() => setName(workspace?.name ?? ""), [workspace?.name]);
  useEffect(() => setTheme(getThemePref()), []);

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader title="Settings" description="Manage your workspace and account." />

      <Section title="Workspace" description={isAdmin ? "The name everyone in this workspace sees." : "Only admins can rename the workspace."}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingName(true);
            try {
              await api.renameWorkspace(name.trim());
              await reloadMe(workspace?.id);
              toast.success("Workspace renamed");
            } catch (err) {
              toast.error((err as Error).message);
            } finally {
              setSavingName(false);
            }
          }}
        >
          <Field label="Workspace name">
            {(id) => <Input id={id} value={name} maxLength={80} required disabled={!isAdmin} onChange={(e) => setName(e.target.value)} />}
          </Field>
          {isAdmin && (
            <Button type="submit" loading={savingName} disabled={!name.trim() || name.trim() === workspace?.name}>
              Save changes
            </Button>
          )}
        </form>
      </Section>

      <Section title="Appearance" description="Choose how the app looks on this device.">
        <div className="grid grid-cols-3 gap-3">
          {(
            [
              { v: "light", label: "Light", icon: Sun },
              { v: "dark", label: "Dark", icon: Moon },
              { v: "system", label: "System", icon: Monitor },
            ] as const
          ).map((t) => (
            <button
              key={t.v}
              onClick={() => {
                applyTheme(t.v);
                setTheme(t.v);
              }}
              className={cn(
                "flex flex-col items-center gap-2 rounded-xl border p-4 text-sm transition-colors",
                theme === t.v ? "border-primary bg-primary-soft/50 font-medium text-primary" : "border-border hover:bg-surface-2",
              )}
            >
              <t.icon className="size-5" /> {t.label}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Account" description="Your sign-in details.">
        <div className="space-y-4">
          <Field label="Email">{(id) => <Input id={id} value={me?.email ?? ""} disabled />}</Field>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              if (password.length < 8) return toast.error("Use at least 8 characters.");
              setSavingPw(true);
              const { error } = await getSupabase().auth.updateUser({ password });
              setSavingPw(false);
              if (error) toast.error(error.message);
              else {
                setPassword("");
                toast.success("Password updated");
              }
            }}
          >
            <Field label="New password" hint="At least 8 characters">
              {(id) => <PasswordInput id={id} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
            </Field>
            <Button type="submit" variant="outline" loading={savingPw} disabled={!password}>
              Update password
            </Button>
          </form>
        </div>
      </Section>

      {isOwner && (
        <Card className="border-danger/30 p-6">
          <h2 className="font-semibold text-danger">Delete workspace</h2>
          <p className="mt-1 text-sm text-muted">
            Permanently deletes <span className="font-medium text-fg">{workspace?.name}</span> with all its documents,
            chats and members. This can&apos;t be undone.
          </p>
          <Button variant="danger" className="mt-4" onClick={() => setConfirmDelete(true)} disabled={(me?.workspaces.length ?? 0) <= 1}>
            Delete workspace
          </Button>
          {(me?.workspaces.length ?? 0) <= 1 && <p className="mt-2 text-xs text-muted">You can&apos;t delete your only workspace.</p>}
        </Card>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete "${workspace?.name}"?`}
        description="All documents, chats and memberships in this workspace will be permanently deleted."
        confirmLabel="Delete forever"
        onConfirm={async () => {
          try {
            await api.deleteWorkspace();
            await reloadMe();
            router.push("/chat");
            toast.success("Workspace deleted");
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}
