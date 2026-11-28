"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput } from "@/components/ui/input";
import { getSupabase } from "@/lib/supabase";
import { Alert } from "@/components/ui/alert";

export default function SignupPage() {
  const { session, configError } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (session) router.replace("/chat");
  }, [session, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters for your password.");
    setBusy(true);
    setError(null);
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/chat`,
        data: { full_name: fullName.trim(), company: company.trim() },
      },
    });
    setBusy(false);
    if (error) return setError(error.message);
    if (!data.session) setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <MailCheck className="size-6" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-sm text-muted">
          We sent a confirmation link to <span className="font-medium text-fg">{sentTo}</span>. Click it to activate your
          account.
        </p>
        <Link href="/login" className="mt-8 inline-block text-sm font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1.5 text-sm text-muted">Get a private workspace for your team&apos;s documents</p>

      {configError && <Alert>{configError}</Alert>}

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name">
            {(id) => (
              <Input id={id} required autoComplete="name" maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" />
            )}
          </Field>
          <Field label="Company">
            {(id) => (
              <Input id={id} required autoComplete="organization" maxLength={100} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Inc." />
            )}
          </Field>
        </div>
        <Field label="Work email">
          {(id) => (
            <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          )}
        </Field>
        <Field label="Password" hint="At least 8 characters">
          {(id) => (
            <PasswordInput id={id} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>

        {error && <Alert>{error}</Alert>}

        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!!configError}>
          Create account
        </Button>
        <p className="text-center text-xs text-muted">
          If a teammate invited you, sign up with the invited email to join their workspace automatically.
        </p>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
