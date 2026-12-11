import { AlertTriangle, Cpu, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { DOCUMENTED_HARDWARE_PINS } from '../../config/constants';
import { useAppState } from '../../context/AppStateContext';
import { formatLocalDateTime } from '../../lib/utils';

const STATUS_TONE: Record<string, BadgeTone> = {
  healthy: 'normal',
  warning: 'warning',
  fault: 'critical',
  offline: 'critical',
  unknown: 'neutral',
  'not-monitored': 'info',
};

const MOKXI_AUDIT_FINDINGS = [
  {
    title: 'YF-S201 Voltage Divider Hazard (GPIO 27)',
    severity: 'critical' as const,
    detail:
      'Circuit uses rFlowSeries=10kΩ + rFlowShunt=39kΩ on 5V sensor output, yielding ~3.98V on ESP32 GPIO27 (exceeds 3.3V safe GPIO rating). Also omitted in ngspice export because Wokwi part lacks SPICE model. Correct divider before physical hardware operation.',
  },
  {
    title: 'Relay Polarity Mismatch (GPIO 25)',
    severity: 'critical' as const,
    detail:
      'Circuit pumpRelay prop is trigger="high" (active-HIGH), whereas sketch.ino writes digitalWrite(RELAY, pumpState ? LOW : HIGH) (active-LOW). Verify physical relay module polarity before energizing 12V pump.',
  },
  {
    title: 'Dry-Run Alarm Auto-Clear Bug (sketch.ino)',
    severity: 'warning' as const,
    detail:
      'sketch.ino loop() resets dryRunAlarm = false whenever !pumpState, clearing dry-run lockout immediately after pump shutdown. Latch recovery should require manual operator reset.',
  },
  {
    title: 'HC-SR04 ECHO Divider & Common Ground',
    severity: 'normal' as const,
    detail:
      'rEchoSeries=1kΩ + rEchoShunt=2kΩ divides 5V ECHO to 3.33V on GPIO5. LM2596 IN-/OUT-, 12V supply V-, and ESP32 GND share a common ground rail.',
  },
  {
    title: 'Flyback Diode & Unconnected LED',
    severity: 'warning' as const,
    detail:
      'motorDiode is wired in reverse across pumpMotor (good polarity), but .cir lists D_1N4148 small-signal diode rather than a power rectifier (e.g., 1N4007). Component led1 (red) has 0 wires connected.',
  },
];

export function DeviceHealthPage() {
  const { componentHealth, operatingMode } = useAppState();

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Component Diagnostics & Telemetry Freshness"
          subtitle="Distinguishes sensor-verified telemetry from inferred connectivity and unmonitored electrical loads"
          action={<Badge tone="demo">{operatingMode === 'demo' ? 'DEMO DIAGNOSTICS' : operatingMode.toUpperCase()}</Badge>}
        />
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs flex items-start gap-2.5 mb-4 text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Hardware Honesty Notice:</strong> The Mokxi circuit does not include an ACS712 current sensor; motor electrical load/current is marked <em>Not Monitored</em>. Simulation inspection does NOT authorize physical pump operation without fixing the electrical/firmware issues below.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {componentHealth.map((item) => (
            <div key={item.id} className="ag-card-subtle rounded-lg p-3.5 text-xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                    {item.component}
                  </p>
                  <p className="ag-text-muted text-[11px]">{item.gpioOrBus}</p>
                </div>
                <Badge tone={STATUS_TONE[item.status] ?? 'neutral'}>{item.status}</Badge>
              </div>
              <p className="ag-text-muted leading-relaxed">{item.message}</p>
              <div className="flex flex-wrap justify-between gap-2 pt-1 border-t ag-border text-[11px] ag-text-muted">
                <span>Basis: {item.diagnosticBasis}</span>
                <span>
                  Last Ack: {item.lastReadingOrAckIso ? formatLocalDateTime(item.lastReadingOrAckIso) : 'None'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Mokxi Circuit & Firmware Verification Audit"
          subtitle="Inspected directly from Imported from Wokwi.mokxi (1).json, .cir, and sketch.ino (preserved unmodified)"
          action={<Badge tone="warning"><ShieldAlert className="w-3 h-3" /> VERIFIED AUDIT</Badge>}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {MOKXI_AUDIT_FINDINGS.map((finding) => (
            <div key={finding.title} className="ag-card-subtle rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm">{finding.title}</strong>
                <Badge tone={finding.severity}>{finding.severity}</Badge>
              </div>
              <p className="ag-text-muted leading-relaxed">{finding.detail}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Preserved Baseline GPIO & Bus Mapping"
          subtitle="Verified against Imported from Wokwi.mokxi (1).json"
          action={<Badge tone="normal"><ShieldCheck className="w-3 h-3" /> 100% MATCHED</Badge>}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[520px]">
            <thead>
              <tr className="border-b ag-border ag-text-muted uppercase text-[11px]">
                <th className="py-2 pr-3">Component</th>
                <th className="py-2 pr-3">ESP32 Pin / Bus</th>
                <th className="py-2">Verification Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y ag-border">
              {DOCUMENTED_HARDWARE_PINS.map((pin) => (
                <tr key={pin.component}>
                  <td className="py-2 pr-3 font-medium">{pin.component}</td>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{pin.pin}</td>
                  <td className="py-2 ag-text-muted">{pin.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
