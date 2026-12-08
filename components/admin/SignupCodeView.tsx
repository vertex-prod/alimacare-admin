"use client";

import { AlertCircle, KeyRound, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiSend } from "@/lib/client-api";

interface CodeResponse {
  code: string;
  ttlSeconds: number;
}

interface ActiveCode {
  code: string;
  ttlSeconds: number;
  // Local deadline (performance.now clock) so server/client clock skew is irrelevant.
  deadline: number;
}

export function SignupCodeView() {
  const [active, setActive] = useState<ActiveCode | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!active) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((active.deadline - performance.now()) / 1000));
      setRemaining(left);
      if (left === 0) window.clearInterval(timer);
    };
    const timer = window.setInterval(tick, 250);
    tick();

    return () => window.clearInterval(timer);
  }, [active]);

  const generate = async () => {
    setBusy(true);
    setError(null);

    try {
      const result = await apiSend<CodeResponse>("/api/admin/signup-codes", "POST");
      setActive({
        code: result.code,
        ttlSeconds: result.ttlSeconds,
        deadline: performance.now() + result.ttlSeconds * 1000,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a code.");
    } finally {
      setBusy(false);
    }
  };

  const expired = active !== null && remaining === 0;
  const progress = active ? (remaining / active.ttlSeconds) * 100 : 0;

  return (
    <div>
      <PageHeader
        eyebrow="People"
        title="Receptionist sign-up"
        description="Generate a one-time code and give it to the receptionist. Each code works once and expires after 30 seconds."
      />

      <Card className="max-w-lg p-6">
        <CardHeader
          title="Sign-up code"
          description="Share it at /admin/signup before the timer runs out."
        />

        <div className="mt-6 flex flex-col items-center gap-4 text-center">
          {active ? (
            <>
              <p
                className={`font-mono text-4xl font-bold tracking-[0.3em] ${
                  expired ? "text-gray-300 line-through" : "text-gray-900"
                }`}
                aria-live="polite"
              >
                {active.code.slice(0, 4)} {active.code.slice(4)}
              </p>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                <div
                  className="h-full rounded-full bg-medical-blue transition-[width] duration-300 ease-linear"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-sm text-gray-500">
                {expired ? "This code has expired." : `Expires in ${remaining}s`}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">No active code yet.</p>
          )}

          {error ? (
            <p className="flex items-start gap-2 rounded-lg bg-red-light px-3 py-2 text-sm text-red-dark">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          ) : null}

          <Button onClick={generate} disabled={busy} size="lg">
            {active ? <RefreshCw className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {busy ? "Generating…" : active ? "Generate new code" : "Generate code"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
