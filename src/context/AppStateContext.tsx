import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEMO_ALERTS,
  DEMO_COMPONENT_HEALTH,
  DEMO_MONTHLY_COMPARISON,
  DEMO_PUMP_EVENTS,
  DEMO_READINGS,
  DEMO_SERIES_24H,
  DEMO_SITES,
} from '../data/demoData';
import { supabase } from '../services/supabase/client';
import { calculateWaterLevelM, type MokxiSerialFrame } from '../services/telemetry/telemetryValidator';
import {
  acknowledgeAlertCloud,
  fetchCloudSnapshot,
  resolveAlertCloud,
  updateSiteCoordinatesCloud,
  updateSiteThresholdsCloud,
} from '../services/supabase/dataService';
import type {
  AlertRecord,
  ComponentHealthRecord,
  MonitoringSite,
  OperatingMode,
  PeriodComparisonPoint,
  PumpEventRecord,
  PumpMode,
  SensorReading,
  TimeSeriesPoint,
  UserRole,
} from '../types/telemetry';
import { useAuth } from './AuthContext';

type ThemeMode = 'dark' | 'light';
export type CloudSyncStatus = 'demo-local' | 'auth-required' | 'connecting' | 'connected' | 'error';

interface AppStateContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  operatingMode: OperatingMode;
  setOperatingMode: (mode: OperatingMode) => void;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  setDemoRole: (role: UserRole) => void;
  cloudStatus: CloudSyncStatus;
  cloudError: string | null;
  lastCloudSyncIso: string | null;
  refreshCloud: () => Promise<void>;
  sites: MonitoringSite[];
  selectedSiteId: string;
  setSelectedSiteId: (id: string) => void;
  selectedSite: MonitoringSite;
  readings: Record<string, SensorReading>;
  currentReading: SensorReading;
  liveSeries: TimeSeriesPoint[];
  series24h: TimeSeriesPoint[];
  monthlyComparison: PeriodComparisonPoint[];
  alerts: AlertRecord[];
  componentHealth: ComponentHealthRecord[];
  pumpEvents: PumpEventRecord[];
  acknowledgeAlert: (alertId: string) => void;
  resolveAlert: (alertId: string) => void;
  toggleDemoPump: (siteId: string, nextRunning: boolean) => void;
  setDemoPumpMode: (siteId: string, mode: PumpMode) => void;
  updateSiteThresholds: (
    siteId: string,
    updates: Pick<MonitoringSite, 'dailyLimitLitres' | 'warningLevelM' | 'criticalLevelM' | 'referenceDepthM'>,
  ) => void;
  updateSiteCoordinates: (siteId: string, latitude: number | null, longitude: number | null) => void;
  ingestLocalMokxiFrame: (frame: MokxiSerialFrame) => void;
  localMokxiConnected: boolean;
}

