"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransition } from "react";
import {
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  Sprout,
  Users,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { signOutAction } from "@/app/admin/actions";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: "Sales & Billing",
    items: [
      { href: "/admin/customers", label: "Customers", icon: Users, exact: false },
      { href: "/admin/quotations", label: "Quotations", icon: FileText, exact: false },
      { href: "/admin/invoices", label: "Invoices", icon: Receipt, exact: false },
    ],
  },
  {
    label: "Catalog & System",
    items: [
      { href: "/admin/products", label: "Products", icon: Package, exact: false },
      { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
    ],
  },
] as const;

const MOBILE_NAV_ITEMS = [
  { href: "/admin", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/admin/customers", label: "Clients", icon: Users, exact: false },
  { href: "/admin/quotations", label: "Quotes", icon: FileText, exact: false },
  { href: "/admin/invoices", label: "Invoices", icon: Receipt, exact: false },
  { href: "/admin/products", label: "Products", icon: Package, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
] as const;

interface AdminShellProps {
  children: React.ReactNode;
  ownerName: string;
  userEmail: string;
}

export function AdminShell({ children, ownerName, userEmail }: AdminShellProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSignOut = () => {
    startTransition(async () => {
      await signOutAction();
    });
  };

  const initials = getInitials(ownerName);

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col lg:flex-row">
      {/* Desktop Executive Navy Sidebar */}
      <aside className="no-print hidden lg:flex w-[216px] shrink-0 bg-[#0F2C3F] text-white min-h-screen sticky top-0 h-screen flex-col justify-between border-r border-white/10">
        <div className="p-3.5 flex flex-col gap-5 overflow-y-auto">
          {/* Brand Logo */}
          <Link href="/admin" className="flex items-center gap-2.5 px-1.5 pt-1">
            <div className="w-8 h-8 rounded-md bg-gradient-to-br from-[#16A34A] to-[#15803D] text-white flex items-center justify-center shrink-0 shadow-xs ring-1 ring-white/20">
              <Sprout className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-[13.5px] font-bold text-white tracking-tight leading-tight truncate">
                REHMAN AGRO
              </span>
              <span className="font-label text-[10.5px] text-emerald-300/90">
                Admin Portal
              </span>
            </div>
          </Link>

          {/* Grouped Sidebar Navigation */}
          <nav aria-label="Admin navigation" className="flex flex-col gap-4">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-col gap-0.5">
                <span className="px-2.5 mb-1 font-label text-[10px] uppercase tracking-wider text-slate-400">
                  {group.label}
                </span>
                {group.items.map((item) => {
                  const active = isActive(item.href, item.exact);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-2.5 px-2.5 py-2 rounded-md font-label text-[13px] transition-all duration-150",
                        active
                          ? "bg-white/12 text-white shadow-2xs"
                          : "text-slate-300 hover:bg-white/6 hover:text-white"
                      )}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-emerald-400"
                        />
                      )}
                      <Icon
                        className={cn(
                          "w-4 h-4 shrink-0",
                          active ? "text-emerald-400" : "text-slate-400"
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Storefront Shortcut */}
          <div className="pt-3 border-t border-white/10">
            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12px] font-label text-emerald-300 hover:bg-white/8 hover:text-emerald-200 transition-colors"
            >
              <span>Public Storefront</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* User Footer Card */}
        <div className="p-3 border-t border-white/10 bg-[#0C2333]">
          <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-white/6 border border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 font-label text-[11px] ring-1 ring-white/20">
                {initials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[12px] text-white truncate">
                  {ownerName}
                </span>
                <span
                  className="font-body text-[10.5px] text-slate-300 truncate"
                  title={userEmail}
                >
                  Owner • Kalar Wali
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isPending}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-sm text-slate-300 hover:bg-red-500/20 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top App Bar */}
      <header className="no-print lg:hidden sticky top-0 z-40 bg-[#0F2C3F] text-white border-b border-white/10 px-4 h-14 flex items-center justify-between gap-3">
        <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-md bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Sprout className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-[14px] font-bold text-white tracking-tight leading-tight">
              REHMAN AGRO
            </span>
            <span className="font-label text-[10px] text-emerald-300">Admin Portal</span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            href="/"
            aria-label="Open public storefront"
            className="p-2 rounded-md text-slate-200 hover:bg-white/10"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isPending}
            aria-label="Sign out"
            className="p-2 rounded-md text-slate-200 hover:bg-red-500/20 hover:text-red-300"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <div
            className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-label text-label-sm ring-1 ring-white/20"
            title={ownerName}
          >
            {initials}
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">{children}</div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile admin navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-1 pb-1.5 pt-1 grid grid-cols-6 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const active = isActive(item.href, item.exact);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-md transition-colors",
                active ? "text-primary" : "text-text-secondary hover:text-on-surface"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-6 h-0.5 rounded-full bg-accent"
                />
              )}
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="font-label text-[10px] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
