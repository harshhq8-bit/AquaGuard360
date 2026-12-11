import { Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import { calculatePercentDelta, exportRowsToCsv, formatLocalDateTime } from '../../lib/utils';

type ReportKind = 'daily' | 'weekly' | 'monthly' | 'yearly';

export function ReportsPage() {
  const { selectedSite, currentReading, alerts, monthlyComparison, operatingMode } = useAppState();
  const [reportKind, setReportKind] = useState<ReportKind>('monthly');

  const sourceBadge =
    operatingMode === 'demo'
      ? 'DEMO DATA'
      : operatingMode === 'simulation'
        ? 'SIMULATED DATA'
        : 'LIVE HARDWARE DATA';

  const exportCsvReport = () => {
    exportRowsToCsv(
      `aquaguard360-${reportKind}-report-${operatingMode}.csv`,
      ['Period', 'Current Extraction (L)', 'Previous Extraction (L)', 'Target Limit (L)', 'Change %'],
      monthlyComparison.map((row) => {
        const delta = calculatePercentDelta(row.currentLitres, row.previousLitres);
        return [
          row.period,
          row.currentLitres,
          row.previousLitres,
          row.targetLimitLitres,
          delta.label,
        ];
      }),
    );
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Operational & Compliance Reports"
          subtitle={`Station: ${selectedSite.name} • Generated from Phase 1 Demo Data`}
          action={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setReportKind(k)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium capitalize cursor-pointer ${
                    reportKind === k
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                      : 'ag-border ag-text-muted'
                  }`}
                >
                  {k}
                </button>
              ))}
              <button
                type="button"
                onClick={exportCsvReport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ag-border text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </div>
          }
        />

        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Report Scope</span>
              <strong className="text-base capitalize">{reportKind} Summary</strong>
              <Badge tone="demo" className="mt-1">{sourceBadge}</Badge>
            </div>
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Latest Extraction Total</span>
              <strong className="text-base">{currentReading.cumulativeExtractionLitres.toLocaleString()} L</strong>
              <p className="ag-text-muted">Updated {formatLocalDateTime(currentReading.ingestedTimestampIso)}</p>
            </div>
            <div className="ag-card-subtle rounded-lg p-3">
              <span className="ag-text-muted block">Recorded Incidents</span>
              <strong className="text-base">{alerts.length} Total</strong>
              <p className="ag-text-muted">{alerts.filter((a) => a.status === 'active').length} Active</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead>
                <tr className="border-b ag-border ag-text-muted uppercase text-[11px]">
                  <th className="py-2 pr-3">Period</th>
                  <th className="py-2 pr-3">Current (L)</th>
                  <th className="py-2 pr-3">Previous (L)</th>
                  <th className="py-2 pr-3">Abs Diff (L)</th>
                  <th className="py-2 pr-3">% Change</th>
                  <th className="py-2">Limit (L)</th>
                </tr>
              </thead>
              <tbody className="divide-y ag-border">
                {monthlyComparison.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-4 text-center ag-text-muted">
                      No historical summary records stored in Supabase for this mode yet.
                    </td>
                  </tr>
                ) : (
                  monthlyComparison.map((row) => {
                    const delta = calculatePercentDelta(row.currentLitres, row.previousLitres);
                    return (
                      <tr key={row.period}>
                        <td className="py-2 pr-3 font-medium">{row.period}</td>
                        <td className="py-2 pr-3">{row.currentLitres.toLocaleString()}</td>
                        <td className="py-2 pr-3">{row.previousLitres?.toLocaleString() ?? 'N/A'}</td>
                        <td className="py-2 pr-3">
                          {delta.absDiff !== null ? `${delta.absDiff > 0 ? '+' : ''}${delta.absDiff.toLocaleString()}` : 'N/A'}
                        </td>
                        <td className="py-2 pr-3">{delta.label}</td>
                        <td className="py-2">{row.targetLimitLitres.toLocaleString()}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}
