"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

interface AuthState {
  session: Session | null;
  loading: boolean;
  configError: string | null;
}

const AuthContext = createContext<AuthState>({ session: null, loading: true, configError: null });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, configError: null });

  useEffect(() => {
    let supabase;
    try {
      supabase = getSupabase();
    } catch (e) {
      setState({ session: null, loading: false, configError: (e as Error).message });
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false, configError: null });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false, configError: null });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
