"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Stethoscope,
  Users,
} from "lucide-react";
import Link from "next/link";

import { DepartmentBadge, PurposeBadge, StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { CardsSkeleton, TableSkeleton } from "@/components/ui/Loading";
import { LiveStatus } from "@/components/ui/LiveStatus";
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
import { displayPatientName, formatDate, formatTime } from "@/lib/format";
import { departmentLabel } from "@/lib/labels";
import type { DashboardData } from "@/lib/types";
import { useApi } from "@/lib/use-api";

export function DashboardView() {
  const { data, error, loading, reload } = useApi<DashboardData>(
    "/api/admin/dashboard",
    { refreshMs: 10_000 }
  );

  const header = (
    <PageHeader
      eyebrow="Overview"
      title="Dashboard"
      description={
        data
          ? `Today's patient flow — ${formatDate(`${data.today}T12:00:00+08:00`)}.`
          : "Today's patient flow."
      }
      actions={<LiveStatus label="Updates every 10s" />}
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <CardsSkeleton />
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
          title="Could not load the dashboard"
          description={error ?? "Please try again."}
          action={<Button onClick={reload}>Try again</Button>}
        />
      </>
    );
  }

  const { counts } = data;
  const waiting = counts.PENDING_RECEPTION + counts.APPROVED + counts.WAITING;
  const serving = counts.CALLED + counts.ONGOING;
  return (
    <>
      {header}

      {error ? (
        <p className="mb-4 rounded-xl border border-orange/20 bg-orange-light/60 px-4 py-3 text-sm text-orange-dark">
          Showing the last loaded data: {error}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Registered today"
          value={data.total}
          icon={<Users />}
          tone="blue"
          hint={`${data.priority} priority lane`}
        />
        <StatCard
          label="Waiting"
          value={waiting}
          icon={<Clock3 />}
          tone="orange"
          hint={`${counts.PENDING_RECEPTION} pending reception`}
        />
        <StatCard
          label="Being served"
          value={serving}
          icon={<Stethoscope />}
          tone="info"
          hint={`${counts.CALLED} called · ${counts.ONGOING} ongoing`}
        />
        <StatCard
          label="Completed"
          value={counts.COMPLETED}
          icon={<CheckCircle2 />}
          tone="green"
          hint={`${counts.NO_SHOW} no-show · ${counts.CANCELLED} cancelled`}
        />
        <StatCard
          label="Emergency intakes"
          value={data.emergencies}
          icon={<AlertTriangle />}
          tone="red"
        />
      </div>

      <div className="mt-6">
        <Card className="p-5">
          <CardHeader
            title="Departments"
            description="Today's tickets per department."
            action={
              <Link
                href="/admin/queue"
                className="inline-flex items-center gap-1 text-sm font-medium text-medical-blue transition-colors hover:text-medical-blue-dark"
              >
                Open live queue
                <span aria-hidden="true">→</span>
              </Link>
            }
          />
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {data.departments.map((department) => (
              <div
                key={department.code}
                className="rounded-xl border border-gray-200/80 bg-gray-50/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {departmentLabel(department.code)}
                    </p>
                    <div className="mt-1.5">
                      <DepartmentBadge code={department.code} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-semibold tracking-tight text-gray-900">
                      {department.active}
                    </p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
                      active
                    </p>
                  </div>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5">
                    <dt className="text-gray-500">Pending</dt>
                    <dd className="font-semibold text-gray-900">{department.pending}</dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5">
                    <dt className="text-gray-500">Waiting</dt>
                    <dd className="font-semibold text-gray-900">{department.waiting}</dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5">
                    <dt className="text-gray-500">Serving</dt>
                    <dd className="font-semibold text-gray-900">{department.serving}</dd>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5">
                    <dt className="text-gray-500">Completed</dt>
                    <dd className="font-semibold text-gray-900">{department.completed}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </Card>

      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="p-5 pb-3">
          <CardHeader
            title="Latest registrations"
            description="Most recent intakes from the QR form today."
            action={
              <Link
                href="/admin/patients"
                className="inline-flex items-center gap-1 text-sm font-medium text-medical-blue transition-colors hover:text-medical-blue-dark"
              >
                All records
                <span aria-hidden="true">→</span>
              </Link>
            }
          />
        </div>
        {data.recent.length ? (
          <>
            <div className="divide-y divide-gray-100 md:hidden">
              {data.recent.map((patient) => (
                <div key={patient.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/patients/${patient.id}`}
                        className="font-medium text-gray-900 hover:text-medical-blue"
                      >
                        {displayPatientName(patient)}
                      </Link>
                      <p className="whitespace-nowrap text-xs text-gray-400">
                        {patient.patient_id}
                      </p>
                    </div>
                    <StatusBadge status={patient.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                    <span className="font-mono font-semibold text-gray-900">
                      {patient.queue_number ?? "—"}
                    </span>
                    <PurposeBadge purpose={patient.visit_purpose} />
                    <span>{formatTime(patient.registration_datetime)}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block">
              <Table>
                <TableHeader>
              <TableRow>
                <TableHead>Ticket</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead className="hidden sm:table-cell">Visit</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recent.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell className="whitespace-nowrap font-mono font-semibold text-gray-900">
                    {patient.queue_number ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/admin/patients/${patient.id}`}
                      className="font-medium text-gray-900 hover:text-medical-blue"
                    >
                      {displayPatientName(patient)}
                    </Link>
                    <p className="whitespace-nowrap text-xs text-gray-400">
                      {patient.patient_id}
                    </p>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <PurposeBadge purpose={patient.visit_purpose} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={patient.status} />
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-gray-500 md:table-cell">
                    {formatTime(patient.registration_datetime)}
                  </TableCell>
                </TableRow>
              ))}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          <div className="p-5 pt-0">
            <EmptyState
              title="No registrations yet today"
              description="New intakes from the patient QR form will appear here."
            />
          </div>
        )}
      </Card>
    </>
  );
}
