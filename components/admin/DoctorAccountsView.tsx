"use client";

import { AlertCircle, UserPlus, UserX } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, Input } from "@/components/ui/form";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { TableSkeleton } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { apiSend } from "@/lib/client-api";
import { formatDate } from "@/lib/format";
import type { DoctorAccount } from "@/lib/types";
import { useApi } from "@/lib/use-api";

interface AccountsResponse {
  accounts: DoctorAccount[];
}

const EMPTY_FORM = {
  fullName: "",
  specialty: "",
  department: "",
  email: "",
  password: "",
  confirm: "",
};

export function DoctorAccountsView() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi<AccountsResponse>(
    "/api/admin/doctors/accounts"
  );

  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const set =
    (key: keyof typeof form) =>
    (event: { target: { value: string } }) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));

  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (form.password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }

    if (form.password !== form.confirm) {
      setFormError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      await apiSend("/api/admin/doctors/accounts", "POST", {
        fullName: form.fullName,
        specialty: form.specialty,
        department: form.department,
        email: form.email,
        password: form.password,
      });

      toast.success(`${form.fullName.trim() || "Doctor"} can now sign in.`);
      setForm(EMPTY_FORM);
      reload();
    } catch (caught) {
      setFormError(
        caught instanceof Error ? caught.message : "Could not create the account."
      );
    } finally {
      setBusy(false);
    }
  };

  const deactivate = async (account: DoctorAccount) => {
    if (
      !window.confirm(
        `Deactivate ${account.fullName}? They will no longer be able to sign in.`
      )
    ) {
      return;
    }

    setBusyId(account.userId);

    try {
      await apiSend(
        `/api/admin/doctors/accounts/${account.userId}`,
        "PATCH"
      );
      toast.success(`${account.fullName} has been deactivated.`);
      reload();
    } catch (caught) {
      toast.error(
        caught instanceof Error
          ? caught.message
          : "Could not deactivate the account."
      );
    } finally {
      setBusyId(null);
    }
  };

  const accounts = data?.accounts ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Operations"
        title="Doctor accounts"
        description="Create login credentials for doctors. Accounts are active immediately."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <Card className="h-fit p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-medical-blue-light text-medical-blue-dark">
              <UserPlus className="h-4 w-4" />
            </span>
            <CardHeader
              title="Register a doctor"
              description="The doctor signs in with this email and password."
            />
          </div>

          <form onSubmit={onCreate} className="mt-4 space-y-4">
            <FormField label="Full name">
              <Input
                value={form.fullName}
                onChange={set("fullName")}
                maxLength={120}
                required
                autoFocus
                placeholder="Dr. Juan Dela Cruz"
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Specialty">
                <Input
                  value={form.specialty}
                  onChange={set("specialty")}
                  maxLength={120}
                  required
                  placeholder="Cardiology"
                />
              </FormField>
              <FormField label="Department">
                <Input
                  value={form.department}
                  onChange={set("department")}
                  maxLength={120}
                  required
                  placeholder="Internal Medicine"
                />
              </FormField>
            </div>

            <FormField label="Email" hint="Used as the login username">
              <Input
                type="email"
                value={form.email}
                onChange={set("email")}
                maxLength={254}
                required
                autoComplete="off"
                placeholder="doctor@hospital.com"
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Password" hint="8+ characters">
                <PasswordInput
                  value={form.password}
                  onChange={set("password")}
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                />
              </FormField>
              <FormField label="Confirm password">
                <PasswordInput
                  value={form.confirm}
                  onChange={set("confirm")}
                  minLength={8}
                  maxLength={72}
                  required
                  autoComplete="new-password"
                />
              </FormField>
            </div>

            {formError ? (
              <p className="flex items-start gap-2 rounded-xl border border-red/20 bg-red-light/70 px-3 py-2.5 text-sm text-red-dark">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {formError}
              </p>
            ) : null}

            <Button type="submit" fullWidth disabled={busy}>
              <UserPlus className="h-4 w-4" />
              {busy ? "Creating account…" : "Create account"}
            </Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-gray-900">
                Registered doctors
              </h2>
              <p className="text-sm text-gray-500">
                {accounts.length} account{accounts.length === 1 ? "" : "s"}
              </p>
            </div>
            <Badge tone="neutral">{accounts.length}</Badge>
          </div>

          {loading && !data ? (
            <div className="p-5">
              <TableSkeleton />
            </div>
          ) : error && !data ? (
            <div className="p-5">
              <EmptyState
                title="Could not load doctor accounts"
                description={error}
                action={<Button onClick={reload}>Try again</Button>}
              />
            </div>
          ) : accounts.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No doctor accounts yet"
                description="Register a doctor to create their login credentials."
              />
            </div>
          ) : (
            <>
              <div className="divide-y divide-gray-100 md:hidden">
                {accounts.map((account) => (
                  <div key={account.userId} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900">
                          {account.fullName}
                        </p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {[account.specialty, account.department]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <Badge tone={account.active ? "success" : "muted"} dot>
                        {account.active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-2 break-all text-xs text-gray-500">
                      {account.email ?? "—"}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-3">
                      <p className="text-xs text-gray-400">
                        Created {formatDate(account.createdAt)}
                      </p>
                      {account.active ? (
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busyId === account.userId}
                          onClick={() => void deactivate(account)}
                        >
                          <UserX className="h-3.5 w-3.5" />
                          Deactivate
                        </Button>
                      ) : (
                        <span className="text-xs text-gray-400">No access</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Doctor</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accounts.map((account) => (
                      <TableRow key={account.userId}>
                        <TableCell>
                          <p className="font-medium text-gray-900">
                            {account.fullName}
                          </p>
                          <p className="text-xs text-gray-500">
                            {[account.specialty, account.department]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <p className="mt-0.5 break-all text-xs text-gray-500">
                            {account.email ?? "—"}
                          </p>
                          <p className="mt-0.5 text-xs text-gray-400">
                            Created {formatDate(account.createdAt)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <Badge
                            tone={account.active ? "success" : "muted"}
                            dot
                          >
                            {account.active ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {account.active ? (
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busyId === account.userId}
                              onClick={() => void deactivate(account)}
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Deactivate
                            </Button>
                          ) : (
                            <span className="text-xs text-gray-400">
                              No access
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
