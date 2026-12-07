import type { ReactNode } from "react";

import { cn } from "@/lib/format";
import { Card } from "./Card";

type Tone =
  | "blue"
  | "green"
  | "orange"
  | "red"
  | "gray"
  | "info"
  | "success";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  tone?: Tone;
  hint?: string;
  className?: string;
}

const toneMap: Record<Tone, { ring: string; icon: string; value: string }> = {
  blue: {
    ring: "bg-medical-blue-light",
    icon: "text-medical-blue-dark",
    value: "text-gray-900",
  },
  green: {
    ring: "bg-soft-green-light",
    icon: "text-soft-green-dark",
    value: "text-gray-900",
  },
  orange: {
    ring: "bg-orange-light",
    icon: "text-orange-dark",
    value: "text-gray-900",
  },
  red: {
    ring: "bg-red-light",
    icon: "text-red-dark",
    value: "text-gray-900",
  },
  gray: {
    ring: "bg-gray-100",
    icon: "text-gray-600",
    value: "text-gray-900",
  },
  info: {
    ring: "bg-medical-blue-light",
    icon: "text-medical-blue-dark",
    value: "text-gray-900",
  },
  success: {
    ring: "bg-soft-green-light",
    icon: "text-soft-green-dark",
    value: "text-gray-900",
  },
};

export function StatCard({
  label,
  value,
  icon,
  tone = "blue",
  hint,
  className,
}: StatCardProps) {
  const styles = toneMap[tone];

  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-gray-500">
            {label}
          </p>
          <p
            className={cn(
              "mt-2 text-3xl font-semibold leading-none tracking-tight",
              styles.value
            )}
          >
            {value}
          </p>
          {hint ? (
            <p className="mt-2 text-xs leading-5 text-gray-400">{hint}</p>
          ) : null}
        </div>
        <div
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
            styles.ring
          )}
        >
          <span className={cn(styles.icon, "[&>svg]:h-5 [&>svg]:w-5")}>
            {icon}
          </span>
        </div>
      </div>
    </Card>
  );
}
