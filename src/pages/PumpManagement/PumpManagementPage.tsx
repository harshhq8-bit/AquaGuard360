import { AlertTriangle, Lock, Power, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import { formatLocalDateTime, formatNumber } from '../../lib/utils';

export function PumpManagementPage() {
  const {
    selectedSite,
    currentReading,
    pumpEvents,
    activeRole,
    operatingMode,
    toggleDemoPump,
    setDemoPumpMode,
  } = useAppState();

  const [pendingAction, setPendingAction] = useState<'on' | 'off' | null>(null);
  const canOperate = activeRole !== 'viewer' && operatingMode === 'demo';
  const siteEvents = pumpEvents.filter((e) => e.siteId === selectedSite.id);

  const confirmAction = () => {
    if (!pendingAction) return;
    toggleDemoPump(selectedSite.id, pendingAction === 'on');
    setPendingAction(null);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Pump Control & Local Safety Interlock"
            subtitle={`Station: ${selectedSite.name} (${selectedSite.deviceId})`}
            action={
              <Badge tone={currentReading.pumpRunning ? 'normal' : 'neutral'}>
                {currentReading.pumpRunning ? 'PUMP RUNNING' : 'PUMP STOPPED'}
              </Badge>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-4">
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Operating Mode</span>
              <strong className="text-base uppercase">{currentReading.pumpMode}</strong>
            </div>
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Flow Verification (YF-S201)</span>
              <strong className="text-base">{formatNumber(currentReading.flowRateLpm, 1)} L/min</strong>
            </div>
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Dry-Run Protection</span>
              <strong className={`text-base ${currentReading.dryRunDetected ? 'text-rose-400' : 'text-emerald-400'}`}>
                {currentReading.dryRunDetected ? 'LATCHED TRIP' : 'ARMED & CLEAR'}
              </strong>
            </div>
          </div>

          <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs flex items-start gap-2.5 mb-4">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Local Safety Principle:</strong> Critical pump shutdowns and dry-run protection run locally on the ESP32 firmware. Remote cloud commands cannot bypass active hardware safety interlocks.
              {operatingMode !== 'demo'
                ? ' Remote hardware/Mokxi control is disabled until verified integration is active.'
                : ' Currently operating in Phase 1 Demo Mode only.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {currentReading.pumpRunning ? (
              <button
                type="button"
                disabled={!canOperate}
                onClick={() => setPendingAction('off')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/20 border border-rose-500/45 text-rose-300 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Power className="w-4 h-4" /> Stop Pump (Demo)
              </button>
            ) : (
              <button
                type="button"
                disabled={!canOperate || currentReading.dryRunDetected}
                onClick={() => setPendingAction('on')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/45 text-emerald-300 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Power className="w-4 h-4" /> Start Pump (Demo)
              </button>
            )}

            <button
              type="button"
              disabled={!canOperate}
              onClick={() =>
                setDemoPumpMode(selectedSite.id, currentReading.pumpMode === 'auto' ? 'manual' : 'auto')
              }
              className="px-3.5 py-2 rounded-lg border ag-border text-xs font-medium hover:bg-slate-500/10 disabled:opacity-40 cursor-pointer"
            >
              Switch to {currentReading.pumpMode === 'auto' ? 'Manual' : 'Auto'} Mode
            </button>

            {activeRole === 'viewer' ? (
              <span className="inline-flex items-center gap-1 text-xs ag-text-muted">
                <Lock className="w-3.5 h-3.5" /> Viewer role is read-only
              </span>
            ) : null}
          </div>

          {pendingAction ? (
            <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2 text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Confirm Demo {pendingAction === 'on' ? 'PUMP START' : 'PUMP STOP'} on {selectedSite.code}?
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={confirmAction}
                  className="px-3 py-1.5 rounded-md bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAction(null)}
                  className="px-3 py-1.5 rounded-md border ag-border cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader title="Pump Event History" subtitle="Latest logged state changes" />
          <div className="space-y-2.5 text-xs">
            {siteEvents.length === 0 ? (
              <p className="ag-text-muted">No pump events recorded for this station.</p>
            ) : (
              siteEvents.map((ev) => (
                <div key={ev.id} className="ag-card-subtle rounded-lg p-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{ev.action}</span>
                    <Badge tone={ev.action === 'DRY_RUN_TRIP' ? 'critical' : 'info'}>{ev.mode}</Badge>
                  </div>
                  <p className="ag-text-muted">{ev.notes}</p>
                  <p className="text-[11px] ag-text-muted">
                    {ev.actor} • {formatLocalDateTime(ev.timestampIso)}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
