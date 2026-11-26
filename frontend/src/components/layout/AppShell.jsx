import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Bell,
  FileText,
  Files,
  Flag,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { NotificationsProvider } from "../../context/NotificationsContext";
import { ROLE_LABELS, ROLES } from "../../constants/roles";
import { useNotifications } from "../../context/NotificationsContext";
import ThemeToggle from "../ui/ThemeToggle";
import { isLiveBackend } from "../../services/apiClient";
import AskHavenLauncher from "../domain/AskHavenLauncher";

/*
 * Haven Phase 7 — AppShell
 * Deep navy sidebar (#0B1628), clean white content area, role-accented avatar.
 * Mobile: slide-over drawer with backdrop. Desktop: fixed 256px sidebar.
 */

const ROLE_ACCENT = {
  [ROLES.APPLICANT]: {
    bg: "bg-brand-600",
    text: "text-white",
    ring: "ring-brand-500",
    label: "bg-brand-900/50 text-brand-300",
  },
  [ROLES.OFFICER]: {
    bg: "bg-indigo-600",
    text: "text-white",
    ring: "ring-indigo-500",
    label: "bg-indigo-900/40 text-indigo-300",
  },
  [ROLES.PROCESSOR]: {
    bg: "bg-purple-600",
    text: "text-white",
    ring: "ring-purple-500",
    label: "bg-purple-900/40 text-purple-300",
  },
};

const SECTION_LABELS = {
  [ROLES.APPLICANT]: "Applicant workspace",
  [ROLES.OFFICER]: "Officer workspace",
  [ROLES.PROCESSOR]: "Processing team",
};

