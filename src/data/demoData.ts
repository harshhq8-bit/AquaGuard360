import type {
  AlertRecord,
  ComponentHealthRecord,
  MonitoringSite,
  PeriodComparisonPoint,
  PumpEventRecord,
  SensorReading,
  StressAssessment,
  StressBreakdownItem,
  TimeSeriesPoint,
} from '../types/telemetry';

/**
 * PHASE 1 DEMONSTRATION DATA
 * Clearly labeled as DEMO DATA until Mokxi telemetry (Phase 3) and Supabase
 * persistence (Phase 2) are connected and verified.
 */

export const DEMO_SITES: MonitoringSite[] = [
  {
    id: 'site-alpha-01',
    code: 'AG360-BH-01',
    name: 'Borewell Station Alpha (Demo)',
    facility: 'Industrial Plant — Extraction Zone A',
    deviceId: 'ESP32-AG360-DEMO-01',
    referenceDepthM: 25.0,
    dailyLimitLitres: 25000,
    warningLevelM: 12.0,
    criticalLevelM: 8.5,
    latitude: null,
    longitude: null,
    coordinatesConfigured: false,
    connectivity: 'online',
    lastUpdateIso: '2026-12-11T13:28:00.000Z',
  },
  {
    id: 'site-beta-02',
    code: 'AG360-BH-02',
    name: 'Borewell Station Beta (Demo)',
    facility: 'Industrial Plant — Cooling Reservoir B',
    deviceId: 'ESP32-AG360-DEMO-02',
    referenceDepthM: 30.0,
    dailyLimitLitres: 20000,
    warningLevelM: 14.0,
    criticalLevelM: 10.0,
    latitude: null,
    longitude: null,
    coordinatesConfigured: false,
    connectivity: 'stale',
    lastUpdateIso: '2026-12-11T12:40:00.000Z',
  },
];

export const DEMO_READINGS: Record<string, SensorReading> = {
  'site-alpha-01': {
    id: 'demo-read-001',
    siteId: 'site-alpha-01',
    deviceId: 'ESP32-AG360-DEMO-01',
    sourceMode: 'demo',
    waterLevelM: 15.8,
    sensorDistanceM: 9.2,
    sensorDistanceCm: 920.0,
    startThresholdCm: 47.68,
    flowRateLpm: 42.4,
    cumulativeExtractionLitres: 18420,
    pumpRunning: true,
    pumpMode: 'auto',
    dryRunDetected: false,
    sensorValid: true,
    deviceTimestampIso: '2026-12-11T13:27:55.000Z',
    ingestedTimestampIso: '2026-12-11T13:28:00.000Z',
  },
  'site-beta-02': {
    id: 'demo-read-002',
    siteId: 'site-beta-02',
    deviceId: 'ESP32-AG360-DEMO-02',
    sourceMode: 'demo',
    waterLevelM: 11.4,
    sensorDistanceM: 18.6,
    sensorDistanceCm: 1860.0,
    startThresholdCm: 52.0,
    flowRateLpm: 0.0,
    cumulativeExtractionLitres: 19650,
    pumpRunning: false,
    pumpMode: 'auto',
    dryRunDetected: true,
    sensorValid: true,
    deviceTimestampIso: '2026-12-11T12:39:48.000Z',
    ingestedTimestampIso: '2026-12-11T12:40:00.000Z',
  },
};

export const DEMO_SERIES_24H: TimeSeriesPoint[] = [
  { timestampLabel: '00:00', isoTime: '2026-12-11T00:00:00.000Z', waterLevelM: 17.4, flowRateLpm: 0.0, extractionLitres: 0, pumpRuntimeHours: 0.0 },
  { timestampLabel: '02:00', isoTime: '2026-12-11T02:00:00.000Z', waterLevelM: 17.5, flowRateLpm: 0.0, extractionLitres: 0, pumpRuntimeHours: 0.0 },
  { timestampLabel: '04:00', isoTime: '2026-12-11T04:00:00.000Z', waterLevelM: 17.6, flowRateLpm: 18.2, extractionLitres: 1120, pumpRuntimeHours: 0.6 },
  { timestampLabel: '06:00', isoTime: '2026-12-11T06:00:00.000Z', waterLevelM: 17.1, flowRateLpm: 38.5, extractionLitres: 3640, pumpRuntimeHours: 1.5 },
  { timestampLabel: '08:00', isoTime: '2026-12-11T08:00:00.000Z', waterLevelM: 16.5, flowRateLpm: 44.1, extractionLitres: 6920, pumpRuntimeHours: 2.7 },
  { timestampLabel: '10:00', isoTime: '2026-12-11T10:00:00.000Z', waterLevelM: 16.0, flowRateLpm: 45.8, extractionLitres: 10880, pumpRuntimeHours: 4.1 },
  { timestampLabel: '12:00', isoTime: '2026-12-11T12:00:00.000Z', waterLevelM: 15.6, flowRateLpm: 41.2, extractionLitres: 14750, pumpRuntimeHours: 5.5 },
  { timestampLabel: '14:00', isoTime: '2026-12-11T14:00:00.000Z', waterLevelM: 15.8, flowRateLpm: 42.4, extractionLitres: 18420, pumpRuntimeHours: 6.8 },
];

