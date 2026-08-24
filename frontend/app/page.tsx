"use client";

// Root page: redirect to /monitor if logged in, else /login
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/useAuth";

export default function RootPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/monitor" : "/login");
  }, [user, loading, router]);

  return (
    <div className="auth-loading">
      <div className="spinner" />
      <p>Loading PPE Shield…</p>
    </div>
  );
}
