import { cn } from "@/lib/format";

export function LiveStatus({
  label = "Live updates",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm",
        className
      )}
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-soft-green opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-soft-green" />
      </span>
      {label}
    </span>
  );
}
