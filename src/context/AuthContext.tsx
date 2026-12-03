import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { Session, User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (input: { email: string; password: string; fullName: string; phone?: string; inviteCode: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const next = await api.get<Session>("/api/auth/me");
      setSession(next);
    } catch {
      setSession({ user: null, staging: true });
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const next = await api.post<Session>("/api/auth/login", { email, password });
    setSession(next);
  }, []);

  const register = useCallback(async (input: { email: string; password: string; fullName: string; phone?: string; inviteCode: string }) => {
    const next = await api.post<Session>("/api/auth/register", input);
    setSession(next);
  }, []);

  const logout = useCallback(async () => {
    await api.post("/api/auth/logout", {});
    setSession({ user: null, staging: true });
  }, []);

  const value = useMemo(
    () => ({ user: session?.user ?? null, session, loading, refresh, login, register, logout }),
    [session, loading, refresh, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
