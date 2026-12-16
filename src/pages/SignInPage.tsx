import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle, ArrowRight, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/shared/ui/Button';
import { GoogleIcon } from '@/components/shared/ui/GoogleIcon';
import { LoopLoader } from '@/components/shared/ui/LoopLoader';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { isRole, postAuthPath, roleCard, useRedirectIfSignedIn } from '@/components/auth/roles';
import { safeNextPath } from '@/utils/authRedirect';

export function SignInPage() {
  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  // Return to the page that sent the user here (RoleRoute passes state.from; links can use ?next=)
  const next = safeNextPath(params.get('next') ?? (location.state as { from?: string } | null)?.from);
  const roleParam = params.get('role');
  const role = isRole(roleParam) ? roleParam : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const { checking } = useRedirectIfSignedIn(next, loading);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: err, profile } = await signIn(email, password);
    if (err || !profile) {
      setLoading(false);
      setError(err ?? 'Sign-in didn’t complete. Try again.');
      return;
    }
    navigate(postAuthPath(profile, next), { replace: true });
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    const { error: err } = await signInWithGoogle(next);
    if (err) {
      setError(err);
      setGoogleLoading(false);
    }
  };

  if (checking) {
    return (
      <AuthLayout>
        <div className="flex h-[40vh] items-center justify-center" aria-busy="true" aria-label="Checking your session">
          <LoopLoader size={28} />
        </div>
      </AuthLayout>
    );
  }

  const roleTitle = role && role !== 'student' ? roleCard(role).title.toLowerCase() : null;
  const joinHref = role ? `/join?role=${role}` : '/join';

  return (
    <AuthLayout>
      <div>
        <div className="card-g auth-fm">
          <div>
            <h3>{roleTitle ? `Sign in to your ${roleTitle} account` : 'Sign in to WebLoop'}</h3>
            <p className="text-xs" style={{ color: 'var(--text-2)', marginTop: 4 }}>
              {next ? 'Sign in to continue where you left off.' : 'Sign in to contribute and manage your projects.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-fm" style={{ gap: 14 }}>
            <div className="auth-fld">
              <label htmlFor="signin-email">Email</label>
              <div className="inp">
                <Mail />
                <input
                  id="signin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  aria-invalid={!!error}
                  aria-describedby={error ? 'signin-error' : undefined}
                />
              </div>
            </div>
            <div className="auth-fld">
              <label htmlFor="signin-password">Password</label>
              <div className="inp">
                <Lock />
                <input
                  id="signin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  required
                  aria-invalid={!!error}
                  aria-describedby={error ? 'signin-error' : undefined}
                />
                <button
                  type="button"
                  className="eye"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <p className="fine" style={{ textAlign: 'right', marginTop: 8 }}>
                <Link to="/forgot-password" className="link-accent">Forgot password?</Link>
              </p>
            </div>

            {error && (
              <div id="signin-error" role="alert" className="flex items-start gap-2 rounded-lg border border-signal-rose/30 bg-signal-rose/10 px-3 py-2.5 text-sm text-signal-rose">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading} aria-busy={loading}>
              {loading ? <><Loader2 size={16} className="animate-spin" /> Signing in…</> : 'Sign in'}
            </Button>

            <div className="or">or</div>

            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={handleGoogle}
              disabled={googleLoading}
              aria-busy={googleLoading}
            >
              {googleLoading ? <Loader2 size={16} className="animate-spin" /> : <GoogleIcon />}
              Continue with Google
            </Button>
            <p className="fine" style={{ marginTop: -6 }}>
              New to WebLoop with Google? You’ll choose your account type (student, company, university or independent) next.
            </p>

            <p className="fine">
              No account? <Link to={joinHref} className="link-accent">Join the platform</Link>
            </p>

            <Link to="/explore" className="btn-secondary w-full text-sm">
              Continue as guest <ArrowRight size={14} />
            </Link>
          </form>
        </div>
      </div>
    </AuthLayout>
  );
}
