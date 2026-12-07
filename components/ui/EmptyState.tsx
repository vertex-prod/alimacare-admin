import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 px-6 py-14 text-center">
      {icon ? (
        <div className="mb-4 grid h-12 w-12 place-items-center rounded-full border border-gray-200 bg-white text-gray-400 shadow-sm">
          {icon}
        </div>
      ) : null}
      <p className="text-sm font-semibold text-gray-900">{title}</p>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm leading-6 text-gray-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
