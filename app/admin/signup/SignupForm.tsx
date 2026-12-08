"use client";

import { AlertCircle, CheckCircle2, HeartPulse, Mail, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, Input } from "@/components/ui/form";
import { apiSend } from "@/lib/client-api";

export function SignupForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [signupCode, setSignupCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);

  const requestCode = async () => {
    setError(null);
    setRequested(false);
    setRequesting(true);

    try {
      await apiSend("/api/auth/signup-code-request", "POST", { email });
      setRequested(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not request a code.");
    } finally {
      setRequesting(false);
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      await apiSend("/api/auth/signup", "POST", {
        username,
        password,
        signupCode,
      });
      router.replace("/admin");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign up.");
      setBusy(false);
    }
  };

  return (
    <Card className="w-full max-w-sm p-6 sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-medical-blue text-white shadow-sm">
          <HeartPulse className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-gray-900">Create admin account</h1>
        <p className="mt-1 text-sm text-gray-500">
          Request a sign-up code from the supervisor. It expires after 30 seconds.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <FormField label="Username" hint="3–40 letters, numbers, . - _">
          <Input
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
            autoFocus
          />
        </FormField>
        <FormField label="Password" hint="At least 8 characters">
          <Input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </FormField>
        <FormField label="Confirm password">
          <Input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
        </FormField>
        <FormField
          label="Hospital Gmail"
          hint="The supervisor's address. The code is sent there, not to you."
        >
          <div className="flex gap-2">
            <Input
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="hospital@gmail.com"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={requestCode}
              disabled={requesting || !email.trim()}
            >
              <Mail className="h-4 w-4" />
              {requesting ? "Sending…" : "Request code"}
            </Button>
          </div>
        </FormField>
        {requested ? (
          <p className="flex items-start gap-2 rounded-lg bg-soft-green-light px-3 py-2 text-sm text-soft-green-dark">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            Request sent. Ask the supervisor for the code. It expires in 30 seconds.
          </p>
        ) : null}
        <FormField label="Sign-up code" hint="8 digits, one-time use">
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={signupCode}
            onChange={(event) => setSignupCode(event.target.value)}
            required
          />
        </FormField>

        {error ? (
          <p className="flex items-start gap-2 rounded-lg bg-red-light px-3 py-2 text-sm text-red-dark">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <Button type="submit" fullWidth size="lg" disabled={busy}>
          <UserPlus className="h-4 w-4" />
          {busy ? "Creating account…" : "Sign up"}
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-gray-500">
        Already have an account?{" "}
        <Link href="/admin/login" className="font-semibold text-medical-blue hover:underline">
          Sign in
        </Link>
      </p>
    </Card>
  );
}
