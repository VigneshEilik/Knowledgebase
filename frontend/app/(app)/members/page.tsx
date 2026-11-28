"use client";

import { Clock, Mail, UserPlus, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Avatar, Badge, Card, EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { api, type Invite, type Member } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { timeAgo } from "@/lib/utils";
import { isAdminRole, useWorkspace } from "@/lib/workspace";

const ROLE_HELP: Record<string, string> = {
  owner: "Full control, including deleting the workspace",
  admin: "Can invite people and share documents with everyone",
  member: "Can chat and upload private documents",
};

export default function MembersPage() {
  const { me, workspace, reloadMe } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<{ members: Member[]; invites: Invite[] } | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "admin">("member");
  const [inviting, setInviting] = useState(false);
  const [toRemove, setToRemove] = useState<Member | null>(null);
  const isAdmin = isAdminRole(workspace?.role);

  const load = useCallback(async () => {
    try {
      setData(await api.members());
    } catch (e) {
      toast.error((e as Error).message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setData(null);
    load();
  }, [load, workspace?.id]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      await api.invite(email.trim(), role);
      toast.success(`Invite created for ${email.trim()}`);
      setEmail("");
      load();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setInviting(false);
    }
  }

  const leaving = toRemove?.user_id === me?.id;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader title="Members" description={`People with access to ${workspace?.name}.`} />

      {isAdmin && (
        <Card className="mb-8 p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <UserPlus className="size-4 text-primary" /> Invite people
          </h2>
          <p className="mt-1 text-sm text-muted">
            They&apos;ll join this workspace automatically when they sign up or sign in with this email.
          </p>
          <form onSubmit={invite} className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@company.com" className="pl-9" aria-label="Email to invite" />
            </div>
            <Select value={role} onChange={(e) => setRole(e.target.value as "member" | "admin")} className="sm:w-36" aria-label="Role">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </Select>
            <Button type="submit" loading={inviting}>
              Send invite
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-3.5">
          <h2 className="text-sm font-semibold">
            {data ? `${data.members.length} member${data.members.length === 1 ? "" : "s"}` : "Members"}
          </h2>
        </div>
        {!data ? (
          <div className="flex justify-center py-12">
            <Spinner className="size-6" />
          </div>
        ) : data.members.length === 0 ? (
          <EmptyState icon={Users} title="No members" />
        ) : (
          <ul className="divide-y divide-border">
            {data.members.map((m) => {
              const isMe = m.user_id === me?.id;
              const editable = isAdmin && !isMe && m.role !== "owner";
              return (
                <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <Avatar label={m.email} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {m.email} {isMe && <span className="font-normal text-muted">(you)</span>}
                    </p>
                    <p className="text-xs text-muted">Joined {timeAgo(m.joined_at)}</p>
                  </div>
                  {editable ? (
                    <Select
                      value={m.role}
                      className="w-32"
                      aria-label={`Role for ${m.email}`}
                      onChange={async (e) => {
                        try {
                          await api.changeRole(m.user_id, e.target.value as "admin" | "member");
                          toast.success("Role updated");
                          load();
                        } catch (err) {
                          toast.error((err as Error).message);
                        }
                      }}
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </Select>
                  ) : (
                    <span title={ROLE_HELP[m.role]}>
                      <Badge tone={m.role === "owner" ? "primary" : "neutral"} className="capitalize">
                        {m.role}
                      </Badge>
                    </span>
                  )}
                  {(editable || (isMe && m.role !== "owner")) && (
                    <Button variant="ghost" size="sm" onClick={() => setToRemove(m)} className="hover:text-danger">
                      {isMe ? "Leave" : "Remove"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {isAdmin && data && data.invites.length > 0 && (
        <Card className="mt-6 overflow-hidden">
          <div className="border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold">Pending invites</h2>
          </div>
          <ul className="divide-y divide-border">
            {data.invites.map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 px-5 py-3">
                <span className="flex size-9 items-center justify-center rounded-full border border-dashed border-border text-muted">
                  <Clock className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{inv.email}</p>
                  <p className="text-xs text-muted capitalize">
                    {inv.role} · invited {timeAgo(inv.created_at)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Revoke invite for ${inv.email}`}
                  title="Revoke invite"
                  onClick={async () => {
                    try {
                      await api.revokeInvite(inv.id);
                      toast.success("Invite revoked");
                      load();
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                >
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {Object.entries(ROLE_HELP).map(([r, text]) => (
          <div key={r} className="rounded-xl border border-border p-4">
            <p className="text-sm font-medium capitalize">{r}</p>
            <p className="mt-1 text-xs text-muted">{text}</p>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={!!toRemove}
        onClose={() => setToRemove(null)}
        title={leaving ? "Leave this workspace?" : "Remove member?"}
        description={
          leaving
            ? "You'll lose access to its shared documents and your chats here."
            : `${toRemove?.email} will lose access to this workspace.`
        }
        confirmLabel={leaving ? "Leave workspace" : "Remove"}
        onConfirm={async () => {
          if (!toRemove) return;
          try {
            await api.removeMember(toRemove.user_id);
            if (leaving) {
              await reloadMe();
              router.push("/chat");
              toast.success("You left the workspace");
            } else {
              toast.success("Member removed");
              load();
            }
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </div>
  );
}
