"use client";

import { FileText, MessageSquare, Plus, Settings, ShieldCheck, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Logo } from "@/components/ui/misc";
import { api, type Conversation } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { useWorkspace } from "@/lib/workspace";
import UserMenu from "./UserMenu";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

const NAV = [
  { href: "/documents", label: "Documents", icon: FileText },
  { href: "/members", label: "Members", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { me, conversations, reloadConversations } = useWorkspace();
  const [toDelete, setToDelete] = useState<Conversation | null>(null);

  return (
    <nav className="flex h-full flex-col" aria-label="Main">
      <div className="flex h-14 items-center px-4">
        <Link href="/chat" onClick={onNavigate}>
          <Logo />
        </Link>
      </div>

      <div className="space-y-3 px-3">
        <WorkspaceSwitcher />
        <Button
          className="w-full"
          onClick={() => {
            onNavigate?.();
            router.push("/chat");
          }}
        >
          <Plus className="size-4" /> New chat
        </Button>
      </div>

      <div className="mt-4 space-y-0.5 px-3">
        {[...NAV, ...(me?.is_platform_admin ? [{ href: "/admin", label: "Platform admin", icon: ShieldCheck }] : [])].map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                active ? "bg-primary-soft font-medium text-primary" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <item.icon className="size-4" /> {item.label}
            </Link>
          );
        })}
      </div>

      <div className="mt-6 flex min-h-0 flex-1 flex-col">
        <p className="px-6 pb-2 text-xs font-medium text-muted">Recent chats</p>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
          {conversations.length === 0 ? (
            <p className="px-3 py-2 text-xs text-muted">Your conversations will appear here.</p>
          ) : (
            conversations.map((c) => {
              const active = pathname === `/chat/${c.id}`;
              return (
                <div
                  key={c.id}
                  className={cn(
                    "group flex items-center rounded-lg transition-colors",
                    active ? "bg-surface-2" : "hover:bg-surface-2",
                  )}
                >
                  <Link
                    href={`/chat/${c.id}`}
                    onClick={onNavigate}
                    className={cn("flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 text-sm", active ? "font-medium" : "text-muted group-hover:text-fg")}
                    title={c.title}
                  >
                    <MessageSquare className="size-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{c.title}</span>
                  </Link>
                  <button
                    onClick={() => setToDelete(c)}
                    className="mr-1.5 rounded-md p-1.5 text-muted opacity-0 group-hover:opacity-100 hover:bg-danger-soft hover:text-danger focus:opacity-100 max-lg:opacity-60"
                    aria-label={`Delete chat ${c.title}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="border-t border-border p-3">
        <UserMenu />
      </div>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this chat?"
        description={<>&ldquo;{toDelete?.title}&rdquo; and its messages will be permanently deleted.</>}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await api.deleteConversation(toDelete.id);
            await reloadConversations();
            if (pathname === `/chat/${toDelete.id}`) router.push("/chat");
            toast.success("Chat deleted");
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </nav>
  );
}
