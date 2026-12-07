"use client";

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  SlidersHorizontal,
  Stethoscope,
  UserX,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Badge, PriorityBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Select } from "@/components/ui/form";
import { LiveStatus } from "@/components/ui/LiveStatus";
import { TableSkeleton } from "@/components/ui/Loading";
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
import { useToast } from "@/components/ui/Toast";
import { apiSend } from "@/lib/client-api";
import { formatDate, todayInTimeZone } from "@/lib/format";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUS_TONES,
  PAYMENT_TYPE_LABELS,
} from "@/lib/labels";
import type {
  AppointmentBookingStatus,
  AppointmentListItem,
  AppointmentsResponse,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));

  return value.toISOString().slice(0, 10);
}

function formatSlotTime(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const value = new Date(Date.UTC(2000, 0, 1, hour, minute));

  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

export function AppointmentsView() {
  const toast = useToast();
  const [from, setFrom] = useState(() => todayInTimeZone());
  const [to, setTo] = useState(() => addDays(todayInTimeZone(), 30));
  const [status, setStatus] = useState<"" | AppointmentBookingStatus>("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const path = useMemo(() => {
    const params = new URLSearchParams({ from, to });
    if (status) params.set("status", status);

    return `/api/admin/appointments?${params.toString()}`;
  }, [from, to, status]);

  const { data, error, loading, reload } = useApi<AppointmentsResponse>(path, {
    refreshMs: 15_000,
  });

  const appointments = data?.appointments ?? [];
  const booked = appointments.filter((item) => item.status === "BOOKED").length;
  const confirmed = appointments.filter(
    (item) => item.status === "CONFIRMED"
  ).length;

  const changeStatus = async (
    appointment: AppointmentListItem,
    next: AppointmentBookingStatus
  ) => {
    setBusyId(appointment.id);

    try {
      await apiSend(`/api/admin/appointments/${appointment.id}`, "PATCH", {
        status: next,
      });
      toast.success(
        `${appointment.reference}: ${APPOINTMENT_STATUS_LABELS[next].toLowerCase()}.`
      );
      reload();
    } catch (caught) {
      toast.error(
        caught instanceof Error
          ? caught.message
          : "Could not update the appointment."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Scheduled visits booked by patients. Confirm, complete, or release a slot."
        actions={<LiveStatus label="Updates every 15s" />}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="In range"
          value={appointments.length}
          icon={<CalendarDays />}
          tone="blue"
          hint="Scheduled visits in the selected range"
        />
        <StatCard
          label="Waiting confirmation"
          value={booked}
          icon={<Clock3 />}
          tone="orange"
          hint="Booked, awaiting staff review"
        />
        <StatCard
          label="Confirmed"
          value={confirmed}
          icon={<CheckCircle2 />}
          tone="green"
          hint="Ready for the visit"
        />
      </div>

      <Card className="mb-5 p-4">
        <div className="mb-3 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-gray-400" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">
            Filters
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,1fr))_minmax(0,1fr)]">
          <div>
            <label htmlFor="appointment-from" className="mb-1.5 block text-xs font-semibold text-gray-600">
              From
            </label>
            <Input
              id="appointment-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="appointment-to" className="mb-1.5 block text-xs font-semibold text-gray-600">
              To
            </label>
            <Input
              id="appointment-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="appointment-status" className="mb-1.5 block text-xs font-semibold text-gray-600">
              Status
            </label>
            <Select
              id="appointment-status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as "" | AppointmentBookingStatus)
              }
            >
              <option value="">All statuses</option>
              {APPOINTMENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {APPOINTMENT_STATUS_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </Card>

      {error ? (
        <p className="mb-4 rounded-xl border border-red/20 bg-red-light/70 px-4 py-3 text-sm text-red-dark">
          {error}
        </p>
      ) : null}

      {loading && !data ? (
        <TableSkeleton rows={6} />
      ) : appointments.length === 0 ? (
        <EmptyState
          title="No appointments in this range"
          description="New patient bookings will appear here automatically."
          icon={<CalendarDays className="h-8 w-8" />}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Schedule</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.map((appointment) => {
                const busy = busyId === appointment.id;

                return (
                  <TableRow key={appointment.id}>
                    <TableCell className="whitespace-nowrap">
                      <p className="font-semibold text-gray-900">
                        {formatDate(appointment.scheduled_date)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatSlotTime(appointment.scheduled_time)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-gray-400">
                        {appointment.reference}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-gray-900">
                        {appointment.full_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {appointment.age} yrs · {appointment.sex}
                      </p>
                      <p className="text-xs text-gray-400">
                        {appointment.contact_number}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {appointment.priority_lane !== "regular" ? (
                          <PriorityBadge lane={appointment.priority_lane} />
                        ) : null}
                        <span className="text-[11px] font-medium text-gray-500">
                          {PAYMENT_TYPE_LABELS[appointment.payment_type]}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium text-gray-900">
                        {appointment.doctor_name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {appointment.department}
                      </p>
                      {appointment.room ? (
                        <p className="text-xs text-gray-400">{appointment.room}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-xs">
                      <p className="line-clamp-2 text-gray-700">
                        {appointment.reason}
                      </p>
                      {appointment.allergies ? (
                        <p className="mt-1 line-clamp-1 text-xs font-medium text-red-dark">
                          Allergies: {appointment.allergies}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={APPOINTMENT_STATUS_TONES[appointment.status]}
                        dot
                      >
                        {APPOINTMENT_STATUS_LABELS[appointment.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {appointment.status === "BOOKED" ? (
                          <Button
                            size="sm"
                            variant="success"
                            disabled={busy}
                            onClick={() =>
                              void changeStatus(appointment, "CONFIRMED")
                            }
                          >
                            Confirm
                          </Button>
                        ) : null}

                        {appointment.status === "CONFIRMED" ? (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void changeStatus(appointment, "COMPLETED")
                              }
                            >
                              Complete
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={() =>
                                void changeStatus(appointment, "NO_SHOW")
                              }
                            >
                              <UserX className="h-3.5 w-3.5" />
                              No-show
                            </Button>
                          </>
                        ) : null}

                        {appointment.status === "BOOKED" ||
                        appointment.status === "CONFIRMED" ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            onClick={() =>
                              void changeStatus(appointment, "CANCELLED")
                            }
                          >
                            Cancel
                          </Button>
                        ) : null}

                        {appointment.status === "COMPLETED" ||
                        appointment.status === "CANCELLED" ||
                        appointment.status === "NO_SHOW" ? (
                          <span className="inline-flex items-center gap-1 px-2 text-xs text-gray-400">
                            <Stethoscope className="h-3.5 w-3.5" />
                            Closed
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