export const DEMO_SERIES_7D: TimeSeriesPoint[] = [
  { timestampLabel: 'Dec 05', isoTime: '2026-12-05T12:00:00.000Z', waterLevelM: 17.2, flowRateLpm: 39.4, extractionLitres: 16200, pumpRuntimeHours: 6.1 },
  { timestampLabel: 'Dec 06', isoTime: '2026-12-06T12:00:00.000Z', waterLevelM: 16.9, flowRateLpm: 40.8, extractionLitres: 17450, pumpRuntimeHours: 6.6 },
  { timestampLabel: 'Dec 07', isoTime: '2026-12-07T12:00:00.000Z', waterLevelM: 16.7, flowRateLpm: 41.5, extractionLitres: 18900, pumpRuntimeHours: 7.0 },
  { timestampLabel: 'Dec 08', isoTime: '2026-12-08T12:00:00.000Z', waterLevelM: 16.3, flowRateLpm: 43.2, extractionLitres: 20150, pumpRuntimeHours: 7.4 },
  { timestampLabel: 'Dec 09', isoTime: '2026-12-09T12:00:00.000Z', waterLevelM: 16.1, flowRateLpm: 42.9, extractionLitres: 19400, pumpRuntimeHours: 7.2 },
  { timestampLabel: 'Dec 10', isoTime: '2026-12-10T12:00:00.000Z', waterLevelM: 16.0, flowRateLpm: 41.7, extractionLitres: 17980, pumpRuntimeHours: 6.7 },
  { timestampLabel: 'Dec 11', isoTime: '2026-12-11T12:00:00.000Z', waterLevelM: 15.8, flowRateLpm: 42.4, extractionLitres: 18420, pumpRuntimeHours: 6.8 },
];

export const DEMO_SERIES_30D: TimeSeriesPoint[] = [
  { timestampLabel: 'Wk 1', isoTime: '2026-11-18T12:00:00.000Z', waterLevelM: 18.1, flowRateLpm: 37.5, extractionLitres: 112400, pumpRuntimeHours: 42.0 },
  { timestampLabel: 'Wk 2', isoTime: '2026-11-25T12:00:00.000Z', waterLevelM: 17.5, flowRateLpm: 39.8, extractionLitres: 121800, pumpRuntimeHours: 45.4 },
  { timestampLabel: 'Wk 3', isoTime: '2026-12-02T12:00:00.000Z', waterLevelM: 16.8, flowRateLpm: 41.2, extractionLitres: 129500, pumpRuntimeHours: 48.2 },
  { timestampLabel: 'Wk 4', isoTime: '2026-12-09T12:00:00.000Z', waterLevelM: 15.8, flowRateLpm: 42.1, extractionLitres: 128500, pumpRuntimeHours: 47.8 },
];

export const DEMO_MONTHLY_COMPARISON: PeriodComparisonPoint[] = [
  { period: 'Jul', currentLitres: 465000, previousLitres: 440000, targetLimitLitres: 600000 },
  { period: 'Aug', currentLitres: 482000, previousLitres: 455000, targetLimitLitres: 600000 },
  { period: 'Sep', currentLitres: 510000, previousLitres: 490000, targetLimitLitres: 600000 },
  { period: 'Oct', currentLitres: 534000, previousLitres: 505000, targetLimitLitres: 600000 },
  { period: 'Nov', currentLitres: 518000, previousLitres: 498000, targetLimitLitres: 600000 },
  { period: 'Dec', currentLitres: 492200, previousLitres: 512000, targetLimitLitres: 600000 },
];

