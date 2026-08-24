"use client";

// PPE Shield — useAuth Hook
// Provides current Firebase user + role via React context, with Demo Mode fallback.

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  type User,
} from "firebase/auth";
import { ref, set, get } from "firebase/database";
import { auth, db, isFirebaseConfigured } from "./firebase";
import type { AppUser, UserRole } from "./types";

const DEMO_STORAGE_KEY = "ppe_shield_demo_user";

// ─── Context ──────────────────────────────────────────────────────────────────

interface AuthContextValue {
  user:         AppUser | null;
  loading:      boolean;
  signIn:       (email: string, password: string) => Promise<void>;
  signUp:       (email: string, password: string, role: UserRole) => Promise<void>;
  signInAsDemo: (role?: UserRole, email?: string) => void;
  signOut:      () => Promise<void>;
  isDemoMode:   boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]             = useState<AppUser | null>(null);
  const [loading, setLoading]       = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(!isFirebaseConfigured);

  useEffect(() => {
    // 1. If Firebase is initialized, listen for Firebase Auth state
    if (auth && db && isFirebaseConfigured) {
      const unsub = onAuthStateChanged(auth, async (fbUser: User | null) => {
        if (!fbUser) {
          // Check for stored demo user if signed out of Firebase
          const storedDemo = loadStoredDemoUser();
          setUser(storedDemo);
          setLoading(false);
          return;
        }

        try {
          const roleRef  = ref(db!, `users/${fbUser.uid}/role`);
          const roleSnap = await get(roleRef);
          const role: UserRole = (roleSnap.val() as UserRole) ?? "supervisor";

          setUser({
            uid:         fbUser.uid,
            email:       fbUser.email,
            displayName: fbUser.displayName,
            role,
          });
          setIsDemoMode(false);
        } catch {
          setUser({
            uid:         fbUser.uid,
            email:       fbUser.email,
            displayName: fbUser.displayName,
            role:        "supervisor",
          });
        } finally {
          setLoading(false);
        }
      });
      return unsub;
    }

    // 2. Otherwise load demo user from localStorage
    const storedDemo = loadStoredDemoUser();
    setUser(storedDemo);
    setLoading(false);
  }, []);

  const loadStoredDemoUser = (): AppUser | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AppUser) : null;
    } catch {
      return null;
    }
  };

  const signInAsDemo = (role: UserRole = "supervisor", email = "demo@ppeshield.com") => {
    const demoUser: AppUser = {
      uid:         `demo-${Date.now()}`,
      email,
      displayName: role === "supervisor" ? "Safety Supervisor (Demo)" : "Safety Viewer (Demo)",
      role,
    };
    if (typeof window !== "undefined") {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
    }
    setUser(demoUser);
    setIsDemoMode(true);
  };

  const signIn = async (email: string, password: string) => {
    if (auth && isFirebaseConfigured) {
      try {
        await signInWithEmailAndPassword(auth, email, password);
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("api-key") || msg.includes("invalid-api-key")) {
          signInAsDemo("supervisor", email);
          return;
        }
        throw err;
      }
    }
    signInAsDemo("supervisor", email);
  };

  const signUp = async (email: string, password: string, role: UserRole) => {
    if (auth && db && isFirebaseConfigured) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await set(ref(db!, `users/${cred.user.uid}`), {
          email,
          role,
          createdAt: new Date().toISOString(),
        });
        return;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("api-key") || msg.includes("invalid-api-key")) {
          signInAsDemo(role, email);
          return;
        }
        throw err;
      }
    }
    signInAsDemo(role, email);
  };

  const signOut = async () => {
    if (auth) {
      try {
        await fbSignOut(auth);
      } catch {}
    }
    if (typeof window !== "undefined") {
      localStorage.removeItem(DEMO_STORAGE_KEY);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signUp, signInAsDemo, signOut, isDemoMode }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>.");
  return ctx;
}

