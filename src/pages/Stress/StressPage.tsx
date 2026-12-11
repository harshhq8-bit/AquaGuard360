import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { StressDistributionDonut } from '../../components/charts/TelemetryCharts';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import { DEMO_STRESS_BREAKDOWN, evaluateDemoStress } from '../../data/demoData';

export function StressPage() {
  const { selectedSite, currentReading, operatingMode } = useAppState();
  const assessment = evaluateDemoStress(selectedSite, currentReading);
  const stressBreakdown = operatingMode === 'demo' ? DEMO_STRESS_BREAKDOWN : [];
  const sourceBadge =
    operatingMode === 'demo'
      ? 'DEMO DATA'
      : operatingMode === 'simulation'
        ? 'SIMULATED DATA'
        : 'LIVE HARDWARE DATA';

  const badgeTone =
    assessment.classification === 'critical'
      ? 'critical'
      : assessment.classification === 'warning'
        ? 'warning'
        : 'normal';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Rule-Based Groundwater Stress Engine"
            subtitle={`Station: ${selectedSite.name} • Transparent operational indicator evaluation`}
            action={<Badge tone={badgeTone}>{assessment.classification.toUpperCase()} ({assessment.score}/100)</Badge>}
          />

          <div className="space-y-4 text-xs">
            <div className="ag-card-subtle rounded-lg p-3.5">
              <p className="font-semibold text-sm mb-1">Classification Rationale</p>
              <p className="ag-text-muted leading-relaxed">{assessment.reasonSummary}</p>
              <p className="mt-2 font-medium text-cyan-300">
                Recommended Operational Response: {assessment.recommendedResponse}
              </p>
            </div>

            <div className="space-y-2.5">
              {assessment.factors.map((factor) => (
                <div
                  key={factor.name}
                  className="ag-card-subtle rounded-lg p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {factor.triggered ? (
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      <span className="font-semibold">{factor.name}</span>
                    </div>
                    <p className="ag-text-muted mt-0.5">{factor.note}</p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="font-semibold">{factor.observed}</p>
                    <p className="ag-text-muted text-[11px]">Threshold: {factor.threshold}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 flex items-start gap-2.5 text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{assessment.scientificDisclaimer}</p>
            </div>
          </div>
        </Card>

        <StressDistributionDonut data={stressBreakdown} sourceBadge={sourceBadge} />
      </div>
    </div>
  );
}
