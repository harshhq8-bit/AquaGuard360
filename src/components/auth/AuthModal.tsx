import { CheckCircle2, KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';

type AuthTab = 'signin' | 'signup' | 'reset';

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { configured, user, profile, signIn, signUp, signOut, sendPasswordReset } = useAuth();
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (tab === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
        else {
          setMessage('Signed in to Supabase Auth.');
          onClose();
        }
      } else if (tab === 'signup') {
        const res = await signUp(email.trim(), password, fullName.trim());
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setMessage('Account created. Check your inbox to confirm your email before signing in.');
        } else {
          setMessage('Account created and signed in (default Viewer role; Admin upgrades roles).');
        }
      } else {
        const res = await sendPasswordReset(email.trim());
        if (res.error) setError(res.error);
        else setMessage('Password recovery email sent if the address exists.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
      <div className="ag-card w-full max-w-md rounded-2xl border p-5 shadow-xl space-y-4 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold">Supabase Authentication</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1 rounded-md hover:bg-slate-500/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!configured ? (
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-200">
            Supabase environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) are not configured.
          </div>
        ) : user ? (
          <div className="space-y-3">
            <div className="ag-card-subtle rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{profile?.full_name || user.email}</span>
                <Badge tone="info">{profile?.role ?? 'viewer'}</Badge>
              </div>
              <p className="ag-text-muted">{user.email}</p>
              <p className="text-[11px] ag-text-muted">User ID: {user.id}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-300 py-2 font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-1.5 border-b ag-border pb-2">
              {(['signin', 'signup', 'reset'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTab(t);
                    setError('');
                    setMessage('');
                  }}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize cursor-pointer ${
                    tab === t ? 'bg-cyan-500/20 text-cyan-300' : 'ag-text-muted'
                  }`}
                >
                  {t === 'signin' ? 'Sign In' : t === 'signup' ? 'Register' : 'Recover'}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {tab === 'signup' ? (
                <label className="block space-y-1">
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

              <label className="block space-y-1">
                <span className="ag-text-muted block">Email Address</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@aquaguard360.local"
                  className="w-full rounded-lg border ag-border bg-transparent px-3 py-2"
                />
              </label>

              {tab !== 'reset' ? (
                <label className="block space-y-1">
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
                <p className="text-emerald-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {message}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 text-slate-950 py-2 font-semibold disabled:opacity-50 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                {busy
                  ? 'Processing...'
                  : tab === 'signin'
                    ? 'Sign In'
                    : tab === 'signup'
                      ? 'Create Account'
                      : 'Send Recovery Link'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