function navItemsFor(role) {
  switch (role) {
    case ROLES.APPLICANT:
      return [
        { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
        { to: "/app/applications", label: "My Applications", icon: Files, end: true },
        { to: "/app/tracker", label: "Application Tracker", icon: Flag, end: false },
        { to: "/app/applications/new", label: "New Application", icon: Plus, end: true },
        { to: "/app/documents", label: "Documents", icon: FileText, end: true },
      ];
    case ROLES.OFFICER:
      return [
        { to: "/officer", label: "Officer Workspace", icon: LayoutDashboard, end: true },
        { to: "/officer/exceptions", label: "Exception Review", icon: Flag, end: true },
      ];
    case ROLES.PROCESSOR:
      return [{ to: "/processor", label: "Processing Queue", icon: ListChecks, end: true }];
    default:
      return [];
  }
}

function initialsOf(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const items = navItemsFor(user.role);
  const accent = ROLE_ACCENT[user.role] ?? ROLE_ACCENT[ROLES.APPLICANT];
  const sectionLabel = SECTION_LABELS[user.role];

  return (
    <div className="flex h-full flex-col" style={{ backgroundColor: "#0b1628" }}>

      {/* Brand mark */}
      <div className="flex items-center gap-3 px-6 pb-6 pt-7">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand-600 text-[15px] font-bold text-white shrink-0">
          H
        </span>
        <div>
          <p className="text-[13px] font-bold tracking-widest text-white">HAVEN</p>
          <p className="text-[9px] font-medium tracking-widest text-slate-500 uppercase">
            Mortgage Portal
          </p>
        </div>
      </div>

      {/* Section label */}
      <div className="mx-4 mb-2">
        <span
          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accent.label}`}
        >
          {sectionLabel}
        </span>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 px-3 py-1">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${isActive
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-brand-400"
                  />
                ) : null}
                <Icon
                  aria-hidden="true"
                  className={`size-4 shrink-0 transition-colors ${isActive ? "text-brand-400" : "text-slate-500 group-hover:text-slate-300"
                    }`}
                />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom zone */}
      <div className="px-4 pb-6 pt-4" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[12px] font-medium text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-colors"
        >
          <LogOut aria-hidden="true" className="size-3.5" />
          Log out
        </button>

        {/* User chip */}
        <div className="mt-3 flex items-center gap-3 rounded-lg px-2 py-2" style={{ backgroundColor: "rgba(255,255,255,0.04)" }}>
          <span
            aria-hidden="true"
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-1 ${accent.bg} ${accent.text} ${accent.ring}`}
          >
            {initialsOf(user.name)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[12px] font-semibold text-white">
              {user.name}
            </span>
            <span className="block text-[10px] font-medium text-slate-500">
              {ROLE_LABELS[user.role]}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}

function TopBar({ onOpenMenu }) {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { pathname } = useLocation();
  const showBell = user.role === ROLES.APPLICANT;

  const PORTAL_LABELS = {
    [ROLES.APPLICANT]: "Applicant Portal",
    [ROLES.OFFICER]: "Officer Portal",
    [ROLES.PROCESSOR]: "Processing Portal",
  };

  const TITLES = [
    { pattern: /^\/app\/?$/, title: "Dashboard" },
    { pattern: /^\/app\/applications\/new$/, title: "New Application" },
    { pattern: /^\/app\/applications\/[^/]+\/submitted$/, title: "Submitted" },
    { pattern: /^\/app\/applications\/[^/]+\/details$/, title: "Application Details" },
    { pattern: /^\/app\/applications\//, title: "Application Tracker" },
    { pattern: /^\/app\/documents\/?$/, title: "Documents" },
    { pattern: /^\/app\/notifications\/?$/, title: "Notifications" },
    { pattern: /^\/officer\/exceptions/, title: "Exception Review" },
    { pattern: /^\/officer\/?$/, title: "Officer Workspace" },
    { pattern: /^\/officer\/applications\//, title: "Application Review" },
    { pattern: /^\/processor\/?$/, title: "Processing Queue" },
    { pattern: /^\/processor\/applications\//, title: "Application Processing" },
  ];

  const pageTitle = TITLES.find((e) => e.pattern.test(pathname))?.title ?? "Haven";
  const accent = ROLE_ACCENT[user.role] ?? ROLE_ACCENT[ROLES.APPLICANT];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-navy-700 dark:bg-navy-900/95">
      <div className="flex h-16 items-center gap-3 px-5 sm:px-8">
        {/* Mobile menu button */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 transition-colors lg:hidden"
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>

        {/* Breadcrumb */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-slate-400">
            {PORTAL_LABELS[user.role]}
            <span aria-hidden="true" className="mx-2 text-slate-300">/</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100">{pageTitle}</span>
          </p>
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {showBell ? (
            <a
              href="/app/notifications"
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
              className="relative flex size-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
            >
              <Bell aria-hidden="true" className="size-4" />
              {unreadCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 flex size-2 items-center justify-center rounded-full bg-rose-500 ring-2 ring-white"
                />
              ) : null}
            </a>
          ) : null}

          {/* Avatar */}
          <span
            aria-hidden="true"
            className={`flex size-8 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ${accent.bg} ${accent.text} ${accent.ring}`}
          >
            {initialsOf(user.name)}
          </span>
        </div>
      </div>
    </header>
  );
}

export default function AppShell() {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const matchAppId = location.pathname.match(/\/app\/applications\/([^/]+)/);
  const routeAppId = matchAppId && matchAppId[1] !== "new" && matchAppId[1] !== "submitted" ? matchAppId[1] : null;

  return (
    <NotificationsProvider>
      <div className="relative min-h-screen bg-slate-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100 transition-colors duration-150">
        {/* Skip to content */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg"
        >
          Skip to content
        </a>

        <div className="flex w-full">
          {/* Desktop sidebar */}
          <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
            <SidebarContent />
          </aside>

          {/* Mobile drawer */}
          {drawerOpen ? (
            <div className="fixed inset-0 z-40 lg:hidden">
              <div
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                aria-hidden="true"
                onClick={() => setDrawerOpen(false)}
              />
              <aside className="animate-haven-slide absolute inset-y-0 left-0 w-64 shadow-2xl">
                <SidebarContent onNavigate={() => setDrawerOpen(false)} />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close navigation"
                  className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:bg-white/10"
                >
                  <X className="size-4" />
                </button>
              </aside>
            </div>
          ) : null}

          {/* Content area */}
          <div className="min-w-0 flex-1">
            <TopBar onOpenMenu={() => setDrawerOpen(true)} />
            <main id="main-content" className="px-5 pb-16 pt-8 sm:px-8 lg:px-10">
              <Outlet />
            </main>
          </div>
        </div>

        {/* Salesforce Agentforce-style Floating Agent Button across all Applicant screens */}
        {user?.role === ROLES.APPLICANT ? (
          <AskHavenLauncher
            variant="fab"
            applicationId={routeAppId}
            applicationLabel={routeAppId}
          />
        ) : null}
      </div>
    </NotificationsProvider>
  );
}
