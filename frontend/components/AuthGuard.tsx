"use client";

// PPE Shield — AuthGuard Component
// Wraps pages that require authentication. Redirects to /login if not signed in.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/useAuth";
import type { UserRole } from "@/lib/types";

interface AuthGuardProps {
  children: React.ReactNode;
  /** If provided, user must also have this role. Redirects to /monitor otherwise. */
  requiredRole?: UserRole;
}

export default function AuthGuard({ children, requiredRole }: AuthGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (requiredRole && user.role !== requiredRole) {
      // Viewer trying to access supervisor-only route
      router.replace("/monitor");
    }
  }, [user, loading, requiredRole, router]);

  // Full-screen spinner while checking auth state
  if (loading) {
    return (
      <div className="auth-loading">
        <div className="spinner" />
        <p>Verifying credentials…</p>
      </div>
    );
  }

  if (!user) return null;
  if (requiredRole && user.role !== requiredRole) return null;

  return <>{children}</>;
}
