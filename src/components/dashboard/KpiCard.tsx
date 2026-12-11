import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import { formatLocalDateTime } from '../../lib/utils';
import type { KpiMetric } from '../../types/telemetry';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

export function KpiCard({ metric }: { metric: KpiMetric }) {
  const TrendIcon =
    metric.trendDirection === 'up'
      ? ArrowUpRight
      : metric.trendDirection === 'down'
        ? ArrowDownRight
        : ArrowRight;

  const statusTone =
    metric.status === 'critical'
      ? 'critical'
      : metric.status === 'warning'
        ? 'warning'
        : metric.status === 'info'
          ? 'info'
          : 'normal';

  return (
    <Card className="flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium ag-text-muted">{metric.title}</span>
        <Badge tone="demo">{metric.sourceLabel}</Badge>
      </div>

      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span className="text-2xl sm:text-3xl font-bold tracking-tight">
          {metric.value}
        </span>
        <span className="text-xs font-semibold text-cyan-400">{metric.unit}</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t ag-border text-[11px]">
        <div className="flex items-center gap-1.5">
          <Badge tone={statusTone}>{metric.status}</Badge>
          <span className="inline-flex items-center gap-0.5 font-medium">
            <TrendIcon className="w-3.5 h-3.5 text-cyan-400" />
            {metric.changeLabel}
          </span>
          <span className="ag-text-muted">{metric.comparisonLabel}</span>
        </div>
      </div>

      <div className="text-[10px] ag-text-muted truncate" title={metric.timestampIso}>
        Updated: {formatLocalDateTime(metric.timestampIso)}
      </div>
    </Card>
  );
}
