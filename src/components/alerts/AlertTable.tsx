import { Check, CheckCheck, Download, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAppState } from '../../context/AppStateContext';
import { exportRowsToCsv, formatLocalDateTime } from '../../lib/utils';
import type { AlertSeverity, AlertStatus } from '../../types/telemetry';
import { Badge } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

export function AlertTable({ compact = false }: { compact?: boolean }) {
  const { alerts, sites, activeRole, acknowledgeAlert, resolveAlert } = useAppState();
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('all');
  const [siteFilter, setSiteFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter((a) => {
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (siteFilter !== 'all' && a.siteId !== siteFilter) return false;
      if (!q) return true;
      return (
        a.incidentCode.toLowerCase().includes(q) ||
        a.triggerType.toLowerCase().includes(q) ||
        a.component.toLowerCase().includes(q) ||
        a.siteName.toLowerCase().includes(q)
      );
    });
  }, [alerts, query, severityFilter, statusFilter, siteFilter]);

  const rows = compact ? filtered.slice(0, 4) : filtered;
  const canAct = activeRole !== 'viewer';

  const handleExport = () => {
    exportRowsToCsv(
      'aquaguard360-alerts-demo.csv',
      ['Incident ID', 'Severity', 'Status', 'Station', 'Component', 'Trigger', 'Measured', 'Threshold', 'Timestamp'],
      filtered.map((a) => [
        a.incidentCode,
        a.severity,
        a.status,
        a.siteName,
        a.component,
        a.triggerType,
        a.measuredValue,
        a.thresholdValue,
        a.createdAtIso,
      ]),
    );
  };

  return (
    <Card>
      <CardHeader
        title={compact ? 'Recent System Alerts' : 'Incident & Alert Registry'}
        subtitle="Deduplicated operational alerts with cooldown & recovery tracking (Demo Data)"
        action={
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border ag-border px-2.5 py-1.5 text-xs font-medium hover:bg-slate-500/10 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        }
      />

      {!compact ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
          <div className="relative">
            <Search className="w-3.5 h-3.5 ag-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search incident, sensor..."
              className="w-full rounded-lg border ag-border bg-transparent pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-cyan-400"
            />
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | AlertSeverity)}
            className="rounded-lg border ag-border bg-[var(--ag-surface)] px-2.5 py-1.5 text-xs"
            aria-label="Filter by severity"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="warning">Warning</option>
            <option value="info">Informational</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AlertStatus)}
            className="rounded-lg border ag-border bg-[var(--ag-surface)] px-2.5 py-1.5 text-xs"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="rounded-lg border ag-border bg-[var(--ag-surface)] px-2.5 py-1.5 text-xs"
            aria-label="Filter by station"
          >
            <option value="all">All Stations</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed ag-border p-6 text-center text-xs ag-text-muted">
          No alerts match the selected filters.
        </div>
      ) : (
        <>
          {/* Mobile card list (< md) */}
          <div className="space-y-3 md:hidden">
            {rows.map((a) => (
              <div key={a.id} className="ag-card-subtle rounded-lg p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold">{a.incidentCode}</span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info'}>
                      {a.severity}
                    </Badge>
                    <Badge tone={a.status === 'resolved' ? 'normal' : a.status === 'acknowledged' ? 'info' : 'warning'}>
                      {a.status}
                    </Badge>
                  </div>
                </div>
                <p className="font-medium">{a.triggerType}</p>
                <p className="ag-text-muted">{a.siteName} • {a.component}</p>
                <div className="flex justify-between ag-text-muted text-[11px]">
                  <span>Measured: {a.measuredValue}</span>
                  <span>Limit: {a.thresholdValue}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t ag-border">
                  <span className="text-[11px] ag-text-muted">{formatLocalDateTime(a.createdAtIso)}</span>
                  {canAct && a.status !== 'resolved' ? (
                    <div className="flex gap-1.5">
                      {a.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(a.id)}
                          className="px-2 py-1 rounded border ag-border text-[11px] hover:bg-cyan-500/15 cursor-pointer"
                        >
                          Acknowledge
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => resolveAlert(a.id)}
                        className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-400 text-[11px] hover:bg-emerald-500/15 cursor-pointer"
                      >
                        Resolve
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet table (>= md) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[740px]">
              <thead>
                <tr className="border-b ag-border ag-text-muted uppercase text-[11px]">
                  <th className="py-2.5 pr-3">Incident</th>
                  <th className="py-2.5 pr-3">Severity</th>
                  <th className="py-2.5 pr-3">Trigger & Component</th>
                  <th className="py-2.5 pr-3">Measured / Threshold</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Time</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y ag-border">
                {rows.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-500/5">
                    <td className="py-3 pr-3 font-mono font-semibold whitespace-nowrap">{a.incidentCode}</td>
                    <td className="py-3 pr-3">
                      <Badge tone={a.severity === 'critical' ? 'critical' : a.severity === 'warning' ? 'warning' : 'info'}>
                        {a.severity}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-medium">{a.triggerType}</p>
                      <p className="ag-text-muted text-[11px]">{a.siteName} — {a.component}</p>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span className="font-semibold">{a.measuredValue}</span>
                      <span className="ag-text-muted block text-[11px]">{a.thresholdValue}</span>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge tone={a.status === 'resolved' ? 'normal' : a.status === 'acknowledged' ? 'info' : 'warning'}>
                        {a.status}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap ag-text-muted text-[11px]">
                      {formatLocalDateTime(a.createdAtIso)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      {canAct && a.status !== 'resolved' ? (
                        <div className="inline-flex items-center gap-1.5">
                          {a.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => acknowledgeAlert(a.id)}
                              title="Acknowledge alert"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border ag-border hover:bg-cyan-500/15 cursor-pointer"
                            >
                              <Check className="w-3 h-3" /> Ack
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => resolveAlert(a.id)}
                            title="Resolve alert"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 cursor-pointer"
                          >
                            <CheckCheck className="w-3 h-3" /> Resolve
                          </button>
                        </div>
                      ) : (
                        <span className="ag-text-muted text-[11px]">
                          {a.status === 'resolved' ? 'Closed' : 'Read-only'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
