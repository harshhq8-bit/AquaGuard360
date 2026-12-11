import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Cpu,
  Droplets,
  FileSpreadsheet,
  Gauge,
  Info,
  LayoutDashboard,
  MapPin,
  Menu,
  Moon,
  PhoneCall,
  Power,
  RefreshCw,
  Settings,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BRAND } from '../../config/constants';
import { NAV_ITEMS, type NavItem } from '../../config/navigation';
import { useAppState } from '../../context/AppStateContext';
import { useAuth } from '../../context/AuthContext';
import { cn, formatLocalDateTime } from '../../lib/utils';
import type { OperatingMode } from '../../types/telemetry';
import { AuthModal } from '../auth/AuthModal';
import { Badge } from '../ui/Badge';

const ICON_MAP: Record<NavItem['iconName'], ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  Activity,
  BarChart3,
  Gauge,
  BellRing,
  Power,
  Cpu,
  MapPin,
  FileSpreadsheet,
  Settings,
  UserCheck,
  Info,
  PhoneCall,
};

export function AppShell() {
  const {
    theme,
    toggleTheme,
    operatingMode,
    setOperatingMode,
    sites,
    selectedSiteId,
    setSelectedSiteId,
    selectedSite,
    alerts,
    activeRole,
    cloudStatus,
    cloudError,
    lastCloudSyncIso,
    refreshCloud,
  } = useAppState();
  const { user } = useAuth();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const location = useLocation();

  const activeAlertsCount = alerts.filter((a) => a.status === 'active').length;
  const currentNav = NAV_ITEMS.find((item) => item.path === location.pathname) ?? NAV_ITEMS[0];

  const modeBadge =
    operatingMode === 'demo'
      ? { label: 'DEMO DATA', tone: 'demo' as const }
      : operatingMode === 'simulation'
        ? {
            label: cloudStatus === 'connected' ? 'SIMULATION MODE' : 'SIMULATION (CLOUD SYNC)',
            tone: cloudStatus === 'connected' ? ('info' as const) : ('warning' as const),
          }
        : {
            label:
              cloudStatus === 'connected' && selectedSite.connectivity === 'online'
                ? 'LIVE HARDWARE MODE'
                : 'HARDWARE (OFFLINE)',
            tone:
              cloudStatus === 'connected' && selectedSite.connectivity === 'online'
                ? ('normal' as const)
                : ('critical' as const),
          };

  return (
    <div className="min-h-screen w-full overflow-x-hidden flex bg-[var(--ag-bg)] text-[var(--ag-text)]">
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r ag-border bg-[var(--ag-sidebar)] transition-all duration-200 lg:static print:hidden',
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'lg:w-[74px]' : 'lg:w-64',
        )}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b ag-border">
          <Link to="/" className="flex items-center gap-2.5 min-w-0" onClick={() => setMobileOpen(false)}>
            <div className="w-9 h-9 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Droplets className="w-5 h-5 text-cyan-400" />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-wider truncate">{BRAND.name}</p>
                <p className="text-[10px] text-cyan-400 truncate">{BRAND.team}</p>
              </div>
            ) : null}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-md hover:bg-slate-500/15 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-md hover:bg-slate-500/15 ag-text-muted cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.iconName];
            return (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.path === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/35'
                      : 'ag-text-muted hover:bg-slate-500/10 hover:text-[var(--ag-text)] border border-transparent',
                    collapsed && 'lg:justify-center lg:px-2',
                  )
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed ? <span className="truncate">{item.label}</span> : null}
                {!collapsed && item.id === 'alerts' && activeAlertsCount > 0 ? (
                  <span className="ml-auto rounded-full bg-rose-500/20 text-rose-300 px-1.5 py-0.5 text-[10px] font-bold">
                    {activeAlertsCount}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        {!collapsed ? (
          <div className="p-3 border-t ag-border text-[11px] ag-text-muted space-y-1">
            <p className="font-semibold text-[var(--ag-text)] capitalize">Role: {activeRole}</p>
            <p className="truncate">
              Auth: {user ? user.email : 'Signed out (Demo)'}
            </p>
            <p className="truncate">{BRAND.footerText}</p>
          </div>
        ) : null}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b ag-border bg-[var(--ag-header)] backdrop-blur-md px-3 sm:px-6 py-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="p-2 rounded-lg border ag-border hover:bg-slate-500/10 lg:hidden cursor-pointer"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold tracking-tight truncate">
                    {currentNav.label}
                  </h1>
                  <Badge tone={modeBadge.tone}>{modeBadge.label}</Badge>
                </div>
                <p className="text-[11px] ag-text-muted truncate hidden sm:block">
                  {BRAND.name} • {selectedSite.code} •{' '}
                  {lastCloudSyncIso
                    ? `Cloud synced ${formatLocalDateTime(lastCloudSyncIso)}`
                    : `Last update ${formatLocalDateTime(selectedSite.lastUpdateIso)}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sites.length > 0 ? (
                <select
                  value={selectedSiteId}
                  onChange={(e) => setSelectedSiteId(e.target.value)}
                  aria-label="Select monitoring station"
                  className="rounded-lg border ag-border bg-[var(--ag-surface)] px-2.5 py-1.5 text-xs max-w-[160px] sm:max-w-[220px]"
                >
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              ) : null}

              <select
                value={operatingMode}
                onChange={(e) => setOperatingMode(e.target.value as OperatingMode)}
                aria-label="Select operating mode"
                className="rounded-lg border ag-border bg-[var(--ag-surface)] px-2 py-1.5 text-xs"
              >
                <option value="demo">Demo Mode</option>
                <option value="simulation">Mokxi Sim</option>
                <option value="hardware">ESP32 Live</option>
              </select>

              {operatingMode !== 'demo' ? (
                <button
                  type="button"
                  onClick={() => refreshCloud()}
                  className="p-2 rounded-lg border ag-border hover:bg-slate-500/10 cursor-pointer"
                  title="Refresh cloud telemetry"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', cloudStatus === 'connecting' && 'animate-spin')} />
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border ag-border px-2.5 py-1.5 text-xs hover:bg-slate-500/10 cursor-pointer"
              >
                {user ? <UserCheck className="w-3.5 h-3.5 text-emerald-400" /> : <Cloud className="w-3.5 h-3.5 text-cyan-400" />}
                <span className="hidden sm:inline">{user ? 'Account' : 'Sign In'}</span>
              </button>

              <Link
                to="/alerts"
                className="inline-flex items-center gap-1.5 rounded-lg border ag-border px-2.5 py-1.5 text-xs hover:bg-slate-500/10"
                title="Open Alert Centre"
              >
                <BellRing className={cn('w-3.5 h-3.5', activeAlertsCount > 0 ? 'text-rose-400' : 'ag-text-muted')} />
                <span className="font-semibold">{activeAlertsCount}</span>
              </Link>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="p-2 rounded-lg border ag-border hover:bg-slate-500/10 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-slate-700" />}
              </button>
            </div>
          </div>
        </header>

        {operatingMode !== 'demo' ? (
          <div
            className={cn(
              'mx-3 sm:mx-6 mt-4 rounded-xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2',
              cloudStatus === 'connected'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200',
            )}
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>
                  {operatingMode === 'simulation' ? 'Mokxi Simulation Mode:' : 'Physical ESP32 Hardware Mode:'}
                </strong>{' '}
                {cloudStatus === 'connected'
                  ? `Connected to Supabase (${sites.length} stations). Showing actual stored ${operatingMode} records.`
                  : cloudError || 'Authenticate with Supabase to subscribe to live Realtime telemetry.'}
              </div>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="px-3 py-1 rounded-md bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
              >
                Sign In to Cloud
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mx-3 sm:mx-6 mt-4 rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Demo Mode Active:</strong> Displaying clearly labeled <strong>DEMO DATA</strong>. Switch to <em>Mokxi Sim</em> or <em>ESP32 Live</em> after signing in for live Supabase Realtime telemetry.
            </span>
            <Badge tone="info">NO LIVE ALERTS SENT</Badge>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-6 pb-16">
          <Outlet />
        </main>

        <footer className="border-t ag-border px-4 py-3 text-[11px] ag-text-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span>{BRAND.name} — {BRAND.tagline}</span>
          <span className="font-semibold text-[var(--ag-text)]">{BRAND.footerText}</span>
        </footer>
      </div>

      <div className="hidden xl:flex fixed bottom-3 right-4 z-20 pointer-events-none rounded-full border ag-border bg-[var(--ag-surface)]/90 backdrop-blur px-3 py-1 text-[11px] font-medium ag-text-muted shadow-sm print:hidden">
        {BRAND.footerText}
      </div>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
