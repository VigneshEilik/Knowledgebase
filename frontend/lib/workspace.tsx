"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setActiveWorkspaceId, type Conversation, type Me, type Workspace } from "./api";
import { safeStorage } from "./utils";

interface WorkspaceState {
  me: Me | null;
  workspace: Workspace | null;
  loading: boolean;
  error: string | null;
  switchWorkspace: (id: string) => void;
  reloadMe: (preferId?: string) => Promise<void>;
  conversations: Conversation[];
  reloadConversations: () => Promise<void>;
}

const Ctx = createContext<WorkspaceState | null>(null);
const STORAGE_KEY = "activeWorkspace";

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const select = useCallback((ws: Workspace) => {
    setActiveWorkspaceId(ws.id);
    safeStorage().set(STORAGE_KEY, ws.id);
    setWorkspace(ws);
  }, []);

  const reloadMe = useCallback(
    async (preferId?: string) => {
      try {
        const data = await api.me();
        setMe(data);
        const wanted = preferId ?? safeStorage().get(STORAGE_KEY);
        const ws = data.workspaces.find((w) => w.id === wanted) ?? data.workspaces[0];
        if (ws) select(ws);
        setError(null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [select],
  );

  const reloadConversations = useCallback(async () => {
    try {
      setConversations(await api.conversations());
    } catch {
      /* sidebar is non-critical */
    }
  }, []);

  useEffect(() => {
    reloadMe();
  }, [reloadMe]);

  useEffect(() => {
    if (workspace) reloadConversations();
    else setConversations([]);
  }, [workspace, reloadConversations]);

  const switchWorkspace = useCallback(
    (id: string) => {
      const ws = me?.workspaces.find((w) => w.id === id);
      if (ws) select(ws);
    },
    [me, select],
  );

  return (
    <Ctx.Provider
      value={{ me, workspace, loading, error, switchWorkspace, reloadMe, conversations, reloadConversations }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}

export const isAdminRole = (role?: string) => role === "owner" || role === "admin";