export const DEMO_STRESS_BREAKDOWN: StressBreakdownItem[] = [
  { name: 'Normal Operation', value: 68, color: '#10b981' },
  { name: 'Warning / Elevated', value: 24, color: '#f59e0b' },
  { name: 'Critical Threshold', value: 8, color: '#ef4444' },
];

export const DEMO_ALERTS: AlertRecord[] = [
  {
    id: 'alt-demo-101',
    incidentCode: 'INC-2026-101',
    siteId: 'site-beta-02',
    siteName: 'Borewell Station Beta (Demo)',
    deviceId: 'ESP32-AG360-DEMO-02',
    severity: 'critical',
    status: 'active',
    component: 'YF-S201 Flow + Relay Interlock',
    triggerType: 'Pump Dry-Run Condition',
    description: 'Relay energized while YF-S201 measured 0.0 L/min beyond dry-run grace window.',
    measuredValue: '0.0 L/min',
    thresholdValue: '>= 5.0 L/min while pump ON',
    sourceMode: 'demo',
    createdAtIso: '2026-12-11T12:39:50.000Z',
    acknowledgedAtIso: null,
    acknowledgedBy: null,
    resolvedAtIso: null,
    channels: ['dashboard', 'telegram', 'sms', 'voice', 'email'],
    notificationStatus: 'demo-simulated',
    recommendedAction: 'Local ESP32 safety latch stopped pump. Inspect suction line & water column before reset.',
  },
  {
    id: 'alt-demo-102',
    incidentCode: 'INC-2026-102',
    siteId: 'site-beta-02',
    siteName: 'Borewell Station Beta (Demo)',
    deviceId: 'ESP32-AG360-DEMO-02',
    severity: 'warning',
    status: 'active',
    component: 'HC-SR04 Ultrasonic Sensor',
    triggerType: 'Groundwater Level Below Warning Threshold',
    description: 'Calculated water level dropped below configured warning depth of 14.0 m.',
    measuredValue: '11.4 m',
    thresholdValue: '14.0 m warning / 10.0 m critical',
    sourceMode: 'demo',
    createdAtIso: '2026-12-11T12:15:00.000Z',
    acknowledgedAtIso: null,
    acknowledgedBy: null,
    resolvedAtIso: null,
    channels: ['dashboard', 'telegram'],
    notificationStatus: 'demo-simulated',
    recommendedAction: 'Reduce extraction schedule to allow borewell water-column recovery.',
  },
  {
    id: 'alt-demo-103',
    incidentCode: 'INC-2026-103',
    siteId: 'site-alpha-01',
    siteName: 'Borewell Station Alpha (Demo)',
    deviceId: 'ESP32-AG360-DEMO-01',
    severity: 'warning',
    status: 'acknowledged',
    component: 'YF-S201 Flow Sensor',
    triggerType: 'Daily Extraction Approaching Permissible Limit',
    description: 'Cumulative daily extraction crossed 73% of configured 25,000 L/day target.',
    measuredValue: '18,420 L',
    thresholdValue: '25,000 L/day',
    sourceMode: 'demo',
    createdAtIso: '2026-12-11T11:42:00.000Z',
    acknowledgedAtIso: '2026-12-11T11:48:10.000Z',
    acknowledgedBy: 'Demo Operator',
    resolvedAtIso: null,
    channels: ['dashboard', 'telegram'],
    notificationStatus: 'demo-simulated',
    recommendedAction: 'Monitor afternoon pumping window and avoid non-essential extraction.',
  },
  {
    id: 'alt-demo-104',
    incidentCode: 'INC-2026-104',
    siteId: 'site-alpha-01',
    siteName: 'Borewell Station Alpha (Demo)',
    deviceId: 'ESP32-AG360-DEMO-01',
    severity: 'info',
    status: 'resolved',
    component: 'ESP32 Controller',
    triggerType: 'Telemetry Heartbeat Restored',
    description: 'Device resumed scheduled telemetry packet cadence after brief offline window.',
    measuredValue: '5 s interval',
    thresholdValue: '<= 30 s heartbeat',
    sourceMode: 'demo',
    createdAtIso: '2026-12-11T08:05:00.000Z',
    acknowledgedAtIso: '2026-12-11T08:06:00.000Z',
    acknowledgedBy: 'System Recovery Engine',
    resolvedAtIso: '2026-12-11T08:06:30.000Z',
    channels: ['dashboard'],
    notificationStatus: 'demo-simulated',
    recommendedAction: 'No action required.',
  },
];

