/**
 * AQUAGUARD 360 — Proposed Physical ESP32 Firmware Template
 * Developed by SilverEagles
 *
 * IMPORTANT PRE-HARDWARE SAFETY & VERIFICATION NOTES:
 * 1. GPIO Mapping preserves the documented circuit baseline. Inspect/verify
 *    your final circuit before flashing physical hardware:
 *    - OLED / DS3231 I2C: SDA=GPIO21, SCL=GPIO22
 *    - HC-SR04: TRIG=GPIO4, ECHO=GPIO5 (via 5V->3.3V divider)
 *    - YF-S201 Flow Signal: GPIO27 -> VERIFY 3.3V SAFE VOLTAGE DIVIDER
 *      (Do NOT use 10k/39k divider on 5V output; use e.g. 10k/20k or 10k/18k)
 *    - Potentiometer: GPIO34 | Manual Button: GPIO26 | Relay: GPIO25
 *    - Green LED: GPIO32 | Yellow LED: GPIO33 | Red LED: GPIO14 | Buzzer: GPIO13
 * 2. Verify RELAY_ACTIVE_LOW matches your relay module hardware.
 * 3. NEVER store Supabase service_role keys, Twilio tokens, or Telegram tokens here.
 *    Device authenticates strictly via scoped x-device-uid + x-device-token.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <Wire.h>

// ---- Preserved GPIO Pin Mapping ----
constexpr int PIN_TRIG = 4;
constexpr int PIN_ECHO = 5;
constexpr int PIN_FLOW = 27;
constexpr int PIN_POT = 34;
constexpr int PIN_BTN = 26;
constexpr int PIN_RELAY = 25;
constexpr int PIN_LED_GREEN = 32;
constexpr int PIN_LED_YELLOW = 33;
constexpr int PIN_LED_RED = 14;
constexpr int PIN_BUZZER = 13;

// ---- Configurable Hardware Calibration ----
constexpr bool RELAY_ACTIVE_LOW = true;       // Verify active-HIGH vs active-LOW
constexpr float REFERENCE_DEPTH_M = 30.0f;    // Documented borewell reference depth
constexpr float FLOW_CAL_FACTOR = 7.5f;       // Verify against YF-S201 calibration test
constexpr float CRITICAL_WATER_LEVEL_M = 10.0f;
constexpr float DRY_RUN_MIN_FLOW_LPM = 1.0f;
constexpr unsigned long DRY_RUN_GRACE_MS = 10000UL;

// ---- Provisioned at Flash Time (placeholders only) ----
const char* WIFI_SSID = "YOUR_FACILITY_WIFI";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL = "https://vmufggmhiiaerszquzmr.supabase.co/functions/v1/ingest-sensor-data";
const char* DEVICE_UID = "ESP32-FIELD-HW-01";
const char* DEVICE_TOKEN = "REPLACE_WITH_PROVISIONED_DEVICE_TOKEN";

volatile unsigned long pulseCount = 0;
unsigned long totalPulses = 0;
unsigned long lastSampleMs = 0;
unsigned long dryRunTimerStartMs = 0;

bool pumpRunning = false;
bool manualMode = false;
bool dryRunLatched = false;

struct BufferedReading {
  float distanceM;
  float flowRateLpm;
  float totalLitres;
  bool pumpOn;
  bool dryRun;
  unsigned long uptimeSec;
};

constexpr int BUFFER_CAP = 32;
BufferedReading ringBuffer[BUFFER_CAP];
int bufHead = 0;
int bufCount = 0;

void IRAM_ATTR onFlowPulse() {
  pulseCount++;
}

void setRelay(bool on) {
  pumpRunning = on;
  int level = RELAY_ACTIVE_LOW ? (on ? LOW : HIGH) : (on ? HIGH : LOW);
  digitalWrite(PIN_RELAY, level);
}

float readDistanceMetres() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long durationUs = pulseIn(PIN_ECHO, HIGH, 30000UL);
  if (durationUs <= 0) return -1.0f;
  return (durationUs * 0.0343f / 2.0f) / 100.0f;
}

void enqueueReading(const BufferedReading& item) {
  int idx = (bufHead + bufCount) % BUFFER_CAP;
  if (bufCount == BUFFER_CAP) {
    bufHead = (bufHead + 1) % BUFFER_CAP;
  } else {
    bufCount++;
  }
  ringBuffer[idx] = item;
}

bool postTelemetry(const BufferedReading& r) {
  if (WiFi.status() != WL_CONNECTED) return false;
  WiFiClientSecure client;
  // Production: embed Supabase root CA certificate via client.setCACert(ROOT_CA);
  HTTPClient http;
  if (!http.begin(client, INGEST_URL)) return false;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-uid", DEVICE_UID);
  http.addHeader("x-device-token", DEVICE_TOKEN);

  String payload = "{";
  payload += "\"device_uid\":\"" + String(DEVICE_UID) + "\",";
  payload += "\"source_mode\":\"hardware\",";
  payload += "\"sensor_distance_m\":" + String(r.distanceM, 3) + ",";
  payload += "\"flow_rate_lpm\":" + String(r.flowRateLpm, 3) + ",";
  payload += "\"cumulative_extraction_litres\":" + String(r.totalLitres, 3) + ",";
  payload += "\"pump_running\":" + String(r.pumpOn ? "true" : "false") + ",";
  payload += "\"pump_mode\":\"" + String(manualMode ? "manual" : "auto") + "\",";
  payload += "\"dry_run_detected\":" + String(r.dryRun ? "true" : "false") + ",";
  payload += "\"uptime_seconds\":" + String(r.uptimeSec);
  payload += "}";

  int code = http.POST(payload);
  http.end();
  return code >= 200 && code < 300;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_FLOW, INPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);
  pinMode(PIN_RELAY, OUTPUT);
  pinMode(PIN_LED_GREEN, OUTPUT);
  pinMode(PIN_LED_YELLOW, OUTPUT);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  setRelay(false);
  Wire.begin(21, 22);
  attachInterrupt(digitalPinToInterrupt(PIN_FLOW), onFlowPulse, RISING);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  lastSampleMs = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastSampleMs < 2000UL) return;

  noInterrupts();
  unsigned long pulses = pulseCount;
  pulseCount = 0;
  interrupts();

  float elapsedSec = (now - lastSampleMs) / 1000.0f;
  lastSampleMs = now;
  totalPulses += pulses;

  float freqHz = elapsedSec > 0 ? (pulses / elapsedSec) : 0.0f;
  float flowLpm = (freqHz * 60.0f) / FLOW_CAL_FACTOR;
  float totalLitres = totalPulses / FLOW_CAL_FACTOR;
  float distanceM = readDistanceMetres();
  float waterLevelM = (distanceM >= 0.0f) ? (REFERENCE_DEPTH_M - distanceM) : -1.0f;

  // Local autonomous safety logic (works even if Wi-Fi/cloud are down)
  bool lowWaterCritical = (waterLevelM >= 0.0f && waterLevelM <= CRITICAL_WATER_LEVEL_M);
  if (pumpRunning && flowLpm < DRY_RUN_MIN_FLOW_LPM) {
    if (dryRunTimerStartMs == 0) dryRunTimerStartMs = now;
    if (now - dryRunTimerStartMs >= DRY_RUN_GRACE_MS) {
      dryRunLatched = true;
      setRelay(false);
    }
  } else {
    dryRunTimerStartMs = 0;
  }

  if (lowWaterCritical || dryRunLatched) {
    setRelay(false);
  } else if (!manualMode) {
    int potRaw = analogRead(PIN_POT);
    float targetStartLevelM = 12.0f + (potRaw / 4095.0f) * 8.0f;
    if (waterLevelM > targetStartLevelM) setRelay(true);
  }

  // Honest LED indicators (Red stays lit while latched dry-run or critical alarm)
  digitalWrite(PIN_LED_GREEN, (!dryRunLatched && !lowWaterCritical) ? HIGH : LOW);
  digitalWrite(PIN_LED_YELLOW, (flowLpm >= DRY_RUN_MIN_FLOW_LPM) ? HIGH : LOW);
  digitalWrite(PIN_LED_RED, (dryRunLatched || lowWaterCritical) ? HIGH : LOW);
  digitalWrite(PIN_BUZZER, dryRunLatched ? HIGH : LOW);

  BufferedReading current{distanceM, flowLpm, totalLitres, pumpRunning, dryRunLatched, now / 1000UL};
  if (!postTelemetry(current)) {
    enqueueReading(current);
  } else {
    while (bufCount > 0) {
      if (!postTelemetry(ringBuffer[bufHead])) break;
      bufHead = (bufHead + 1) % BUFFER_CAP;
      bufCount--;
    }
  }
}
