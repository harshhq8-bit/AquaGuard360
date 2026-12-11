import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AppStateProvider } from './context/AppStateContext';
import { AuthProvider } from './context/AuthContext';
import { AboutPage } from './pages/About/AboutPage';
import { AlertsPage } from './pages/Alerts/AlertsPage';
import { AnalyticsPage } from './pages/Analytics/AnalyticsPage';
import { ContactPage } from './pages/Contact/ContactPage';
import { DeviceHealthPage } from './pages/DeviceHealth/DeviceHealthPage';
import { GisMonitoringPage } from './pages/GIS/GisMonitoringPage';
import { LiveMonitoringPage } from './pages/LiveMonitoring/LiveMonitoringPage';
import { OverviewPage } from './pages/Overview/OverviewPage';
import { PumpManagementPage } from './pages/PumpManagement/PumpManagementPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { StressPage } from './pages/Stress/StressPage';

export function App() {
  return (
    <AuthProvider>
      <AppStateProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/live" element={<LiveMonitoringPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/stress" element={<StressPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/pump" element={<PumpManagementPage />} />
              <Route path="/device-health" element={<DeviceHealthPage />} />
              <Route path="/gis" element={<GisMonitoringPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AppStateProvider>
    </AuthProvider>
  );
}

export default App;
