import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  PeriodComparisonPoint,
  StressBreakdownItem,
  TimeSeriesPoint,
} from '../../types/telemetry';
import { Badge } from '../ui/Badge';
import { Card, CardHeader } from '../ui/Card';

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed ag-border px-4 text-center text-xs ag-text-muted">
      {message}
    </div>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: '#0b1628',
  border: '1px solid rgba(56,189,248,0.28)',
  borderRadius: '10px',
  fontSize: '12px',
  color: '#f1f5f9',
};

export function WaterLevelLineChart({
  data,
  sourceBadge = 'DEMO DATA',
}: {
  data: TimeSeriesPoint[];
  sourceBadge?: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Groundwater Level Trend"
        subtitle="Calculated as Reference Depth - HC-SR04 Distance (metres)"
        action={<Badge tone="demo">{sourceBadge}</Badge>}
      />
      {data.length === 0 ? (
        <ChartEmptyState message="No groundwater level readings available for this range." />
      ) : (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
              <XAxis dataKey="timestampLabel" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} unit=" m" domain={['auto', 'auto']} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="waterLevelM"
                name="Water Level (m)"
                stroke="#06b6d4"
                strokeWidth={2.4}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function FlowRateLineChart({
  data,
  sourceBadge = 'DEMO DATA',
}: {
  data: TimeSeriesPoint[];
  sourceBadge?: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Flow Rate & Extraction Velocity"
        subtitle="YF-S201 calibrated pulse flow (L/min)"
        action={<Badge tone="demo">{sourceBadge}</Badge>}
      />
      {data.length === 0 ? (
        <ChartEmptyState message="No flow-rate measurements recorded for this period." />
      ) : (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
              <XAxis dataKey="timestampLabel" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} unit=" L/m" />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="flowRateLpm"
                name="Flow Rate (L/min)"
                stroke="#14b8a6"
                strokeWidth={2.4}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function ExtractionAreaChart({
  data,
  sourceBadge = 'DEMO DATA',
}: {
  data: TimeSeriesPoint[];
  sourceBadge?: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Cumulative Extraction Profile"
        subtitle="Extracted groundwater volume over selected interval (litres)"
        action={<Badge tone="demo">{sourceBadge}</Badge>}
      />
      {data.length === 0 ? (
        <ChartEmptyState message="No extraction volume data found." />
      ) : (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <defs>
                <linearGradient id="agExtractionFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
              <XAxis dataKey="timestampLabel" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Area
                type="monotone"
                dataKey="extractionLitres"
                name="Extraction (L)"
                stroke="#38bdf8"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#agExtractionFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function PeriodComparisonBarChart({
  data,
  sourceBadge = 'DEMO DATA',
}: {
  data: PeriodComparisonPoint[];
  sourceBadge?: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Period Extraction Comparison"
        subtitle="Current period vs prior period extraction (litres)"
        action={<Badge tone="demo">{sourceBadge}</Badge>}
      />
      {data.length === 0 ? (
        <ChartEmptyState message="No comparison records available." />
      ) : (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
              <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="currentLitres" name="Current (L)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              <Bar dataKey="previousLitres" name="Previous (L)" fill="#64748b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function StressDistributionDonut({
  data,
  sourceBadge = 'DEMO DATA',
}: {
  data: StressBreakdownItem[];
  sourceBadge?: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Operational Stress Distribution"
        subtitle="Share of monitored intervals by rule-based indicator state"
        action={<Badge tone="demo">{sourceBadge}</Badge>}
      />
      {data.length === 0 ? (
        <ChartEmptyState message="No stress distribution intervals computed." />
      ) : (
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={88}
                paddingAngle={3}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
