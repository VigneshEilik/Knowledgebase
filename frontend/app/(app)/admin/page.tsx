"use client";

import { Building2, CircleCheck, Clock, Download, Search, ShieldAlert, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import UsageChart from "@/components/usage/UsageChart";
import { RangePicker, StatTile } from "@/components/usage/StatTile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, Badge, Card, EmptyState, PageHeader, Spinner } from "@/components/ui/misc";
import { api, type AdminOverview } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { cn, compact, fullNumber, timeAgo } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";

type Tab = "workspaces" | "users";

function TokenCell({ input, output }: { input: number; output: number }) {
  return (
    <span className="tabular-nums" title={`${fullNumber(input)} input · ${fullNumber(output)} output`}>
      {compact(input)} <span className="text-muted">/</span> {compact(output)}
    </span>
  );
}

function toCsv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminPage() {
  const { me } = useWorkspace();
  const toast = useToast();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<Tab>("workspaces");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!me?.is_platform_admin) return;
    setData(null);
    api
      .adminOverview(days)
      .then(setData)
      .catch((e) => toast.error((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, me?.is_platform_admin]);

  const q = query.trim().toLowerCase();
  const workspaces = useMemo(
    () => (data?.workspaces ?? []).filter((w) => !q || w.name.toLowerCase().includes(q) || (w.owner_email ?? "").includes(q)),
    [data, q],
  );
  const users = useMemo(
    () =>
      (data?.users ?? []).filter(
        (u) =>
          !q ||
          u.email.toLowerCase().includes(q) ||
          (u.full_name ?? "").toLowerCase().includes(q) ||
          (u.company ?? "").toLowerCase().includes(q),
      ),
    [data, q],
  );

  if (me && !me.is_platform_admin) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Admins only"
        description="This page is only available to platform administrators."
      />
    );
  }

  function exportCsv() {
    if (!data) return;
    if (tab === "users") {
      download(
        `users-${days}d.csv`,
        toCsv([
          ["Email", "Full name", "Company", "Signed up", "Last sign-in", "Email confirmed", "Workspaces", `Input tokens (${days}d)`, `Output tokens (${days}d)`, "Requests"],
          ...users.map((u) => [
            u.email, u.full_name ?? "", u.company ?? "", u.created_at, u.last_sign_in_at ?? "", u.email_confirmed ? "yes" : "no",
            u.workspaces.map((w) => `${w.name} (${w.role})`).join("; "), u.input_tokens, u.output_tokens, u.requests,
          ]),
        ]),
      );
    } else {
      download(
        `workspaces-${days}d.csv`,
        toCsv([
          ["Workspace", "Owner", "Members", "Documents", "Chats", `Input tokens (${days}d)`, `Output tokens (${days}d)`, "Requests", "All-time input", "All-time output", "Created", "Last active"],
          ...workspaces.map((w) => [
            w.name, w.owner_email ?? "", w.members, w.documents, w.conversations, w.input_tokens, w.output_tokens, w.requests,
            w.all_time_input_tokens, w.all_time_output_tokens, w.created_at, w.last_used ?? "",
          ]),
        ]),
      );
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
      <PageHeader
        title="Platform admin"
        description="Everyone registered on the platform, their workspaces and AI token usage."
        actions={<RangePicker value={days} onChange={setDays} />}
      />

      {!data ? (
        <div className="flex justify-center py-24">
          <Spinner className="size-6" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <StatTile label="Users" value={data.totals.users} sub={`+${data.totals.new_users} in ${days}d`} raw />
            <StatTile label="Workspaces" value={data.totals.workspaces} raw />
            <StatTile label="Documents" value={data.totals.documents} raw />
            <StatTile label="Questions asked" value={data.totals.questions} raw />
            <StatTile label={`Input tokens · ${days}d`} value={data.totals.input_tokens} />
            <StatTile label={`Output tokens · ${days}d`} value={data.totals.output_tokens} sub={`${fullNumber(data.totals.requests)} LLM calls`} />
          </div>

          <Card className="mt-6 p-5">
            <h2 className="mb-4 font-semibold">Token usage per day</h2>
            <UsageChart data={data.daily} />
          </Card>

          <Card className="mt-6 overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
              <div className="inline-flex rounded-lg border border-border bg-surface-2/50 p-0.5 text-sm font-medium">
                {(
                  [
                    { v: "workspaces", label: `Workspaces (${data.workspaces.length})`, icon: Building2 },
                    { v: "users", label: `Users (${data.users.length})`, icon: Users },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.v}
                    onClick={() => setTab(t.v)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors",
                      tab === t.v ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg",
                    )}
                  >
                    <t.icon className="size-4" /> {t.label}
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tab === "users" ? "Search name, email or company…" : "Search workspace or owner…"}
                  className="pl-9"
                  aria-label="Search"
                />
              </div>
              <Button variant="outline" size="md" onClick={exportCsv}>
                <Download className="size-4" /> Export CSV
              </Button>
            </div>

            <div className="overflow-x-auto">
              {tab === "workspaces" ? (
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-surface-2/50 text-left text-xs text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Workspace</th>
                      <th className="px-4 py-2.5 font-medium">Owner</th>
                      <th className="px-4 py-2.5 text-right font-medium">Members</th>
                      <th className="px-4 py-2.5 text-right font-medium">Docs</th>
                      <th className="px-4 py-2.5 text-right font-medium">Chats</th>
                      <th className="px-4 py-2.5 text-right font-medium">Tokens in / out · {days}d</th>
                      <th className="px-4 py-2.5 text-right font-medium">All-time in / out</th>
                      <th className="px-4 py-2.5 font-medium">Last active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {workspaces.map((w) => (
                      <tr key={w.id} className="hover:bg-surface-2/40">
                        <td className="px-4 py-3">
                          <p className="font-medium">{w.name}</p>
                          <p className="text-xs text-muted">Created {timeAgo(w.created_at)}</p>
                        </td>
                        <td className="px-4 py-3 text-muted">{w.owner_email ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{w.members}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{w.documents}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{w.conversations}</td>
                        <td className="px-4 py-3 text-right font-medium">
                          <TokenCell input={w.input_tokens} output={w.output_tokens} />
                        </td>
                        <td className="px-4 py-3 text-right text-muted">
                          <TokenCell input={w.all_time_input_tokens} output={w.all_time_output_tokens} />
                        </td>
                        <td className="px-4 py-3 text-muted">{w.last_used ? timeAgo(w.last_used) : "Never"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full min-w-[920px] text-sm">
                  <thead className="bg-surface-2/50 text-left text-xs text-muted">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">User</th>
                      <th className="px-4 py-2.5 font-medium">Company</th>
                      <th className="px-4 py-2.5 font-medium">Workspaces</th>
                      <th className="px-4 py-2.5 font-medium">Account</th>
                      <th className="px-4 py-2.5 font-medium">Signed up</th>
                      <th className="px-4 py-2.5 font-medium">Last sign-in</th>
                      <th className="px-4 py-2.5 text-right font-medium">Tokens in / out · {days}d</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-surface-2/40">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Avatar label={u.full_name || u.email} />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{u.full_name || "—"}</p>
                              <p className="truncate text-xs text-muted">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">{u.company || <span className="text-muted">—</span>}</td>
                        <td className="px-4 py-3">
                          <div className="flex max-w-56 flex-wrap gap-1">
                            {u.workspaces.length === 0 && <span className="text-muted">—</span>}
                            {u.workspaces.map((w) => (
                              <Badge key={w.id} tone={w.role === "owner" ? "primary" : "neutral"} className="max-w-full">
                                <span className="truncate">{w.name}</span>
                                <span className="opacity-70">· {w.role}</span>
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {u.email_confirmed ? (
                            <Badge tone="success">
                              <CircleCheck className="size-3" /> Confirmed
                            </Badge>
                          ) : (
                            <Badge tone="warning">
                              <Clock className="size-3" /> Unconfirmed
                            </Badge>
                          )}
                          <p className="mt-1 text-xs text-muted capitalize">via {u.provider}</p>
                        </td>
                        <td className="px-4 py-3 text-muted" title={new Date(u.created_at).toLocaleString()}>
                          {timeAgo(u.created_at)}
                        </td>
                        <td className="px-4 py-3 text-muted">{u.last_sign_in_at ? timeAgo(u.last_sign_in_at) : "Never"}</td>
                        <td className="px-4 py-3 text-right font-medium">
                          <TokenCell input={u.input_tokens} output={u.output_tokens} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {(tab === "workspaces" ? workspaces : users).length === 0 && (
                <p className="py-10 text-center text-sm text-muted">No matches.</p>
              )}
            </div>
          </Card>

          <p className="mt-4 text-xs text-muted">
            Passwords are never visible: they are stored as one-way hashes by the authentication provider. Token counts
            come from Groq&apos;s usage reports (input = prompt incl. retrieved passages; output includes the model&apos;s
            reasoning tokens).
          </p>
        </>
      )}
    </div>
  );
}
