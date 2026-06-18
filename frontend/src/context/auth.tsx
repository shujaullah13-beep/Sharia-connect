import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { api, getToken, setToken } from "../api/client";

export type UserRole = "entrepreneur" | "investor";

export interface User {
  user_id: string;
  email: string;
  full_name: string;
  role: UserRole | null;
  bio?: string;
  avatar_url?: string | null;
  location?: string;
}

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, full_name: string, role: UserRole) => Promise<void>;
  loginWithGoogle: (role?: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (patch: Partial<User>) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api<User>("/auth/me");
      setUser(me);
    } catch {
      setUser(null);
      await setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      if (t) await refresh();
      else setLoading(false);
    })();
  }, [refresh]);

  const login = async (email: string, password: string) => {
    const res = await api<{ access_token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await setToken(res.access_token);
    setUser(res.user);
  };

  const register = async (email: string, password: string, full_name: string, role: UserRole) => {
    const res = await api<{ access_token: string; user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name, role }),
    });
    await setToken(res.access_token);
    setUser(res.user);
  };

  const loginWithGoogle = async (role?: UserRole) => {
    const redirectUrl =
      Platform.OS === "web"
        ? window.location.origin + "/"
        : Linking.createURL("auth");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    let sessionId: string | null = null;
    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    } else {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      if (result.type !== "success" || !result.url) {
        throw new Error("Google sign-in cancelled");
      }
      const parsed = Linking.parse(result.url);
      // Emergent uses hash fragment
      const url = new URL(result.url.replace("#", "?"));
      sessionId = url.searchParams.get("session_id") || (parsed.queryParams?.session_id as string) || null;
    }
    if (!sessionId) throw new Error("Missing session_id from Google");
    const res = await api<{ access_token: string; user: User }>("/auth/google/session", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, role }),
    });
    await setToken(res.access_token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {}
    await setToken(null);
    setUser(null);
  };

  const updateProfile = async (patch: Partial<User>) => {
    const updated = await api<User>("/profile", {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    setUser(updated);
  };

  return (
    <Ctx.Provider value={{ user, loading, login, register, loginWithGoogle, logout, refresh, updateProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
