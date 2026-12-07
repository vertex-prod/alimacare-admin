"use client";

import {
  AlertTriangle,
  Coffee,
  Stethoscope,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Badge, DoctorStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { CardsSkeleton, TableSkeleton } from "@/components/ui/Loading";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatCard } from "@/components/ui/StatCard";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { doctorMatchesPurpose, sortDoctors } from "@/lib/doctor-rules";
import { cn, formatTime } from "@/lib/format";
import { VISIT_PURPOSE_LABELS } from "@/lib/labels";
import type {
  DoctorOnDuty,
  DoctorsResponse,
  VisitPurpose,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";

type Tab = "all" | VisitPurpose;

const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "All on duty" },
  { key: "consultation", label: VISIT_PURPOSE_LABELS.consultation },
  { key: "diagnostic", label: VISIT_PURPOSE_LABELS.diagnostic },
  { key: "emergency", label: VISIT_PURPOSE_LABELS.emergency },
];

function groupByDepartment(
  doctors: DoctorOnDuty[]
): Array<[string, DoctorOnDuty[]]> {
  const groups = new Map<string, DoctorOnDuty[]>();

  for (const doctor of doctors) {
    const group = groups.get(doctor.department) ?? [];
    group.push(doctor);
    groups.set(doctor.department, group);
  }

  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export function DoctorsView() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("all");
  const { data, error, loading, reload } = useApi<DoctorsResponse>(
    "/api/admin/doctors",
    { refreshMs: 10_000 }
  );

  const onDuty = useMemo(
    () => (data?.doctors ?? []).filter((doctor) => doctor.onDuty),
    [data]
  );

  const visible = useMemo(() => {
    const filtered =
      tab === "all"
        ? onDuty
        : onDuty.filter((doctor) => doctorMatchesPurpose(doctor, tab));

    return [...filtered].sort(sortDoctors);
  }, [onDuty, tab]);

  const groups = useMemo(() => groupByDepartment(visible), [visible]);
  const tabCounts = useMemo(() => {
    const counts: Record<Tab, number> = {
      all: onDuty.length,
      consultation: 0,
      diagnostic: 0,
      emergency: 0,
    };

    for (const doctor of onDuty) {
      if (doctorMatchesPurpose(doctor, "consultation")) counts.consultation += 1;
      if (doctorMatchesPurpose(doctor, "diagnostic")) counts.diagnostic += 1;
      if (doctorMatchesPurpose(doctor, "emergency")) counts.emergency += 1;
    }

    return counts;
  }, [onDuty]);

  const header = (
    <PageHeader
      eyebrow="Operations"
      title="Doctors on duty"
      description={
        data
          ? `Live roster updated ${formatTime(data.generatedAt)}. Only doctors who timed in are listed.`
          : "Live roster of doctors who have timed in."
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <LiveStatus label="Updates every 10s" />
          <Button
            size="sm"
            onClick={() => router.push("/admin/doctors/accounts")}
          >
            <UserPlus className="h-4 w-4" />
            Register doctor
          </Button>
        </div>
      }
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <CardsSkeleton count={4} />
        <div className="mt-6">
          <TableSkeleton />
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        {header}
        <EmptyState
          title="Could not load doctor availability"
          description={error ?? "Please try again."}
          action={<Button onClick={reload}>Try again</Button>}
        />
      </>
    );
  }

  const { counts } = data;

  return (
    <>
      {header}

      {error ? (
        <p className="mb-4 rounded-xl border border-orange/20 bg-orange-light/60 px-4 py-3 text-sm text-orange-dark">
          Showing the last loaded roster: {error}
        </p>
      ) : null}

      {!data.shiftTrackingAvailable ? (
        <div className="mb-4 flex gap-3 rounded-xl border border-orange/20 bg-orange-light/60 px-4 py-3 text-sm text-orange-dark">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Doctor shift tracking is not set up in this database. Run{" "}
            <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-xs">
              database/migrations/005_doctor_shifts.sql
            </code>{" "}
            in the Supabase SQL editor, then refresh this page.
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="On duty"
          value={counts.onDuty}
          icon={<Stethoscope />}
          tone="blue"
          hint={`${counts.total} active doctors on the roster`}
        />
        <StatCard
          label="Available"
          value={counts.available}
          icon={<UserCheck />}
          tone="green"
          hint="Ready for new assignments"
        />
        <StatCard
          label="Busy"
          value={counts.busy}
          icon={<Coffee />}
          tone="orange"
          hint={`${counts.onBreak} on break`}
        />
        <StatCard
          label="Off duty"
          value={counts.offDuty}
          icon={<UserX />}
          tone="gray"
          hint="Not timed in"
        />
      </div>

      <div className="my-6 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              tab === item.key
                ? "border-medical-blue bg-medical-blue text-white"
                : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
            )}
          >
            {item.label}{" "}
            <span className="ml-1 opacity-75">{tabCounts[item.key]}</span>
          </button>
        ))}
      </div>

      {tab === "diagnostic" ? (
        <p className="mb-4 rounded-xl border border-medical-blue/15 bg-medical-blue-light/50 px-4 py-3 text-sm text-medical-blue-dark">
          Diagnostic requests may be assigned to any on-duty doctor who accepts
          patients. The doctor&apos;s specialty is shown below.
        </p>
      ) : null}

      {groups.length ? (
        <div className="space-y-5">
          {groups.map(([department, doctors]) => (
            <Card key={department} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-medical-blue-light text-medical-blue-dark">
                    <Users className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-tight text-gray-900">
                      {department}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {doctors.length} doctor{doctors.length === 1 ? "" : "s"} on
                      duty
                    </p>
                  </div>
                </div>
              </div>
              <div className="divide-y divide-gray-100 md:hidden">
                {doctors.map((doctor) => (
                  <div key={doctor.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900">
                          {doctor.fullName}
                        </p>
                        <p className="mt-0.5 text-xs text-gray-500">
                          {doctor.specialty}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {doctor.emergencyAvailable ? (
                            <Badge tone="danger">Emergency ready</Badge>
                          ) : null}
                          {!doctor.acceptsPatients ? (
                            <Badge tone="muted">Not accepting</Badge>
                          ) : null}
                        </div>
                      </div>
                      <DoctorStatusBadge status={doctor.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-gray-500">
                      <span>
                        On duty since{" "}
                        {doctor.shiftStartedAt
                          ? formatTime(doctor.shiftStartedAt)
                          : "—"}
                      </span>
                      <span>
                        <span className="font-semibold text-gray-900">
                          {doctor.activeConsultations}
                        </span>{" "}
                        in consult
                        <span className="mx-1.5 text-gray-300">·</span>
                        <span className="font-semibold text-gray-900">
                          {doctor.queuedPatients}
                        </span>{" "}
                        queued
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Doctor</TableHead>
                      <TableHead>Specialty</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>On duty since</TableHead>
                      <TableHead>Workload</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {doctors.map((doctor) => (
                      <TableRow key={doctor.id}>
                        <TableCell>
                          <p className="font-medium text-gray-900">
                            {doctor.fullName}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {doctor.emergencyAvailable ? (
                              <Badge tone="danger">Emergency ready</Badge>
                            ) : null}
                            {!doctor.acceptsPatients ? (
                              <Badge tone="muted">Not accepting</Badge>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>{doctor.specialty}</TableCell>
                        <TableCell>
                          <DoctorStatusBadge status={doctor.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-gray-500">
                          {doctor.shiftStartedAt
                            ? formatTime(doctor.shiftStartedAt)
                            : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className="font-semibold text-gray-900">
                            {doctor.activeConsultations}
                          </span>{" "}
                          in consult
                          <span className="mx-1.5 text-gray-300">·</span>
                          <span className="font-semibold text-gray-900">
                            {doctor.queuedPatients}
                          </span>{" "}
                          queued
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title={
            tab === "all"
              ? "No doctors on duty"
              : `No on-duty doctor for ${VISIT_PURPOSE_LABELS[tab]}`
          }
          description={
            tab === "all"
              ? "Doctors must time in from the doctor portal before they appear here."
              : "No timed-in doctor currently matches this visit category. Try another category or ask a doctor to time in."
          }
        />
      )}
    </>
  );
}
