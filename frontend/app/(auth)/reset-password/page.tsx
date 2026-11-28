"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button } from "@/components/ui/button";
import { Field, PasswordInput } from "@/components/ui/input";
import { Spinner } from "@/components/ui/misc";
import { getSupabase } from "@/lib/supabase";
import { useToast } from "@/lib/toast";
import { Alert } from "@/components/ui/alert";

export default function ResetPasswordPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    setBusy(true);
    const { error } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(error.message);
    toast.success("Password updated");
    router.replace("/chat");
  }

  if (loading) return <Spinner className="mx-auto size-6" />;
  if (!session) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Link expired</h1>
        <p className="mt-2 text-sm text-muted">This reset link is invalid or has expired. Request a new one.</p>
        <Button className="mt-6 w-full" size="lg" onClick={() => router.push("/forgot-password")}>
          Request new link
        </Button>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1.5 text-sm text-muted">For {session.user.email}</p>
      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field label="New password" hint="At least 8 characters">
          {(id) => <PasswordInput id={id} autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        {error && <Alert>{error}</Alert>}
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          Update password
        </Button>
      </form>
    </>
  );
}
