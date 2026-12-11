import { Cpu, Database, Layers, ShieldCheck } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { BRAND, DOCUMENTED_HARDWARE_PINS } from '../../config/constants';

export function AboutPage() {
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title={`About ${BRAND.name}`}
          subtitle={BRAND.subtitle}
          action={<Badge tone="info">{BRAND.footerText}</Badge>}
        />
        <div className="space-y-4 text-xs sm:text-sm leading-relaxed ag-text-muted">
          <p className="text-[var(--ag-text)] font-medium">
            AQUAGUARD 360 is an intelligent industrial groundwater extraction and stress monitoring system designed to monitor water levels, track extraction, identify abnormal operating conditions and support responsible groundwater management.
          </p>
          <p>
            By integrating IoT sensing (HC-SR04 ultrasonic water-surface distance, YF-S201 calibrated water flow pulses, DS3231 RTC), local ESP32 pump safety interlocks, real-time cloud synchronization on Supabase, and multi-channel incident alerts (Twilio SMS/Voice, Email, Telegram), the platform ensures transparent extraction tracking while keeping emergency pump protection autonomous at the edge.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <Card>
          <p className="font-semibold text-sm flex items-center gap-2 mb-2">
            <Cpu className="w-4 h-4 text-cyan-400" /> Edge & Simulation Layer
          </p>
          <p className="ag-text-muted leading-relaxed">
            Supports dual operating modes: Mokxi Simulation Mode for rapid verification and Physical ESP32 Hardware Mode with local dry-run safety latching, relay control, OLED status, and indicator LEDs/buzzer.
          </p>
        </Card>
        <Card>
          <p className="font-semibold text-sm flex items-center gap-2 mb-2">
            <Database className="w-4 h-4 text-teal-400" /> Cloud & Realtime Layer
          </p>
          <p className="ag-text-muted leading-relaxed">
            Built on Supabase PostgreSQL, Row Level Security (RLS), Supabase Auth, Realtime subscriptions, and Edge Functions for validated telemetry ingestion and deduplicated alert dispatch.
          </p>
        </Card>
        <Card>
          <p className="font-semibold text-sm flex items-center gap-2 mb-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Limitations & Safety
          </p>
          <p className="ag-text-muted leading-relaxed">
            Rule-based operational stress indicators highlight abnormal drawdown and extraction rates, not regional aquifer depletion proof. Electrical current is unmonitored without an ACS712 sensor.
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="System Hardware Architecture"
          subtitle="Core components mapped to ESP32 controller"
          action={<Badge tone="neutral"><Layers className="w-3 h-3" /> {DOCUMENTED_HARDWARE_PINS.length} BUS/PIN LINES</Badge>}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {DOCUMENTED_HARDWARE_PINS.map((item) => (
            <div key={item.component} className="ag-card-subtle rounded-lg p-3">
              <p className="font-semibold">{item.component}</p>
              <p className="font-mono text-cyan-300 mt-0.5">{item.pin}</p>
              <p className="ag-text-muted text-[11px] mt-1">{item.notes}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
