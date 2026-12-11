import { BellRing, Mail, MessageSquare, PhoneCall } from 'lucide-react';
import { AlertTable } from '../../components/alerts/AlertTable';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';

export function AlertsPage() {
  const { alerts } = useAppState();
  const activeCount = alerts.filter((a) => a.status === 'active').length;
  const ackCount = alerts.filter((a) => a.status === 'acknowledged').length;
  const resolvedCount = alerts.filter((a) => a.status === 'resolved').length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs ag-text-muted">Active Unresolved Alerts</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">{activeCount}</p>
          <p className="text-[11px] ag-text-muted mt-1">Cooldown & deduplication active</p>
        </Card>
        <Card>
          <p className="text-xs ag-text-muted">Acknowledged Incidents</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{ackCount}</p>
          <p className="text-[11px] ag-text-muted mt-1">Under operator investigation</p>
        </Card>
        <Card>
          <p className="text-xs ag-text-muted">Resolved & Recovered</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{resolvedCount}</p>
          <p className="text-[11px] ag-text-muted mt-1">Recovery notifications logged</p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Centralized Notification Policy Matrix"
          subtitle="Phase 5 Edge Function dispatcher rules — no live SMS, Voice, or Email sent without explicit approval"
          action={<Badge tone="warning">TEST / DEMO ONLY</Badge>}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="ag-card-subtle rounded-lg p-3 space-y-1.5">
            <Badge tone="critical">CRITICAL EVENTS</Badge>
            <p className="ag-text-muted">Dry-run, critical groundwater stress, daily limit exceeded, sensor failure</p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="inline-flex items-center gap-1"><MessageSquare className="w-3 h-3" /> SMS + Telegram</span>
              <span className="inline-flex items-center gap-1"><PhoneCall className="w-3 h-3" /> Voice Call</span>
              <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> Email</span>
            </div>
          </div>
          <div className="ag-card-subtle rounded-lg p-3 space-y-1.5">
            <Badge tone="warning">NORMAL WARNINGS</Badge>
            <p className="ag-text-muted">Approaching extraction limit, warning depth threshold, telemetry lag</p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
              <span className="inline-flex items-center gap-1"><BellRing className="w-3 h-3" /> Dashboard + Telegram</span>
            </div>
          </div>
          <div className="ag-card-subtle rounded-lg p-3 space-y-1.5">
            <Badge tone="normal">RECOVERY EVENTS</Badge>
            <p className="ag-text-muted">Dispatched automatically once condition clears to prevent alert fatigue</p>
          </div>
        </div>
      </Card>

      <AlertTable />
    </div>
  );
}