export const DEMO_COMPONENT_HEALTH: ComponentHealthRecord[] = [
  {
    id: 'comp-esp32',
    component: 'ESP32 Main Controller',
    category: 'controller',
    gpioOrBus: 'MCU Core',
    status: 'unknown',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'Demo placeholder — Mokxi / physical ESP32 heartbeat not yet connected.',
  },
  {
    id: 'comp-hcsr04',
    component: 'HC-SR04 Ultrasonic Sensor',
    category: 'sensor',
    gpioOrBus: 'TRIG GPIO4 / ECHO GPIO5',
    status: 'healthy',
    diagnosticBasis: 'telemetry-verified',
    lastReadingOrAckIso: '2026-12-11T13:27:55.000Z',
    errorCount: 0,
    message: 'Demo distance reading within plausible range (9.2 m). Voltage divider check pending.',
  },
  {
    id: 'comp-yfs201',
    component: 'YF-S201 Water Flow Sensor',
    category: 'sensor',
    gpioOrBus: 'Signal GPIO27',
    status: 'warning',
    diagnosticBasis: 'telemetry-verified',
    lastReadingOrAckIso: '2026-12-11T13:27:55.000Z',
    errorCount: 1,
    message: 'Demo pulse telemetry active. Hardware 3.3V divider verification required before live use.',
  },
  {
    id: 'comp-ds3231',
    component: 'DS3231 Real-Time Clock',
    category: 'sensor',
    gpioOrBus: 'I2C SDA GPIO21 / SCL GPIO22',
    status: 'healthy',
    diagnosticBasis: 'telemetry-verified',
    lastReadingOrAckIso: '2026-12-11T13:27:55.000Z',
    errorCount: 0,
    message: 'Demo RTC timestamp synchronized with UTC reference.',
  },
  {
    id: 'comp-oled',
    component: 'SSD1306 OLED Display',
    category: 'indicator',
    gpioOrBus: 'I2C SDA GPIO21 / SCL GPIO22',
    status: 'unknown',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'I2C display presence is inferred only when firmware reports bus ACK.',
  },
  {
    id: 'comp-relay',
    component: 'Pump Relay Module',
    category: 'actuator',
    gpioOrBus: 'GPIO25',
    status: 'healthy',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: '2026-12-11T13:27:55.000Z',
    errorCount: 0,
    message: 'GPIO command state reported; physical electrical load/current is NOT monitored (no ACS712).',
  },
  {
    id: 'comp-motor',
    component: 'Pump / DC Motor Load',
    category: 'actuator',
    gpioOrBus: '12V Relay Output',
    status: 'not-monitored',
    diagnosticBasis: 'unmonitored-electrical',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'No current sensor (ACS712) in circuit — electrical health cannot be measured directly.',
  },
  {
    id: 'comp-leds-buzzer',
    component: 'Status LEDs (G/Y/R) & Buzzer',
    category: 'indicator',
    gpioOrBus: 'GPIO32 / GPIO33 / GPIO14 / GPIO13',
    status: 'unknown',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'Output state driven by local ESP32 firmware logic.',
  },
  {
    id: 'comp-supabase',
    component: 'Supabase Cloud Sync',
    category: 'connectivity',
    gpioOrBus: 'HTTPS / Realtime',
    status: 'offline',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'Phase 2 pending — Supabase credentials & MCP authentication required.',
  },
  {
    id: 'comp-mokxi',
    component: 'Mokxi Simulation Link',
    category: 'connectivity',
    gpioOrBus: 'Simulation Bridge',
    status: 'offline',
    diagnosticBasis: 'inferred-connectivity',
    lastReadingOrAckIso: null,
    errorCount: 0,
    message: 'Phase 3 pending — Mokxi circuit/firmware inspection required.',
  },
];

