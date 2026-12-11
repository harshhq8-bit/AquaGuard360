import { CheckCircle2, KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { SUPABASE_PROJECT } from '../../config/constants';
import { useAuth } from '../../context/AuthContext';

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthPage() {
  const { configured, loading, user, profile, signIn, signUp, signOut, sendPasswordReset } =
    useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      if (tab === 'login') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
        else setMessage('Signed in successfully.');
      } else if (tab === 'signup') {
        const res = await signUp(email.trim(), password, fullName.trim());
        if (res.error) setError(res.error);
        else
          setMessage(
            res.needsConfirmation
              ? 'Account created. Check your inbox to confirm your email.'
              : 'Account created and signed in (Viewer role by default).',
          );
      } else {
        const res = await sendPasswordReset(email.trim());
        if (res.error) setError(res.error);
        else setMessage('Password recovery link sent if the account exists.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <p className="text-xs ag-text-muted">Checking Supabase session...</p>
      </Card>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <Card>
        <CardHeader
          title="Supabase Operator Authentication"
          subtitle={`Project: ${SUPABASE_PROJECT.reference} (${SUPABASE_PROJECT.region})`}
          action={<Badge tone={configured ? 'normal' : 'warning'}>{configured ? 'CONFIGURED' : 'NO ENV'}</Badge>}
        />

        {user && profile ? (
          <div className="space-y-4 text-xs">
            <div className="ag-card-subtle rounded-lg p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  {profile.full_name || profile.email}
                </span>
                <Badge tone="info">{profile.role}</Badge>
              </div>
              <p className="ag-text-muted">Email: {profile.email}</p>
              <p className="ag-text-muted">User ID: {profile.id}</p>
              <p className="ag-text-muted flex items-center gap-1.5 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                Role is verified server-side from <code>public.profiles</code> (never user-editable metadata).
              </p>
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-500/40 text-rose-300 text-xs font-semibold hover:bg-rose-500/15 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="flex gap-2">
              {(
                [
                  { id: 'login', label: 'Sign In' },
                  { id: 'signup', label: 'Register (Viewer)' },
                  { id: 'reset', label: 'Reset Password' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setError(null);
                    setMessage(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                    tab === t.id
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                      : 'ag-border ag-text-muted'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {tab === 'signup' ? (
                <label className="space-y-1 block">
                  <span className="ag-text-muted block">Full Name</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Operator name"
                    className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                  />
                </label>
              ) : null}

              <label className="space-y-1 block">
                <span className="ag-text-muted block">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@facility.example"
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>

              {tab !== 'reset' ? (
                <label className="space-y-1 block">
                  <span className="ag-text-muted block">Password</span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                  />
                </label>
              ) : null}

              {error ? <p className="text-rose-400">{error}</p> : null}
              {message ? (
                <p className="inline-flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> {message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy || !configured}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {busy
                  ? 'Processing...'
                  : tab === 'login'
                    ? 'Sign In'
                    : tab === 'signup'
                      ? 'Create Account'
                      : 'Send Recovery Email'}
              </button>
            </form>
          </div>
        )}
      </Card>
    </div>
  );
}
