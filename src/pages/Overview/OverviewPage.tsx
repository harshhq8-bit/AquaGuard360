import {
  ExtractionAreaChart,
  FlowRateLineChart,
  PeriodComparisonBarChart,
  StressDistributionDonut,
  WaterLevelLineChart,
} from '../../components/charts/TelemetryCharts';
import { AlertTable } from '../../components/alerts/AlertTable';
import { KpiCard } from '../../components/dashboard/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import {
  DEMO_MONTHLY_COMPARISON,
  DEMO_STRESS_BREAKDOWN,
  evaluateDemoStress,
} from '../../data/demoData';
import { formatLocalDateTime, formatNumber } from '../../lib/utils';
import type { KpiMetric } from '../../types/telemetry';

export function OverviewPage() {
  const { selectedSite, currentReading, liveSeries, alerts, pumpEvents, operatingMode } = useAppState();
  const stress = evaluateDemoStress(selectedSite, currentReading);

  const activeAlerts = alerts.filter((a) => a.status === 'active');
  const criticalCount = activeAlerts.filter((a) => a.severity === 'critical').length;
  const sourceLabel =
    operatingMode === 'demo'
      ? 'DEMO DATA'
      : operatingMode === 'simulation'
        ? 'SIMULATED DATA'
        : 'LIVE HARDWARE DATA';

  const kpis: KpiMetric[] = [
    {
      id: 'water-level',
      title: 'Groundwater Level',
      value: formatNumber(currentReading.waterLevelM, 1),
      unit: 'm',
      timestampIso: currentReading.deviceTimestampIso,
      status:
        currentReading.waterLevelM !== null &&
        currentReading.waterLevelM <= selectedSite.criticalLevelM
          ? 'critical'
          : currentReading.waterLevelM !== null &&
              currentReading.waterLevelM <= selectedSite.warningLevelM
            ? 'warning'
            : currentReading.waterLevelM === null
              ? 'info'
              : 'normal',
      trendDirection: 'down',
      changeLabel: currentReading.waterLevelM !== null ? 'Calibrated' : 'No reading',
      comparisonLabel: `Warn <= ${selectedSite.warningLevelM} m`,
      sourceLabel,
    },
    {
      id: 'flow-rate',
      title: 'Current Flow Rate',
      value: formatNumber(currentReading.flowRateLpm, 1),
      unit: 'L/min',
      timestampIso: currentReading.deviceTimestampIso,
      status: currentReading.dryRunDetected ? 'critical' : currentReading.flowRateLpm === null ? 'info' : 'normal',
      trendDirection: currentReading.pumpRunning ? 'up' : 'flat',
      changeLabel: currentReading.pumpRunning ? 'Active flow' : '0.0 L/min',
      comparisonLabel: 'YF-S201 pulse rate',
      sourceLabel,
    },
    {
      id: 'daily-extraction',
      title: 'Extraction Today',
      value: currentReading.cumulativeExtractionLitres.toLocaleString(),
      unit: 'L',
      timestampIso: currentReading.ingestedTimestampIso,
      status:
        currentReading.cumulativeExtractionLitres >= selectedSite.dailyLimitLitres
          ? 'critical'
          : currentReading.cumulativeExtractionLitres >= selectedSite.dailyLimitLitres * 0.75
            ? 'warning'
            : 'normal',
      trendDirection: 'up',
      changeLabel: `${((currentReading.cumulativeExtractionLitres / selectedSite.dailyLimitLitres) * 100).toFixed(0)}% of limit`,
      comparisonLabel: `Limit ${selectedSite.dailyLimitLitres.toLocaleString()} L`,
      sourceLabel,
    },
    {
      id: 'pump-status',
      title: 'Pump & Stress State',
      value: currentReading.pumpRunning ? 'RUNNING' : 'STOPPED',
      unit: `${currentReading.pumpMode.toUpperCase()} • ${stress.classification.toUpperCase()}`,
      timestampIso: currentReading.deviceTimestampIso,
      status:
        currentReading.dryRunDetected || stress.classification === 'critical'
          ? 'critical'
          : stress.classification === 'warning'
            ? 'warning'
            : 'normal',
      trendDirection: 'flat',
      changeLabel: `${activeAlerts.length} active alerts`,
      comparisonLabel: `${criticalCount} critical`,
      sourceLabel,
    },
  ];

  const dailyPct = Math.min(
    100,
    (currentReading.cumulativeExtractionLitres / selectedSite.dailyLimitLitres) * 100,
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.id} metric={kpi} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <WaterLevelLineChart data={liveSeries} sourceBadge={sourceLabel} />
        <FlowRateLineChart data={liveSeries} sourceBadge={sourceLabel} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <ExtractionAreaChart data={liveSeries} sourceBadge={sourceLabel} />
        </div>
        <StressDistributionDonut
          data={operatingMode === 'demo' ? DEMO_STRESS_BREAKDOWN : []}
          sourceBadge={sourceLabel}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title="Daily Extraction Quota"
            subtitle={`Reference Depth: ${selectedSite.referenceDepthM} m • Distance: ${formatNumber(currentReading.sensorDistanceM, 1)} m`}
            action={<Badge tone="demo">{sourceLabel}</Badge>}
          />
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="ag-text-muted">Daily Progress</span>
                <span className="font-semibold">{dailyPct.toFixed(1)}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-700/40 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    dailyPct >= 95
                      ? 'bg-rose-500'
                      : dailyPct >= 75
                        ? 'bg-amber-400'
                        : 'bg-cyan-400'
                  }`}
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>

            <div className="ag-card-subtle rounded-lg p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="ag-text-muted">Water Distance / Threshold</span>
                <strong>
                  {currentReading.sensorDistanceCm !== null && currentReading.sensorDistanceCm !== undefined
                    ? `${formatNumber(currentReading.sensorDistanceCm, 2)} cm`
                    : 'N/A'}{' '}
                  / {currentReading.startThresholdCm !== null && currentReading.startThresholdCm !== undefined
                    ? `${formatNumber(currentReading.startThresholdCm, 2)} cm`
                    : 'N/A'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="ag-text-muted">Dry Run Alarm</span>
                <strong className={currentReading.dryRunDetected ? 'text-rose-400' : 'text-emerald-400'}>
                  {currentReading.dryRunDetected ? 'YES' : 'NO'}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="ag-text-muted">Stress Score (Rule-Based)</span>
                <strong className="uppercase">{stress.classification} ({stress.score}/100)</strong>
              </div>
              <p className="ag-text-muted leading-relaxed">{stress.reasonSummary}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider ag-text-muted mb-2">
                Recent System Activity
              </h3>
              {pumpEvents.length === 0 ? (
                <p className="text-xs ag-text-muted">No pump events recorded yet for this mode.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {pumpEvents.slice(0, 3).map((ev) => (
                    <li key={ev.id} className="ag-card-subtle rounded-lg px-3 py-2 flex justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{ev.action.replaceAll('_', ' ')}</p>
                        <p className="ag-text-muted text-[11px] truncate">{ev.actor}</p>
                      </div>
                      <span className="ag-text-muted text-[11px] shrink-0">
                        {formatLocalDateTime(ev.timestampIso)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <div className="lg:col-span-2">
          <PeriodComparisonBarChart
            data={operatingMode === 'demo' ? DEMO_MONTHLY_COMPARISON : []}
            sourceBadge={sourceLabel}
          />
        </div>
      </div>

      <AlertTable compact />
    </div>
  );
}