export const DEMO_PUMP_EVENTS: PumpEventRecord[] = [
  {
    id: 'pe-01',
    siteId: 'site-alpha-01',
    deviceId: 'ESP32-AG360-DEMO-01',
    action: 'PUMP_ON',
    mode: 'auto',
    actor: 'Local ESP32 Auto Controller',
    flowRateAtEventLpm: 42.4,
    waterLevelAtEventM: 15.8,
    interlockActive: true,
    timestampIso: '2026-12-11T10:15:00.000Z',
    notes: 'Automatic start within permissible water level & threshold.',
  },
  {
    id: 'pe-02',
    siteId: 'site-beta-02',
    deviceId: 'ESP32-AG360-DEMO-02',
    action: 'DRY_RUN_TRIP',
    mode: 'auto',
    actor: 'Local ESP32 Safety Latch',
    flowRateAtEventLpm: 0.0,
    waterLevelAtEventM: 11.4,
    interlockActive: true,
    timestampIso: '2026-12-11T12:39:50.000Z',
    notes: 'Dry-run interlock cut relay output after zero flow detection.',
  },
  {
    id: 'pe-03',
    siteId: 'site-alpha-01',
    deviceId: 'ESP32-AG360-DEMO-01',
    action: 'PUMP_OFF',
    mode: 'manual',
    actor: 'Demo Operator',
    flowRateAtEventLpm: 0.0,
    waterLevelAtEventM: 16.5,
    interlockActive: true,
    timestampIso: '2026-12-11T09:30:00.000Z',
    notes: 'Scheduled inspection pause.',
  },
];

export function evaluateDemoStress(
  site: MonitoringSite,
  reading: SensorReading,
): StressAssessment {
  const waterLevel = reading.waterLevelM ?? 0;
  const flowRate = reading.flowRateLpm ?? 0;
  const dailyPct = (reading.cumulativeExtractionLitres / site.dailyLimitLitres) * 100;

  const belowCritical = reading.waterLevelM !== null && waterLevel <= site.criticalLevelM;
  const belowWarning = reading.waterLevelM !== null && waterLevel <= site.warningLevelM;
  const overDailyLimit = reading.cumulativeExtractionLitres >= site.dailyLimitLitres;
  const highDailyUsage = dailyPct >= 75;
  const highFlow = flowRate > 55;

  let score = 18;
  if (belowCritical) score += 45;
  else if (belowWarning) score += 25;
  if (overDailyLimit) score += 30;
  else if (highDailyUsage) score += 18;
  if (highFlow) score += 15;
  if (reading.dryRunDetected) score += 30;

  score = Math.min(100, score);

  const classification =
    belowCritical || overDailyLimit || reading.dryRunDetected || score >= 70
      ? 'critical'
      : belowWarning || highDailyUsage || highFlow || score >= 40
        ? 'warning'
        : 'normal';

  const factors = [
    {
      name: 'Calculated Water Level (HC-SR04)',
      observed: reading.waterLevelM !== null ? `${reading.waterLevelM.toFixed(1)} m` : 'Missing',
      threshold: `Warn <= ${site.warningLevelM} m | Crit <= ${site.criticalLevelM} m`,
      triggered: belowWarning || belowCritical,
      note: 'Derived as Reference Depth - Measured Distance.',
    },
    {
      name: 'Daily Cumulative Extraction',
      observed: `${reading.cumulativeExtractionLitres.toLocaleString()} L (${dailyPct.toFixed(1)}%)`,
      threshold: `${site.dailyLimitLitres.toLocaleString()} L/day`,
      triggered: highDailyUsage || overDailyLimit,
      note: 'Measured from YF-S201 calibrated pulse totals.',
    },
    {
      name: 'Instantaneous Extraction Flow Rate',
      observed: reading.flowRateLpm !== null ? `${reading.flowRateLpm.toFixed(1)} L/min` : 'Missing',
      threshold: '<= 55.0 L/min normal ceiling',
      triggered: highFlow,
      note: 'High sustained flow increases drawdown.',
    },
    {
      name: 'Pump Dry-Run Interlock State',
      observed: reading.dryRunDetected ? 'DRY-RUN DETECTED' : 'Clear',
      threshold: 'Zero dry-run events',
      triggered: reading.dryRunDetected,
      note: 'Relay ON with zero flow triggers local shutdown.',
    },
  ];

  const triggeredNames = factors.filter((f) => f.triggered).map((f) => f.name);
  const reasonSummary =
    triggeredNames.length > 0
      ? `Rule flags active: ${triggeredNames.join(', ')}.`
      : 'All monitored operational indicators are within configured thresholds.';

  const recommendedResponse =
    classification === 'critical'
      ? 'Halt non-essential pumping, verify local ESP32 interlock, and inspect borewell water column recovery.'
      : classification === 'warning'
        ? 'Throttle extraction duty cycle and monitor water-level recovery over the next 2 hours.'
        : 'Continue routine scheduled monitoring.';

  return {
    classification,
    score,
    reasonSummary,
    factors,
    recommendedResponse,
    scientificDisclaimer:
      'Operational warning indicator only: rule-based thresholds on single-borewell sensor data do not constitute scientific proof of regional aquifer depletion.',
  };
}
