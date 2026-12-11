import { CheckCircle2, Lock, ShieldAlert, Users, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { SUPABASE_PROJECT } from '../../config/constants';
import { useAppState } from '../../context/AppStateContext';
import { useAuth } from '../../context/AuthContext';
import { fetchAllProfilesCloud, updateProfileRoleCloud } from '../../services/supabase/dataService';
import type { UserRole } from '../../types/telemetry';

export function SettingsPage() {
  const {
    selectedSite,
    activeRole,
    setDemoRole,
    operatingMode,
    setOperatingMode,
    updateSiteThresholds,
    cloudStatus,
  } = useAppState();
  const { user, profile } = useAuth();

  const [dailyLimit, setDailyLimit] = useState(String(selectedSite.dailyLimitLitres));
  const [warnLevel, setWarnLevel] = useState(String(selectedSite.warningLevelM));
  const [critLevel, setCritLevel] = useState(String(selectedSite.criticalLevelM));
  const [refDepth, setRefDepth] = useState(String(selectedSite.referenceDepthM));
  const [savedMsg, setSavedMsg] = useState('');

  const [cloudUsers, setCloudUsers] = useState<
    Array<{ id: string; email: string; full_name: string; role: UserRole; created_at: string }>
  >([]);
  const [userMgmtError, setUserMgmtError] = useState('');

  useEffect(() => {
    setDailyLimit(String(selectedSite.dailyLimitLitres));
    setWarnLevel(String(selectedSite.warningLevelM));
    setCritLevel(String(selectedSite.criticalLevelM));
    setRefDepth(String(selectedSite.referenceDepthM));
  }, [selectedSite]);

  useEffect(() => {
    if (!user || profile?.role !== 'administrator') {
      setCloudUsers([]);
      return;
    }
    fetchAllProfilesCloud()
      .then((rows) => {
        setCloudUsers(rows);
        setUserMgmtError('');
      })
      .catch((err) => setUserMgmtError(err.message));
  }, [user, profile]);

  const handleSaveThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeRole !== 'administrator') return;
    updateSiteThresholds(selectedSite.id, {
      dailyLimitLitres: Math.max(100, Number(dailyLimit) || selectedSite.dailyLimitLitres),
      warningLevelM: Math.max(0.5, Number(warnLevel) || selectedSite.warningLevelM),
      criticalLevelM: Math.max(0.2, Number(critLevel) || selectedSite.criticalLevelM),
      referenceDepthM: Math.max(1, Number(refDepth) || selectedSite.referenceDepthM),
    });
    setSavedMsg(
      operatingMode === 'demo'
        ? 'Demo thresholds updated locally.'
        : 'Thresholds persisted to Supabase monitoring_sites.',
    );
  };

  const handleRoleUpdate = async (profileId: string, nextRole: UserRole) => {
    try {
      await updateProfileRoleCloud(profileId, nextRole);
      setCloudUsers((prev) => prev.map((u) => (u.id === profileId ? { ...u, role: nextRole } : u)));
    } catch (err) {
      setUserMgmtError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader
            title="Threshold & Calibration Configuration"
            subtitle={`Active Station: ${selectedSite.name}`}
            action={<Badge tone={activeRole === 'administrator' ? 'normal' : 'neutral'}>{activeRole}</Badge>}
          />

          <form onSubmit={handleSaveThresholds} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="ag-text-muted block">Daily Extraction Limit (L)</span>
                <input
                  type="number"
                  disabled={activeRole !== 'administrator'}
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="ag-text-muted block">HC-SR04 Reference Depth (m)</span>
                <input
                  type="number"
                  step="0.1"
                  disabled={activeRole !== 'administrator'}
                  value={refDepth}
                  onChange={(e) => setRefDepth(e.target.value)}
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="ag-text-muted block">Warning Water Level (m)</span>
                <input
                  type="number"
                  step="0.1"
                  disabled={activeRole !== 'administrator'}
                  value={warnLevel}
                  onChange={(e) => setWarnLevel(e.target.value)}
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>
              <label className="space-y-1 block">
                <span className="ag-text-muted block">Critical Water Level (m)</span>
                <input
                  type="number"
                  step="0.1"
                  disabled={activeRole !== 'administrator'}
                  value={critLevel}
                  onChange={(e) => setCritLevel(e.target.value)}
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>
            </div>

            {activeRole !== 'administrator' ? (
              <p className="inline-flex items-center gap-1.5 text-amber-300">
                <Lock className="w-3.5 h-3.5" /> Administrator role required to modify thresholds.
              </p>
            ) : (
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
              >
                Save Thresholds
              </button>
            )}

            {savedMsg ? (
              <p className="inline-flex items-center gap-1.5 text-emerald-400 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> {savedMsg}
              </p>
            ) : null}
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Operating Mode & Access Control"
            subtitle="Server-verified RLS governs simulation/hardware modes; demo switcher applies in demo mode only"
          />
          <div className="space-y-4 text-xs">
            <div>
              <span className="ag-text-muted block mb-1.5">Data Source Mode</span>
              <div className="flex flex-wrap gap-2">
                {(['demo', 'simulation', 'hardware'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setOperatingMode(m)}
                    className={`px-3 py-1.5 rounded-lg border uppercase font-semibold cursor-pointer ${
                      operatingMode === m
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                        : 'ag-border ag-text-muted'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {operatingMode === 'demo' ? (
              <div>
                <span className="ag-text-muted block mb-1.5">Demo Role Preview (Local UI only)</span>
                <div className="flex flex-wrap gap-2">
                  {(['administrator', 'operator', 'viewer'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDemoRole(r)}
                      className={`px-3 py-1.5 rounded-lg border capitalize font-medium cursor-pointer ${
                        activeRole === r
                          ? 'bg-teal-500/20 border-teal-400/50 text-teal-300'
                          : 'ag-border ag-text-muted'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="ag-card-subtle rounded-lg p-3">
                <span className="ag-text-muted">Authenticated Supabase Role: </span>
                <strong className="capitalize">{profile?.role ?? 'Not signed in'}</strong>
              </div>
            )}

            <div className="ag-card-subtle rounded-lg p-3 space-y-1.5">
              <p className="font-semibold flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-cyan-400" /> Backend & Hardware Readiness
              </p>
              <p className="ag-text-muted">
                Supabase Project: {SUPABASE_PROJECT.reference} ({SUPABASE_PROJECT.region}) — Status: {cloudStatus}
              </p>
              <p className="ag-text-muted">
                Mokxi Integration: Local WebSerial / JSON bridge ready; direct URL inspection pending Chrome remote debugging or circuit export.
              </p>
              <p className="text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" /> Twilio Auth Token rotation & Edge Function secrets required before live alerts.
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* User & Role Management (Cloud Admin) */}
      <Card>
        <CardHeader
          title="User & Role Management (Supabase Auth + Profiles)"
          subtitle="Administrators assign operator/viewer roles in public.profiles (never stored in user-editable metadata)"
          action={<Badge tone="info"><Users className="w-3 h-3" /> RBAC</Badge>}
        />
        {!user ? (
          <p className="text-xs ag-text-muted">
            Sign in via the header <strong>Account / Sign In</strong> button to manage Supabase user roles.
          </p>
        ) : profile?.role !== 'administrator' ? (
          <p className="text-xs ag-text-muted">
            Signed in as <strong>{user.email}</strong> ({profile?.role ?? 'viewer'}). Administrator privileges are required to list and update user roles.
          </p>
        ) : (
          <div className="space-y-3 text-xs">
            {userMgmtError ? <p className="text-rose-400">{userMgmtError}</p> : null}
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[520px]">
                <thead>
                  <tr className="border-b ag-border ag-text-muted uppercase text-[11px]">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Current Role</th>
                    <th className="py-2 text-right">Assign Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y ag-border">
                  {cloudUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-medium">{u.full_name || '—'}</td>
                      <td className="py-2.5 pr-3 ag-text-muted">{u.email}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={u.role === 'administrator' ? 'normal' : 'info'}>{u.role}</Badge>
                      </td>
                      <td className="py-2.5 text-right">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleUpdate(u.id, e.target.value as UserRole)}
                          className="rounded-md border ag-border bg-[var(--ag-surface)] px-2 py-1 text-xs"
                        >
                          <option value="administrator">administrator</option>
                          <option value="operator">operator</option>
                          <option value="viewer">viewer</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
