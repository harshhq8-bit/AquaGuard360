import { Activity, Clock, Droplets, Gauge, PlugZap, ShieldAlert, SlidersHorizontal, Terminal } from 'lucide-react';
import { useState } from 'react';
import { FlowRateLineChart, WaterLevelLineChart } from '../../components/charts/TelemetryCharts';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { useAppState } from '../../context/AppStateContext';
import { formatLocalDateTime, formatNumber } from '../../lib/utils';
import { parseMokxiSerialBlock, parseMokxiSerialStream } from '../../services/telemetry/telemetryValidator';

export function LiveMonitoringPage() {
  const {
    selectedSite,
    currentReading,
    liveSeries,
    operatingMode,
    cloudStatus,
    ingestLocalMokxiFrame,
    localMokxiConnected,
  } = useAppState();

  const [serialInput, setSerialInput] = useState('');
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const [webSerialBusy, setWebSerialBusy] = useState(false);

  const isStale =
    (selectedSite.connectivity !== 'online' && !localMokxiConnected) ||
    (operatingMode !== 'demo' && cloudStatus !== 'connected' && !localMokxiConnected);

  const sourceBadge =
    operatingMode === 'demo'
      ? 'DEMO DATA'
      : operatingMode === 'simulation'
        ? localMokxiConnected
          ? 'MOKXI SERIAL SIMULATED'
          : 'SIMULATED DATA'
        : 'LIVE HARDWARE DATA';

  const handleParseMokxiPaste = () => {
    const frames = parseMokxiSerialStream(serialInput);
    const target = frames.length > 0 ? frames[frames.length - 1] : parseMokxiSerialBlock(serialInput);
    if (!target.complete) {
      setParseStatus(`Incomplete Mokxi block: ${target.errors.join(' ')}`);
      return;
    }
    ingestLocalMokxiFrame(target);
    setParseStatus(
      `Parsed Mokxi serial frame: Distance ${target.waterDistanceCm ?? 'Timeout (-1)'} cm, Threshold ${target.startThresholdCm} cm, Pump ${target.pumpRunning ? 'ON' : 'OFF'} (${target.pumpMode?.toUpperCase()}).`,
    );
  };

  const handleWebSerialConnect = async () => {
    const navSerial = (navigator as unknown as {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          readable?: ReadableStream<Uint8Array>;
        }>;
      };
    }).serial;

    if (!navSerial) {
      setParseStatus(
        'Web Serial API is unavailable in this browser. Use bridge/mokxi_serial_bridge.mjs or paste Mokxi serial output below.',
      );
      return;
    }

    setWebSerialBusy(true);
    setParseStatus('Select ESP32 / serial port at 115200 baud...');
    try {
      const port = await navSerial.requestPort();
      await port.open({ baudRate: 115200 });
      if (!port.readable) {
        setParseStatus('Serial port opened but stream is not readable.');
        return;
      }
      const reader = port.readable.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      setParseStatus('Connected to serial port (115200 baud). Waiting for --- GROUNDWATER SYSTEM --- frames...');
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = parseMokxiSerialStream(buffer);
        if (frames.length > 0) {
          const latest = frames[frames.length - 1];
          if (latest.complete) ingestLocalMokxiFrame(latest);
          const lastDelim = buffer.lastIndexOf('--------------------------');
          if (lastDelim >= 0) buffer = buffer.slice(lastDelim + 26);
        }
      }
    } catch (err) {
      setParseStatus(err instanceof Error ? err.message : 'Serial connection closed.');
    } finally {
      setWebSerialBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Telemetry Stream & Freshness Inspector"
          subtitle={`Station ${selectedSite.code} • Device ${selectedSite.deviceId}`}
          action={
            <Badge tone={isStale ? 'warning' : 'normal'}>
              {operatingMode === 'demo'
                ? selectedSite.connectivity === 'stale'
                  ? 'DEMO STALE TELEMETRY'
                  : 'DEMO STREAM READY'
                : localMokxiConnected
                  ? 'MOKXI SERIAL STREAM'
                  : cloudStatus === 'connected'
                    ? `CLOUD ${selectedSite.connectivity.toUpperCase()}`
                    : 'DISCONNECTED'}
            </Badge>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="ag-card-subtle rounded-lg p-3.5 space-y-1">
            <span className="ag-text-muted flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-cyan-400" /> Water Distance & Level
            </span>
            <p className="text-xl font-bold">
              {currentReading.sensorDistanceCm !== null && currentReading.sensorDistanceCm !== undefined
                ? `${formatNumber(currentReading.sensorDistanceCm, 2)} cm`
                : 'Unavailable'}
            </p>
            <p className="ag-text-muted">
              Water Level: {formatNumber(currentReading.waterLevelM, 2)} m (Ref {selectedSite.referenceDepthM} m)
            </p>
          </div>

          <div className="ag-card-subtle rounded-lg p-3.5 space-y-1">
            <span className="ag-text-muted flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" /> Start Threshold (Potentiometer)
            </span>
            <p className="text-xl font-bold">
              {currentReading.startThresholdCm !== null && currentReading.startThresholdCm !== undefined
                ? `${formatNumber(currentReading.startThresholdCm, 2)} cm`
                : 'N/A'}
            </p>
            <p className="ag-text-muted">GPIO34 configured threshold (20–80 cm)</p>
          </div>

          <div className="ag-card-subtle rounded-lg p-3.5 space-y-1">
            <span className="ag-text-muted flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-teal-400" /> Flow Rate & Total Water
            </span>
            <p className="text-xl font-bold">
              {formatNumber(currentReading.flowRateLpm, 2)} L/min
            </p>
            <p className="ag-text-muted">
              Total Water: {formatNumber(currentReading.cumulativeExtractionLitres, 2)} Litres
            </p>
          </div>

          <div className="ag-card-subtle rounded-lg p-3.5 space-y-1">
            <span className="ag-text-muted flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" /> Pump, Mode & Dry-Run
            </span>
            <p className="text-xl font-bold">
              {currentReading.pumpRunning ? 'ON' : 'OFF'} ({currentReading.pumpMode.toUpperCase()})
            </p>
            <p className={currentReading.dryRunDetected ? 'text-rose-400 font-semibold' : 'ag-text-muted'}>
              Dry Run Alarm: {currentReading.dryRunDetected ? 'YES' : 'NO'}
            </p>
          </div>
        </div>

        <div className="mt-3 ag-card-subtle rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="ag-text-muted flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            Device TS: <strong className="text-[var(--ag-text)]">{formatLocalDateTime(currentReading.deviceTimestampIso)}</strong>
          </span>
          <span className="ag-text-muted">
            Cloud Ingested TS: <strong className="text-[var(--ag-text)]">{formatLocalDateTime(currentReading.ingestedTimestampIso)}</strong>
          </span>
        </div>

        {!currentReading.sensorValid ? (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 flex items-center gap-2 text-xs text-rose-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            Missing or invalid sensor telemetry — readings are never substituted with zero.
          </div>
        ) : null}
      </Card>

      {/* Mokxi Serial Monitor & Web Serial Bridge Ingestion */}
      <Card>
        <CardHeader
          title="Mokxi Serial Telemetry Connector"
          subtitle="Compatible with sketch.ino --- GROUNDWATER SYSTEM --- serial output (or pipe to bridge/mokxi_serial_bridge.mjs)"
          action={<Badge tone="info"><Terminal className="w-3 h-3" /> SERIAL BRIDGE</Badge>}
        />
        <div className="space-y-3 text-xs">
          <textarea
            rows={5}
            value={serialInput}
            onChange={(e) => setSerialInput(e.target.value)}
            placeholder={`Paste actual Mokxi Serial Monitor output here:\n--- GROUNDWATER SYSTEM ---\nWater Distance: 100.41\nStart Threshold: 47.68 cm\nFlow Rate: 0.00 L/min\nTotal Water: 0.00 Litres\nPump: ON\nMode: AUTO\nDry Run Alarm: NO\n--------------------------`}
            className="w-full rounded-lg border ag-border bg-transparent px-3 py-2 font-mono text-[11px]"
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleParseMokxiPaste}
              disabled={!serialInput.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Parse & Display Mokxi Block
            </button>
            <button
              type="button"
              onClick={() => void handleWebSerialConnect()}
              disabled={webSerialBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border ag-border hover:bg-slate-500/10 cursor-pointer"
            >
              <PlugZap className="w-3.5 h-3.5 text-teal-400" />
              {webSerialBusy ? 'Reading Serial...' : 'Connect USB Serial (115200)'}
            </button>
          </div>
          {parseStatus ? <p className="text-cyan-300">{parseStatus}</p> : null}
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <WaterLevelLineChart data={liveSeries} sourceBadge={sourceBadge} />
        <FlowRateLineChart data={liveSeries} sourceBadge={sourceBadge} />
      </div>
    </div>
  );
}
