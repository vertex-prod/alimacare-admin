"use client";

import { useMemo } from "react";

import { FormField, Select } from "@/components/ui/form";
import {
  doctorMatchesPurpose,
  doctorOptionLabel,
  isDoctorSelectable,
  sortDoctors,
} from "@/lib/doctor-rules";
import type {
  DoctorsResponse,
  DoctorOnDuty,
  VisitPurpose,
} from "@/lib/types";
import { useApi } from "@/lib/use-api";

export function DoctorPicker({
  purpose,
  value,
  onChange,
  disabled = false,
  label = "Assigned doctor",
}: {
  purpose: VisitPurpose;
  value: string;
  /** The second argument is the selected doctor, so callers can copy the room. */
  onChange: (value: string, doctor: DoctorOnDuty | null) => void;
  disabled?: boolean;
  label?: string;
}) {
  const { data, error, loading } = useApi<DoctorsResponse>(
    `/api/admin/doctors?purpose=${purpose}&onDuty=1`
  );

  const doctors = useMemo(
    () =>
      (data?.doctors ?? [])
        .filter((doctor) => doctorMatchesPurpose(doctor, purpose))
        .sort(sortDoctors),
    [data, purpose]
  );

  const current = value.trim();
  const currentDoctor = doctors.find((doctor) => doctor.fullName === current);
  const currentIsSelectable = currentDoctor
    ? isDoctorSelectable(currentDoctor)
    : false;
  const missingCurrent = !loading && Boolean(current && !currentDoctor);

  let hint = "Only available and busy on-duty doctors can be selected.";

  if (loading) {
    hint = "Loading on-duty doctors…";
  } else if (error) {
    hint = error;
  } else if (data && !data.shiftTrackingAvailable) {
    hint = "Shift time-in is unavailable; on duty follows the doctor's schedule.";
  } else if (!doctors.length) {
    hint = "No on-duty doctor matches this visit type.";
  } else if (missingCurrent || (currentDoctor && !currentIsSelectable)) {
    hint =
      "The currently assigned doctor is not selectable right now. You can keep or clear the assignment.";
  }

  return (
    <FormField label={label} hint={hint}>
      <Select
        value={current}
        onChange={(event) => {
          const name = event.target.value;
          onChange(
            name,
            doctors.find((doctor) => doctor.fullName === name) ?? null
          );
        }}
        disabled={disabled || loading}
      >
        <option value="">Unassigned</option>
        {missingCurrent ? (
          <option value={current} disabled>
            {current} (not on duty)
          </option>
        ) : null}
        {doctors.map((doctor) => (
          <option
            key={doctor.id}
            value={doctor.fullName}
            disabled={!isDoctorSelectable(doctor)}
          >
            {doctorOptionLabel(doctor)}
          </option>
        ))}
      </Select>
    </FormField>
  );
}
