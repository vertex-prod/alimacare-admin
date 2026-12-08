"use client";

import {
  CalendarDays,
  ClipboardList,
  Download,
  HeartPulse,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Stethoscope,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";

import { ToastProvider } from "@/components/ui/Toast";
import { apiGet, apiSend } from "@/lib/client-api";
import { cn } from "@/lib/format";
import type { AdminSession } from "@/lib/types";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
      { href: "/admin/queue", label: "Live queue", icon: ListOrdered },
      { href: "/admin/appointments", label: "Appointments", icon: CalendarDays },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/admin/doctors", label: "Doctors on duty", icon: Stethoscope },
      {
        href: "/admin/doctors/accounts",
        label: "Doctor accounts",
        icon: UserPlus,
      },
      {
        href: "/admin/signup-code",
        label: "Receptionist sign-up",
        icon: KeyRound,
      },
      { href: "/admin/patients", label: "Patient records", icon: ClipboardList },
    ],
  },
  {
    label: "Data",
    items: [{ href: "/admin/export", label: "Export records", icon: Download }],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/doctors") return pathname === "/admin/doctors";

  return pathname === href || pathname.startsWith(`${href}/`);
}

function sectionLabel(pathname: string): string {
  return (
    ALL_NAV_ITEMS.find((item) => isActive(pathname, item.href))?.label ??
    "Admin panel"
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "A";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function NavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  return (
    <nav className="flex flex-col gap-6" aria-label="Admin sections">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-400">
            {group.label}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-medical-blue text-white shadow-sm shadow-medical-blue/20"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      active ? "text-white" : "text-gray-400"
                    )}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function ActiveNavLinks({ onNavigate }: { onNavigate: () => void }) {
  return <NavLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-2">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-medical-blue to-medical-blue-dark text-white shadow-sm">
        <HeartPulse className="h-5 w-5" />
      </div>
      <div>
        <p className="text-[15px] font-bold leading-tight tracking-tight text-gray-900">
          AlimaCare
        </p>
        <p className="text-[11px] font-medium text-gray-500">Admin console</p>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;

    apiGet<AdminSession>("/api/auth/session")
      .then((session) => {
        if (active) setUsername(session.username);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const signOut = async () => {
    setSigningOut(true);

    try {
      await apiSend("/api/auth/logout", "POST");
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  const nav = (
    // usePathname() is request data under Cache Components, so the active
    // highlight streams in; the fallback renders the same links unhighlighted.
    <Suspense
      fallback={<NavLinks pathname="" onNavigate={() => setOpen(false)} />}
    >
      <ActiveNavLinks onNavigate={() => setOpen(false)} />
    </Suspense>
  );

  const user = (
    <div className="flex items-center gap-2.5">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-medical-blue-light text-[11px] font-semibold text-medical-blue-dark">
        {initials(username ?? "Admin")}
      </div>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-xs font-semibold text-gray-900">
          {username ?? "Administrator"}
        </p>
        <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">
          Admin
        </p>
      </div>
    </div>
  );

  const signOutButton = (
    <button
      type="button"
      onClick={signOut}
      disabled={signingOut}
      aria-label="Sign out"
      title="Sign out"
      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" />
      <span className="hidden sm:inline">Sign out</span>
    </button>
  );

  return (
    <ToastProvider>
      <div className="min-h-screen bg-gray-50">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-gray-200/80 bg-white px-3 py-5 lg:flex">
          <Brand />
          <div className="mt-8 flex-1 overflow-y-auto">{nav}</div>
          <div className="mt-4 border-t border-gray-100 px-3 pt-4">
            <p className="text-[11px] leading-relaxed text-gray-400">
              AlimaCare clinic operations. All times are Asia/Manila.
            </p>
          </div>
        </aside>

        {open ? (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
          >
            <div
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-[1px]"
              onClick={() => setOpen(false)}
            />
            <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white px-3 py-5 shadow-xl">
              <div className="flex items-center justify-between px-2">
                <Brand />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-8 flex-1 overflow-y-auto">{nav}</div>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-gray-100 px-3 pt-4">
                {user}
                {signOutButton}
              </div>
            </aside>
          </div>
        ) : null}

        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-gray-200/80 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-400">
                  Admin panel
                </p>
                <p className="truncate text-sm font-semibold text-gray-900">
                  <Suspense fallback="AlimaCare">
                    <CurrentSection />
                  </Suspense>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-[11px] font-medium text-gray-400 md:inline">
                Asia/Manila
              </span>
              <div className="hidden sm:block">{user}</div>
              {signOutButton}
            </div>
          </header>

          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}

function CurrentSection() {
  return <>{sectionLabel(usePathname())}</>;
}
