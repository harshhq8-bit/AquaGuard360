/*
 * AQUAGUARD 360 — ESP32 Reference Firmware (Pending Mokxi Export Verification)
 * Developed by SilverEagles
 *
 * IMPORTANT ELECTRICAL & FIRMWARE VERIFICATION BEFORE HARDWARE FLASHING:
 * 1. Preserves documented GPIO mapping:
 *    - OLED / DS3231 I2C: SDA=GPIO21, SCL=GPIO22
 *    - HC-SR04: TRIG=GPIO4, ECHO=GPIO5 (5V -> 3.3V divider required)
 *    - YF-S201 Flow: Signal=GPIO27 (VERIFY 3.3V-safe divider e.g. 10k/20k; do NOT use 10k/39k which yields ~4V!)
 *    - Potentiometer (pump threshold): GPIO34
 *    - Manual Pushbutton: GPIO26
 *    - Relay Control: GPIO25 (Verify active-HIGH vs active-LOW module jumper/wiring!)
 *    - LEDs: Green=GPIO32, Yellow=GPIO33, Red=GPIO14
 *    - Buzzer: GPIO13
 * 2. Local Safety Priority:
 *    - Dry-run protection and critical water-level shutdown run autonomously on ESP32
 *      even when Wi-Fi or Supabase cloud is disconnected.
 * 3. Security:
 *    - NEVER place SUPABASE_SERVICE_ROLE_KEY or Twilio/Telegram secrets in firmware.
 *    - Authenticate only with scoped DEVICE_UID + DEVICE_TOKEN over HTTPS.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>

// --- Preserved GPIO Mapping ---
#define PIN_TRIG      4
#define PIN_ECHO      5
#define PIN_FLOW      27
#define PIN_POT       34
#define PIN_BTN       26
#define PIN_RELAY     25
#define PIN_LED_GREEN 32
#define PIN_LED_YELLOW 33
#define PIN_LED_RED   14
#define PIN_BUZZER    13

// --- Relay Polarity (Verify against physical relay board before deploying) ---
constexpr bool RELAY_ACTIVE_HIGH = true;

// --- Calibration Constants (Verify against physical YF-S201 & borewell depth) ---
constexpr float FLOW_CALIBRATION_FACTOR = 7.5f;   // Hz per L/min -> pulses/L = factor * 60? Verify empirically
constexpr float REFERENCE_DEPTH_M       = 25.0f;  // Distance from HC-SR04 to borewell datum
constexpr float CRITICAL_WATER_LEVEL_M  = 8.5f;
constexpr float DRY_RUN_MIN_FLOW_LPM    = 2.0f;
constexpr unsigned long DRY_RUN_GRACE_MS = 8000UL;

// --- Scoped Device Credentials (Populate via secure provisioning, never commit secrets) ---
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASS     = "YOUR_WIFI_PASSWORD";
const char* INGEST_URL    = "https://vmufggmhiiaerszquzmr.supabase.co/functions/v1/ingest-sensor-data";
const char* DEVICE_UID    = "ESP32-FIELD-HW-01";
const char* DEVICE_TOKEN  = "REPLACE_WITH_SCOPED_DEVICE_TOKEN";

volatile unsigned long flowPulseCount = 0;
unsigned long totalPulses = 0;
bool pumpRunning = false;
bool manualMode = false;
bool dryRunLatched = false;
unsigned long pumpStartMs = 0;
unsigned long lastTelemetryMs = 0;

void IRAM_ATTR onFlowPulse() {
  flowPulseCount++;
}

void setRelay(bool turnOn) {
  pumpRunning = turnOn;
  bool level = RELAY_ACTIVE_HIGH ? turnOn : !turnOn;
  digitalWrite(PIN_RELAY, level ? HIGH : LOW);
  if (turnOn) {
    pumpStartMs = millis();
  }
}

float measureDistanceMetres() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  unsigned long durationUs = pulseIn(PIN_ECHO, HIGH, 30000UL);
  if (durationUs == 0) return -1.0f; // Invalid / timeout — never zero-fill!
  float distanceCm = (durationUs * 0.0343f) / 2.0f;
  return distanceCm / 100.0f;
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);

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
  attachInterrupt(digitalPinToInterrupt(PIN_FLOW), onFlowPulse, RISING);

  WiFi.begin(WIFI_SSID, WIFI_PASS);
}

void loop() {
  unsigned long now = millis();
  if (now - lastTelemetryMs < 5000UL) {
    return;
  }
  float elapsedSec = (now - lastTelemetryMs) / 1000.0f;
  lastTelemetryMs = now;

  noInterrupts();
  unsigned long pulses = flowPulseCount;
  flowPulseCount = 0;
  interrupts();

  totalPulses += pulses;
  float pulseHz = elapsedSec > 0 ? (pulses / elapsedSec) : 0.0f;
  float flowRateLpm = (pulseHz * 60.0f) / (FLOW_CALIBRATION_FACTOR * 60.0f / 7.5f); // Calibrated L/min
  float totalLitres = totalPulses / (FLOW_CALIBRATION_FACTOR * 60.0f);

  float distanceM = measureDistanceMetres();
  bool sensorValid = distanceM >= 0.0f;
  float waterLevelM = sensorValid ? max(0.0f, REFERENCE_DEPTH_M - distanceM) : -1.0f;

  // --- Local Autonomous Safety Logic (Never depends on cloud) ---
  if (sensorValid && waterLevelM <= CRITICAL_WATER_LEVEL_M && pumpRunning) {
    setRelay(false);
  }

  if (pumpRunning && (now - pumpStartMs) >= DRY_RUN_GRACE_MS && flowRateLpm < DRY_RUN_MIN_FLOW_LPM) {
    dryRunLatched = true;
    setRelay(false);
  }

  // LED & Buzzer Status
  digitalWrite(PIN_LED_GREEN, (!dryRunLatched && sensorValid) ? HIGH : LOW);
  digitalWrite(PIN_LED_YELLOW, (flowRateLpm > 0.5f) ? HIGH : LOW);
  digitalWrite(PIN_LED_RED, (dryRunLatched || !sensorValid) ? HIGH : LOW);
  digitalWrite(PIN_BUZZER, dryRunLatched ? HIGH : LOW);

  // Serial Telemetry Output (Compatible with mokxi-serial-bridge.mjs)
  String json = "{";
  json += "\"device_uid\":\"" + String(DEVICE_UID) + "\",";
  json += "\"source_mode\":\"hardware\",";
  if (sensorValid) {
    json += "\"sensor_distance_m\":" + String(distanceM, 3) + ",";
  } else {
    json += "\"sensor_distance_m\":null,";
  }
  json += "\"flow_rate_lpm\":" + String(flowRateLpm, 3) + ",";
  json += "\"cumulative_extraction_litres\":" + String(totalLitres, 3) + ",";
  json += "\"pump_running\":" + String(pumpRunning ? "true" : "false") + ",";
  json += "\"pump_mode\":\"" + String(manualMode ? "manual" : "auto") + "\",";
  json += "\"dry_run_detected\":" + String(dryRunLatched ? "true" : "false");
  json += "}";
  Serial.println(json);

  // Cloud Sync over HTTPS when Wi-Fi is connected
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(INGEST_URL);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-device-uid", DEVICE_UID);
    http.addHeader("x-device-token", DEVICE_TOKEN);
    http.POST(json);
    http.end();
  }
}
