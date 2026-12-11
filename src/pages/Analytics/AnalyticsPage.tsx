import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ExtractionAreaChart,
  FlowRateLineChart,
  PeriodComparisonBarChart,
  WaterLevelLineChart,
} from '../../components/charts/TelemetryCharts';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import {
  DEMO_SERIES_30D,
  DEMO_SERIES_7D,
} from '../../data/demoData';
import { calculatePercentDelta, exportRowsToCsv, formatNumber } from '../../lib/utils';

type RangeKey = '24h' | '7d' | '30d' | '12m';

export function AnalyticsPage() {
  const { operatingMode, series24h, monthlyComparison } = useAppState();
  const [range, setRange] = useState<RangeKey>('7d');

  const sourceBadge =
    operatingMode === 'demo'
      ? 'DEMO DATA'
      : operatingMode === 'simulation'
        ? 'SIMULATED DATA'
        : 'LIVE HARDWARE DATA';

  const series = useMemo(() => {
    if (operatingMode !== 'demo') return range === '24h' ? series24h : [];
    if (range === '24h') return series24h;
    if (range === '30d' || range === '12m') return DEMO_SERIES_30D;
    return DEMO_SERIES_7D;
  }, [operatingMode, range, series24h]);

  const summary = useMemo(() => {
    const validFlows = series.map((p) => p.flowRateLpm).filter((v): v is number => v !== null);
    const validLevels = series.map((p) => p.waterLevelM).filter((v): v is number => v !== null);
    const totalLitres = series.reduce((sum, p) => sum + p.extractionLitres, 0);
    const totalHours = series.reduce((sum, p) => sum + p.pumpRuntimeHours, 0);
    const avgFlow = validFlows.length
      ? validFlows.reduce((a, b) => a + b, 0) / validFlows.length
      : null;
    const maxFlow = validFlows.length ? Math.max(...validFlows) : null;
    const minLevel = validLevels.length ? Math.min(...validLevels) : null;
    return { totalLitres, totalHours, avgFlow, maxFlow, minLevel };
  }, [series]);

  const decDelta = calculatePercentDelta(492200, 512000);

  const handleExport = () => {
    exportRowsToCsv(
      `aquaguard360-analytics-${range}-demo.csv`,
      ['Period', 'Water Level (m)', 'Flow Rate (L/min)', 'Extraction (L)', 'Pump Runtime (h)'],
      series.map((p) => [
        p.timestampLabel,
        p.waterLevelM,
        p.flowRateLpm,
        p.extractionLitres,
        p.pumpRuntimeHours,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Extraction & Groundwater Analytics"
          subtitle="Time-series aggregation and period-over-period comparison (Phase 1 Demo Data)"
          action={
            <div className="flex flex-wrap items-center gap-2">
              {(['24h', '7d', '30d', '12m'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRange(key)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition ${
                    range === key
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                      : 'ag-border ag-text-muted hover:text-[var(--ag-text)]'
                  }`}
                >
                  {key === '24h'
                    ? 'Last 24h'
                    : key === '7d'
                      ? 'Last 7d'
                      : key === '30d'
                        ? 'Last 30d'
                        : 'Last 12m'}
                </button>
              ))}
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ag-border text-xs font-medium hover:bg-slate-500/10 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="ag-card-subtle rounded-lg p-3">
            <span className="ag-text-muted block">Total Extraction</span>
            <strong className="text-lg">{summary.totalLitres.toLocaleString()} L</strong>
          </div>
          <div className="ag-card-subtle rounded-lg p-3">
            <span className="ag-text-muted block">Average Flow</span>
            <strong className="text-lg">{formatNumber(summary.avgFlow, 1)} L/min</strong>
          </div>
          <div className="ag-card-subtle rounded-lg p-3">
            <span className="ag-text-muted block">Peak Flow</span>
            <strong className="text-lg">{formatNumber(summary.maxFlow, 1)} L/min</strong>
          </div>
          <div className="ag-card-subtle rounded-lg p-3">
            <span className="ag-text-muted block">Min Water Level</span>
            <strong className="text-lg">{formatNumber(summary.minLevel, 1)} m</strong>
          </div>
          <div className="ag-card-subtle rounded-lg p-3 col-span-2 lg:col-span-1">
            <span className="ag-text-muted block">Monthly YoY Delta</span>
            <strong className="text-lg text-emerald-400">
              {operatingMode === 'demo' ? decDelta.label : 'No prior period'}
            </strong>
            <Badge tone="demo" className="mt-1">{sourceBadge}</Badge>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <WaterLevelLineChart data={series} sourceBadge={sourceBadge} />
        <FlowRateLineChart data={series} sourceBadge={sourceBadge} />
        <ExtractionAreaChart data={series} sourceBadge={sourceBadge} />
        <PeriodComparisonBarChart data={monthlyComparison} sourceBadge={sourceBadge} />
      </div>
    </div>
  );
}
