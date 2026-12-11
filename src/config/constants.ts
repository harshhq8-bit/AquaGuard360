export const BRAND = {
  name: 'AQUAGUARD 360',
  subtitle: 'Intelligent Industrial Groundwater Extraction & Stress Monitoring System',
  tagline: 'Intelligent • Real-Time • Predictive • Sustainable',
  team: 'SilverEagles',
  footerText: 'Developed by SilverEagles',
} as const;

export const SUPABASE_PROJECT = {
  name: 'AQUAGUARD 360',
  reference: 'vmufggmhiiaerszquzmr',
  region: 'ap-south-1',
  url: 'https://vmufggmhiiaerszquzmr.supabase.co',
} as const;

export const CONTACT_INFO = {
  emails: ['harshthombre88@gmail.com', 'ntriveni959@gmail.com'],
  phones: ['+91 9209405603', '+91 8446367128'],
} as const;

export interface HardwarePinSpec {
  component: string;
  pin: string;
  notes: string;
}

export const DOCUMENTED_HARDWARE_PINS: HardwarePinSpec[] = [
  { component: 'SSD1306 OLED Display (SDA / SCL)', pin: 'GPIO21 / GPIO22', notes: 'I2C bus shared with RTC' },
  { component: 'DS3231 RTC (SDA / SCL)', pin: 'GPIO21 / GPIO22', notes: 'Real-time clock module' },
  { component: 'HC-SR04 Ultrasonic TRIG', pin: 'GPIO4', notes: 'Distance trigger pulse' },
  { component: 'HC-SR04 Ultrasonic ECHO', pin: 'GPIO5', notes: 'Via voltage divider (5V to 3.3V check required)' },
  { component: 'YF-S201 Water Flow Signal', pin: 'GPIO27', notes: 'Requires 3.3V safe divider verification before physical use' },
  { component: 'Potentiometer (Pump Threshold)', pin: 'GPIO34', notes: 'Analog threshold input (not a groundwater sensor)' },
  { component: 'Manual Pushbutton', pin: 'GPIO26', notes: 'Local manual pump toggle' },
  { component: 'Relay Control', pin: 'GPIO25', notes: 'Verify active-HIGH vs active-LOW logic in firmware' },
  { component: 'Green LED', pin: 'GPIO32', notes: 'Normal operational status' },
  { component: 'Yellow LED', pin: 'GPIO33', notes: 'Flow indicator' },
  { component: 'Red LED', pin: 'GPIO14', notes: 'Warning / alarm indicator' },
  { component: 'Buzzer', pin: 'GPIO13', notes: 'Local audible alarm' },
];