const EMPTY_READING = (site: MonitoringSite, mode: OperatingMode): SensorReading => ({
  id: `empty-${site.id}`,
  siteId: site.id,
  deviceId: site.deviceId,
  sourceMode: mode,
  waterLevelM: null,
  sensorDistanceM: null,
  flowRateLpm: null,
  cumulativeExtractionLitres: 0,
  pumpRunning: false,
  pumpMode: 'auto',
  dryRunDetected: false,
  sensorValid: false,
  deviceTimestampIso: '',
  ingestedTimestampIso: '',
});

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [operatingMode, setOperatingMode] = useState<OperatingMode>('demo');
  const [demoRole, setDemoRole] = useState<UserRole>('administrator');

  const [demoSites, setDemoSites] = useState<MonitoringSite[]>(DEMO_SITES);
  const [demoReadings, setDemoReadings] = useState<Record<string, SensorReading>>(DEMO_READINGS);
  const [demoAlerts, setDemoAlerts] = useState<AlertRecord[]>(DEMO_ALERTS);
  const [demoPumpEvents, setDemoPumpEvents] = useState<PumpEventRecord[]>(DEMO_PUMP_EVENTS);

  const [cloudSites, setCloudSites] = useState<MonitoringSite[]>([]);
  const [cloudReadings, setCloudReadings] = useState<Record<string, SensorReading>>({});
  const [cloudSeries, setCloudSeries] = useState<Record<string, TimeSeriesPoint[]>>({});
  const [cloudAlerts, setCloudAlerts] = useState<AlertRecord[]>([]);
  const [cloudPumpEvents, setCloudPumpEvents] = useState<PumpEventRecord[]>([]);
  const [cloudHealth, setCloudHealth] = useState<ComponentHealthRecord[]>([]);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('demo-local');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastCloudSyncIso, setLastCloudSyncIso] = useState<string | null>(null);
  const [localMokxiReading, setLocalMokxiReading] = useState<SensorReading | null>(null);
  const [localMokxiSeries, setLocalMokxiSeries] = useState<TimeSeriesPoint[]>([]);

  const [selectedSiteId, setSelectedSiteId] = useState<string>(DEMO_SITES[0].id);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
  }, [theme]);

  const activeRole: UserRole =
    operatingMode !== 'demo' && user && profile ? profile.role : demoRole;

  const refreshCloud = useCallback(async () => {
    if (operatingMode === 'demo' || !supabase || !user) return;

    setCloudStatus('connecting');
    setCloudError(null);
    try {
      const snap = await fetchCloudSnapshot(operatingMode);
      setCloudSites(snap.sites);
      setCloudReadings(snap.readingsBySite);
      setCloudSeries(snap.seriesBySite);
      setCloudAlerts(snap.alerts);
      setCloudPumpEvents(snap.pumpEvents);
      setCloudHealth(snap.componentHealth);
      setCloudStatus('connected');
      setLastCloudSyncIso(new Date().toISOString());
    } catch (err) {
      setCloudStatus('error');
      setCloudError(err instanceof Error ? err.message : 'Failed to load Supabase telemetry.');
    }
  }, [operatingMode, user]);

  useEffect(() => {
    if (operatingMode === 'demo' || !supabase || !user) return;
    let cancelled = false;
    void fetchCloudSnapshot(operatingMode)
      .then((snap) => {
        if (cancelled) return;
        setCloudSites(snap.sites);
        setCloudReadings(snap.readingsBySite);
        setCloudSeries(snap.seriesBySite);
        setCloudAlerts(snap.alerts);
        setCloudPumpEvents(snap.pumpEvents);
        setCloudHealth(snap.componentHealth);
        setCloudStatus('connected');
        setCloudError(null);
        setLastCloudSyncIso(new Date().toISOString());
      })
      .catch((err) => {
        if (cancelled) return;
        setCloudStatus('error');
        setCloudError(err instanceof Error ? err.message : 'Failed to load Supabase telemetry.');
      });
    return () => {
      cancelled = true;
    };
  }, [operatingMode, user]);

  // Supabase Realtime subscriptions when authenticated in simulation/hardware mode
  useEffect(() => {
    if (operatingMode === 'demo' || !supabase || !user) return;

    const channel = supabase
      .channel(`aquaguard360-${operatingMode}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sensor_readings' }, () => {
        refreshCloud();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, () => {
        refreshCloud();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pump_events' }, () => {
        refreshCloud();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'devices' }, () => {
        refreshCloud();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'device_health' }, () => {
        refreshCloud();
      })
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [operatingMode, user, refreshCloud]);

  const effectiveCloudStatus: CloudSyncStatus =
    operatingMode === 'demo'
      ? 'demo-local'
      : !supabase || !user
        ? 'auth-required'
        : cloudStatus;

  const effectiveCloudError: string | null =
    operatingMode === 'demo'
      ? null
      : !supabase || !user
        ? 'Sign in with Supabase Auth to query live cloud telemetry (RLS protected).'
        : cloudError;

  const sites = useMemo(() => {
    if (operatingMode === 'demo') return demoSites;
    return user && cloudSites.length > 0 ? cloudSites : [];
  }, [operatingMode, demoSites, user, cloudSites]);

  const monthlyComparison = useMemo(
    () => (operatingMode === 'demo' ? DEMO_MONTHLY_COMPARISON : []),
    [operatingMode],
  );

  const selectedSite = useMemo(() => {
    if (sites.length > 0) {
      return sites.find((s) => s.id === selectedSiteId) ?? sites[0];
    }
    return DEMO_SITES[0];
  }, [sites, selectedSiteId]);

  const readings = operatingMode === 'demo' ? demoReadings : cloudReadings;

  const currentReading = useMemo(() => {
    if (operatingMode === 'demo') {
      return demoReadings[selectedSite.id] ?? DEMO_READINGS[DEMO_SITES[0].id];
    }
    if (operatingMode === 'simulation' && localMokxiReading) {
      return localMokxiReading;
    }
    return cloudReadings[selectedSite.id] ?? EMPTY_READING(selectedSite, operatingMode);
  }, [operatingMode, demoReadings, cloudReadings, selectedSite, localMokxiReading]);

  const liveSeries = useMemo(() => {
    if (operatingMode === 'demo') return DEMO_SERIES_24H;
    if (operatingMode === 'simulation' && localMokxiSeries.length > 0) {
      return localMokxiSeries;
    }
    return cloudSeries[selectedSite.id] ?? [];
  }, [operatingMode, cloudSeries, selectedSite, localMokxiSeries]);

  const alerts = operatingMode === 'demo' ? demoAlerts : cloudAlerts;
  const pumpEvents = operatingMode === 'demo' ? demoPumpEvents : cloudPumpEvents;
  const componentHealth =
    operatingMode === 'demo'
      ? DEMO_COMPONENT_HEALTH
      : cloudHealth.length > 0
        ? cloudHealth
        : DEMO_COMPONENT_HEALTH.map((c) => ({
            ...c,
            status: 'unknown' as const,
            lastReadingOrAckIso: null,
            message: 'Awaiting live heartbeat telemetry from device.',
          }));

  const acknowledgeAlert = (alertId: string) => {
    if (activeRole === 'viewer') return;
    if (operatingMode !== 'demo' && user) {
      acknowledgeAlertCloud(alertId, user.id).then(refreshCloud).catch((e) => setCloudError(e.message));
      return;
    }
    const nowIso = new Date().toISOString();
    setDemoAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId && a.status === 'active'
          ? { ...a, status: 'acknowledged', acknowledgedAtIso: nowIso, acknowledgedBy: `Demo (${activeRole})` }
          : a,
      ),
    );
  };

  const resolveAlert = (alertId: string) => {
    if (activeRole === 'viewer') return;
    if (operatingMode !== 'demo' && user) {
      resolveAlertCloud(alertId, user.id).then(refreshCloud).catch((e) => setCloudError(e.message));
      return;
    }
    const nowIso = new Date().toISOString();
    setDemoAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'resolved',
              acknowledgedAtIso: a.acknowledgedAtIso ?? nowIso,
              acknowledgedBy: a.acknowledgedBy ?? `Demo (${activeRole})`,
              resolvedAtIso: nowIso,
            }
          : a,
      ),
    );
  };

  const toggleDemoPump = (siteId: string, nextRunning: boolean) => {
    if (activeRole === 'viewer' || operatingMode !== 'demo') return;
    const nowIso = new Date().toISOString();
    const reading = demoReadings[siteId];
    if (!reading) return;
    if (nextRunning && reading.dryRunDetected) return;

    setDemoReadings((prev) => ({
      ...prev,
      [siteId]: {
        ...prev[siteId],
        pumpRunning: nextRunning,
        flowRateLpm: nextRunning ? 41.8 : 0.0,
        deviceTimestampIso: nowIso,
        ingestedTimestampIso: nowIso,
      },
    }));

    setDemoPumpEvents((prev) => [
      {
        id: `pe-demo-${Date.now()}`,
        siteId,
        deviceId: reading.deviceId,
        action: nextRunning ? 'PUMP_ON' : 'PUMP_OFF',
        mode: reading.pumpMode,
        actor: `Demo UI (${activeRole}) — Non-Hardware`,
        flowRateAtEventLpm: nextRunning ? 41.8 : 0.0,
        waterLevelAtEventM: reading.waterLevelM,
        interlockActive: true,
        timestampIso: nowIso,
        notes: 'Demo state transition only (no hardware command sent).',
      },
      ...prev,
    ]);
  };

  const setDemoPumpMode = (siteId: string, mode: PumpMode) => {
    if (activeRole === 'viewer' || operatingMode !== 'demo') return;
    const nowIso = new Date().toISOString();
    const reading = demoReadings[siteId];
    if (!reading) return;

    setDemoReadings((prev) => ({
      ...prev,
      [siteId]: {
        ...prev[siteId],
        pumpMode: mode,
        deviceTimestampIso: nowIso,
        ingestedTimestampIso: nowIso,
      },
    }));

    setDemoPumpEvents((prev) => [
      {
        id: `pe-mode-${Date.now()}`,
        siteId,
        deviceId: reading.deviceId,
        action: mode === 'auto' ? 'MODE_AUTO' : 'MODE_MANUAL',
        mode,
        actor: `Demo UI (${activeRole})`,
        flowRateAtEventLpm: reading.flowRateLpm,
        waterLevelAtEventM: reading.waterLevelM,
        interlockActive: true,
        timestampIso: nowIso,
        notes: `Demo mode switched to ${mode.toUpperCase()}.`,
      },
      ...prev,
    ]);
  };

  const updateSiteThresholds = (
    siteId: string,
    updates: Pick<MonitoringSite, 'dailyLimitLitres' | 'warningLevelM' | 'criticalLevelM' | 'referenceDepthM'>,
  ) => {
    if (activeRole !== 'administrator') return;
    if (operatingMode !== 'demo' && user) {
      updateSiteThresholdsCloud(siteId, updates).then(refreshCloud).catch((e) => setCloudError(e.message));
      return;
    }
    setDemoSites((prev) => prev.map((s) => (s.id === siteId ? { ...s, ...updates } : s)));
  };

  const updateSiteCoordinates = (siteId: string, latitude: number | null, longitude: number | null) => {
    if (activeRole !== 'administrator') return;
    if (operatingMode !== 'demo' && user) {
      updateSiteCoordinatesCloud(siteId, latitude, longitude)
        .then(refreshCloud)
        .catch((e) => setCloudError(e.message));
      return;
    }
    setDemoSites((prev) =>
      prev.map((s) =>
        s.id === siteId
          ? {
              ...s,
              latitude,
              longitude,
              coordinatesConfigured: latitude !== null && longitude !== null,
            }
          : s,
      ),
    );
  };

  const ingestLocalMokxiFrame = (frame: MokxiSerialFrame) => {
    if (!frame.complete) return;
    const nowIso = new Date().toISOString();
    const levelM = calculateWaterLevelM(selectedSite.referenceDepthM, frame.sensorDistanceM);
    const reading: SensorReading = {
      id: `mokxi-local-${Date.now()}`,
      siteId: selectedSite.id,
      deviceId: selectedSite.deviceId,
      sourceMode: 'simulation',
      waterLevelM: levelM,
      sensorDistanceM: frame.sensorDistanceM,
      sensorDistanceCm: frame.waterDistanceCm,
      startThresholdCm: frame.startThresholdCm,
      flowRateLpm: frame.flowRateLpm,
      cumulativeExtractionLitres: frame.totalWaterLitres ?? 0,
      pumpRunning: Boolean(frame.pumpRunning),
      pumpMode: frame.pumpMode ?? 'auto',
      dryRunDetected: Boolean(frame.dryRunAlarm),
      sensorValid: frame.waterDistanceCm !== null && frame.flowRateLpm !== null,
      deviceTimestampIso: nowIso,
      ingestedTimestampIso: nowIso,
    };
    setOperatingMode('simulation');
    setLocalMokxiReading(reading);
    setLocalMokxiSeries((prev) => [
      ...prev.slice(-47),
      {
        timestampLabel: new Date(nowIso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        isoTime: nowIso,
        waterLevelM: levelM,
        flowRateLpm: frame.flowRateLpm,
        extractionLitres: frame.totalWaterLitres ?? 0,
        pumpRuntimeHours: frame.pumpRunning ? 0.01 : 0,
      },
    ]);
  };

  return (
    <AppStateContext.Provider
      value={{
        theme,
        toggleTheme: () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark')),
        operatingMode,
        setOperatingMode,
        activeRole,
        setActiveRole: (role: UserRole) => {
          if (operatingMode === 'demo') setDemoRole(role);
        },
        setDemoRole,
        cloudStatus: effectiveCloudStatus,
        cloudError: effectiveCloudError,
        lastCloudSyncIso,
        refreshCloud,
        sites,
        selectedSiteId,
        setSelectedSiteId,
        selectedSite,
        readings,
        currentReading,
        liveSeries,
        series24h: liveSeries,
        monthlyComparison,
        alerts,
        componentHealth,
        pumpEvents,
        acknowledgeAlert,
        resolveAlert,
        toggleDemoPump,
        setDemoPumpMode,
        updateSiteThresholds,
        updateSiteCoordinates,
        ingestLocalMokxiFrame,
        localMokxiConnected: Boolean(localMokxiReading),
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
