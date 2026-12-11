export type OperatingMode = 'demo' | 'simulation' | 'hardware';

export type ConnectivityState =
  | 'online'
  | 'offline'
  | 'stale'
  | 'degraded'
  | 'unknown';

export type StressLevel = 'normal' | 'warning' | 'critical';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export type PumpMode = 'auto' | 'manual';

export type UserRole = 'administrator' | 'operator' | 'viewer';

export interface DataSourceMeta {
  mode: OperatingMode;
  label: 'DEMO DATA' | 'SIMULATED DATA' | 'LIVE HARDWARE DATA';
  verifiedConnection: boolean;
}

export interface MonitoringSite {
  id: string;
  code: string;
  name: string;
  facility: string;
  deviceId: string;
  referenceDepthM: number;
  dailyLimitLitres: number;
  warningLevelM: number;
  criticalLevelM: number;
  latitude: number | null;
  longitude: number | null;
  coordinatesConfigured: boolean;
  connectivity: ConnectivityState;
  lastUpdateIso: string;
}

export interface SensorReading {
  id: string;
  siteId: string;
  deviceId: string;
  sourceMode: OperatingMode;
  waterLevelM: number | null;
  sensorDistanceM: number | null;
  sensorDistanceCm?: number | null;
  startThresholdCm?: number | null;
  flowRateLpm: number | null;
  cumulativeExtractionLitres: number;
  pumpRunning: boolean;
  pumpMode: PumpMode;
  dryRunDetected: boolean;
  sensorValid: boolean;
  deviceTimestampIso: string;
  ingestedTimestampIso: string;
}

export interface KpiMetric {
  id: string;
  title: string;
  value: string;
  unit: string;
  timestampIso: string;
  status: 'normal' | 'warning' | 'critical' | 'info';
  trendDirection: 'up' | 'down' | 'flat';
  changeLabel: string;
  comparisonLabel: string;
  sourceLabel: 'DEMO DATA' | 'SIMULATED DATA' | 'LIVE HARDWARE DATA';
}

export interface TimeSeriesPoint {
  timestampLabel: string;
  isoTime: string;
  waterLevelM: number | null;
  flowRateLpm: number | null;
  extractionLitres: number;
  pumpRuntimeHours: number;
}

export interface PeriodComparisonPoint {
  period: string;
  currentLitres: number;
  previousLitres: number | null;
  targetLimitLitres: number;
}

export interface StressBreakdownItem {
  name: string;
  value: number;
  color: string;
}

export interface AlertRecord {
  id: string;
  incidentCode: string;
  siteId: string;
  siteName: string;
  deviceId: string;
  severity: AlertSeverity;
  status: AlertStatus;
  component: string;
  triggerType: string;
  description: string;
  measuredValue: string;
  thresholdValue: string;
  sourceMode: OperatingMode;
  createdAtIso: string;
  acknowledgedAtIso: string | null;
  acknowledgedBy: string | null;
  resolvedAtIso: string | null;
  channels: Array<'dashboard' | 'telegram' | 'sms' | 'voice' | 'email'>;
  notificationStatus: 'demo-simulated' | 'sent' | 'suppressed-cooldown' | 'failed';
  recommendedAction: string;
}

export interface ComponentHealthRecord {
  id: string;
  component: string;
  category: 'controller' | 'sensor' | 'actuator' | 'indicator' | 'connectivity';
  gpioOrBus: string;
  status: 'healthy' | 'warning' | 'fault' | 'offline' | 'unknown' | 'not-monitored';
  diagnosticBasis: 'telemetry-verified' | 'inferred-connectivity' | 'unmonitored-electrical';
  lastReadingOrAckIso: string | null;
  errorCount: number;
  message: string;
}

export interface PumpEventRecord {
  id: string;
  siteId: string;
  deviceId: string;
  action: 'PUMP_ON' | 'PUMP_OFF' | 'DRY_RUN_TRIP' | 'MODE_AUTO' | 'MODE_MANUAL';
  mode: PumpMode;
  actor: string;
  flowRateAtEventLpm: number | null;
  waterLevelAtEventM: number | null;
  interlockActive: boolean;
  timestampIso: string;
  notes: string;
}

export interface StressAssessment {
  classification: StressLevel;
  score: number;
  reasonSummary: string;
  factors: Array<{
    name: string;
    observed: string;
    threshold: string;
    triggered: boolean;
    note: string;
  }>;
  recommendedResponse: string;
  scientificDisclaimer: string;
}
