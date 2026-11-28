"use client";

import { Alert } from "@/components/ui/alert";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput } from "@/components/ui/input";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const { session, configError } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (session) router.replace("/chat");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError(
        error.message === "Email not confirmed"
          ? "Please confirm your email first — check your inbox for the link."
          : error.message === "Invalid login credentials"
            ? "Incorrect email or password."
            : error.message,
      );
    }
  }

  async function resendConfirmation() {
    if (!email) return setError("Enter your email above first.");
    const { error } = await getSupabase().auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/chat` },
    });
    if (error) setError(error.message);
    else setNotice("Confirmation email sent. Check your inbox.");
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mt-1.5 text-sm text-muted">Sign in to your workspace</p>

      {configError && <Alert>{configError}</Alert>}

      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field label="Email">
          {(id) => (
            <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          )}
        </Field>
        <Field
          label="Password"
          action={
            <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
              Forgot password?
            </Link>
          }
        >
          {(id) => (
            <PasswordInput id={id} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>

        {error && (
          <Alert>
            {error}
            {error.startsWith("Please confirm") && (
              <button type="button" onClick={resendConfirmation} className="mt-1 block font-medium underline">
                Resend confirmation email
              </button>
            )}
          </Alert>
        )}
        {notice && <p className="rounded-lg bg-success-soft px-3 py-2.5 text-sm text-success">{notice}</p>}

        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!!configError}>
          Sign in
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="font-medium text-primary hover:underline">
          Create one
        </Link>
      </p>
    </>
  );
}
