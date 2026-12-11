export interface NavItem {
  id: string;
  label: string;
  path: string;
  section: 'monitoring' | 'operations' | 'system';
  iconName:
    | 'LayoutDashboard'
    | 'Activity'
    | 'BarChart3'
    | 'Gauge'
    | 'BellRing'
    | 'Power'
    | 'Cpu'
    | 'MapPin'
    | 'FileSpreadsheet'
    | 'Settings'
    | 'UserCheck'
    | 'Info'
    | 'PhoneCall';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', path: '/', section: 'monitoring', iconName: 'LayoutDashboard' },
  { id: 'live', label: 'Live Monitoring', path: '/live', section: 'monitoring', iconName: 'Activity' },
  { id: 'analytics', label: 'Analytics', path: '/analytics', section: 'monitoring', iconName: 'BarChart3' },
  { id: 'stress', label: 'Groundwater Stress', path: '/stress', section: 'monitoring', iconName: 'Gauge' },
  { id: 'alerts', label: 'Alert Centre', path: '/alerts', section: 'operations', iconName: 'BellRing' },
  { id: 'pump', label: 'Pump Management', path: '/pump', section: 'operations', iconName: 'Power' },
  { id: 'health', label: 'Device Health', path: '/device-health', section: 'operations', iconName: 'Cpu' },
  { id: 'gis', label: 'GIS Monitoring', path: '/gis', section: 'operations', iconName: 'MapPin' },
  { id: 'reports', label: 'Reports', path: '/reports', section: 'system', iconName: 'FileSpreadsheet' },
  { id: 'settings', label: 'Settings', path: '/settings', section: 'system', iconName: 'Settings' },
  { id: 'auth', label: 'Account & Auth', path: '/auth', section: 'system', iconName: 'UserCheck' },
  { id: 'about', label: 'About Project', path: '/about', section: 'system', iconName: 'Info' },
  { id: 'contact', label: 'Contact Us', path: '/contact', section: 'system', iconName: 'PhoneCall' },
];
