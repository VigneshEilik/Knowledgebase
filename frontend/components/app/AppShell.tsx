"use client";

import { CircleAlert, Menu } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Logo, Spinner } from "@/components/ui/misc";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import Sidebar from "./Sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { session, loading, configError } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session && !configError) router.replace("/login");
  }, [loading, session, configError, router]);

  if (configError) return <FullScreenMessage title="Configuration error" text={configError} />;
  if (loading || !session) return <FullScreenLoader />;

  return (
    <WorkspaceProvider>
      <Shell>{children}</Shell>
    </WorkspaceProvider>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { workspace, loading, error, reloadMe } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setMobileOpen(false), [pathname]);

  if (loading) return <FullScreenLoader />;
  if (error || !workspace) {
    return (
      <FullScreenMessage
        title="Couldn't load your workspace"
        text={error ?? "No workspace found."}
        action={<Button onClick={() => reloadMe()}>Try again</Button>}
      />
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden w-72 shrink-0 border-r border-border bg-surface lg:block">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      <div className={cn("fixed inset-0 z-40 lg:hidden", mobileOpen ? "" : "pointer-events-none")}>
        <div
          className={cn("absolute inset-0 bg-black/40 transition-opacity", mobileOpen ? "opacity-100" : "opacity-0")}
          onClick={() => setMobileOpen(false)}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-[85%] max-w-xs border-r border-border bg-surface shadow-2xl transition-transform",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-4 lg:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu className="size-5" />
          </Button>
          <Logo />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="flex h-dvh items-center justify-center">
      <Spinner className="size-6" />
    </div>
  );
}

function FullScreenMessage({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <CircleAlert className="size-8 text-danger" />
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
