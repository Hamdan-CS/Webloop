import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Users,
  Building2,
  ArrowRight,
  CheckCircle2,
  Loader2,
  AlertCircle,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Laptop,
  ShieldCheck,
  MailCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/shared/ui/Button';
import { GoogleIcon } from '@/components/shared/ui/GoogleIcon';
import { LoopLoader } from '@/components/shared/ui/LoopLoader';
import { getDashboardPath } from '@/utils/roles';
import { passwordStrength } from '@/utils/authRedirect';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { PENDING_ROLE_KEY, RolePicker, isRole, roleCard, useRedirectIfSignedIn, type Role } from '@/components/auth/roles';

const MIN_PASSWORD = 8;

export function JoinPage() {
  const { signUp, signInWithGoogle, resendConfirmation } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const roleParam = params.get('role');
  const [selected, setSelected] = useState<Role>(isRole(roleParam) ? roleParam : 'student');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const formRef = useRef<HTMLDivElement>(null);

  const { checking } = useRedirectIfSignedIn(null, loading);
  const active = roleCard(selected);
  const strength = passwordStrength(password);

  const pickRole = (r: Role) => {
    setSelected(r);
    // On phones the form sits far below the four cards: bring it into view.
    if (window.matchMedia('(max-width: 1000px)').matches) {
      requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError(`Enter ${active.nameLabel.toLowerCase()}.`);
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters for your password.`);
      return;
    }
    setLoading(true);
    const { error: err, profile, needsConfirmation } = await signUp(email.trim(), password, displayName, selected);
    if (err) {
      setLoading(false);
      setError(err);
    } else if (needsConfirmation) {
      setLoading(false);
      setSentTo(email.trim());
    } else if (profile) {
      if (profile.creator_type === 'student') {
        sessionStorage.setItem(`wl_build_profile_seen_${profile.user_id}`, '1');
        navigate('/build-profile', { replace: true });
      } else {
        navigate(getDashboardPath(profile.creator_type), { replace: true });
      }
    } else {
      setLoading(false);
      setError('Something went wrong creating your account. Try again.');
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    sessionStorage.setItem(PENDING_ROLE_KEY, selected);
    const { error: err } = await signInWithGoogle();
    if (err) {
      setError(err);
      setGoogleLoading(false);
    }
  };

  const handleResend = async () => {
    if (!sentTo) return;
    setResendState('sending');
    const { error: err } = await resendConfirmation(sentTo);
    if (err) {
      setError(err);
      setResendState('idle');
    } else {
      setResendState('sent');
    }
  };

  if (checking && !sentTo) {
    return (
      <AuthLayout>
        <div className="flex h-[40vh] items-center justify-center" aria-busy="true" aria-label="Checking your session">
          <LoopLoader size={28} />
        </div>
      </AuthLayout>
    );
  }

  if (sentTo) {
    return (
      <AuthLayout>
        <div className="card-g auth-fm auth-sent" role="status">
          <span className="sent-ic"><MailCheck /></span>
          <h3>Check your inbox</h3>
          <p className="text-sm" style={{ color: 'var(--text-2)' }}>
            We sent a confirmation link to <b style={{ color: 'var(--ink)' }}>{sentTo}</b>. Open it to finish creating your {active.title.toLowerCase()} account, then sign in.
          </p>
          {active.needsApproval && (
            <p className="fine">After you sign in, ask WebLoop to approve your {active.title.toLowerCase()} account from your dashboard.</p>
          )}
          {error && (
            <div role="alert" className="flex w-full items-start gap-2 rounded-lg border border-signal-rose/30 bg-signal-rose/10 px-3 py-2.5 text-left text-sm text-signal-rose">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <Button type="button" variant="secondary" className="w-full" onClick={handleResend} disabled={resendState !== 'idle'}>
            {resendState === 'sending' ? <Loader2 size={16} className="animate-spin" /> : resendState === 'sent' ? 'Email sent again' : 'Resend the email'}
          </Button>
          <p className="fine">
            Wrong address?{' '}
            <button type="button" className="link-accent" onClick={() => { setSentTo(null); setResendState('idle'); setError(null); }}>
              Use a different email
            </button>
            {' '}· <Link to="/signin" className="link-accent">Sign in</Link>
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout wide>
      <div className="join-hd max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Choose how you want to participate.</h1>
        <p className="lead mt-3">
          Accounts are free. Guests can browse everything without signing in — you only need an account to contribute, apply, or publish.
        </p>
      </div>

      <div className="auth2 mt-8">
        <RolePicker value={selected} onChange={pickRole} />

        {/* Benefits + mockup / form */}
        <div className="auth-cols">
          <div className="card-g auth-get">
            <h3>What you get</h3>
            <ul className="auth-chk">
              {active.benefits.map((b, i) => (
                <li key={i}>
                  <CheckCircle2 /> {b}
                </li>
              ))}
            </ul>
            <div className="auth-chips">
              <span className="auth-chip ach-1">Free</span>
              <span className="auth-chip ach-2">Verified contributions</span>
              <span className="auth-chip ach-3">Real projects</span>
            </div>

            <div className="mock" aria-hidden="true">
              <div className="mk-in">
                <div className="mk-glow" />
                <div className="lap">
                  <div className="lid">
                    <div className="scr">
                      <div className="sb">
                        <span className="wdm">WebL∞p</span>
                        <i className="on" /><i /><i /><i />
                      </div>
                      <div className="mn">
                        <div className="tp"><span /><span style={{ width: 18 }} /></div>
                        <div className="th">
                          <div className="pc"><i /><b>Project</b></div>
                          <div className="pc"><i /><b>Project</b></div>
                          <div className="pc"><i /><b>Project</b></div>
                        </div>
                        <div className="rw"><span /><span /><span /></div>
                      </div>
                    </div>
                  </div>
                  <div className="base"><i /></div>
                  <div className="shd" />
                </div>
                <div className="ft t1"><CheckCircle2 /></div>
                <div className="ft t2"><Users /></div>
                <div className="ft t4"><Building2 /></div>
                <div className="ft t5"><Laptop /></div>
              </div>
            </div>
          </div>

          <div className="card-g auth-fm" ref={formRef} style={{ scrollMarginTop: 96 }}>
            <h3>Create your {active.title.toLowerCase()} account</h3>
            <p className="text-xs" style={{ color: 'var(--text-2)', marginTop: '-8px' }}>
              It's free. Your profile is created automatically when you sign up.
            </p>

            {active.needsApproval && (
              <div className="auth-note">
                <ShieldCheck />
                <span>
                  To keep students safe, WebLoop checks every {active.title.toLowerCase()} account. You can set up your profile and drafts right away, and publish once we approve you (usually within 2 working days).
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-fm" style={{ gap: 14 }}>
              <div className="auth-fld">
                <label htmlFor="join-name">{active.nameLabel}</label>
                <div className="inp">
                  {active.isOrg ? <Building2 /> : <User />}
                  <input
                    id="join-name"
                    name={active.isOrg ? 'organization' : 'name'}
                    autoComplete={active.isOrg ? 'organization' : 'name'}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={active.namePlaceholder}
                    maxLength={80}
                    required
                    aria-describedby={active.nameHint ? 'join-name-hint' : undefined}
                  />
                </div>
                {active.nameHint && <p id="join-name-hint" className="hint">{active.nameHint}</p>}
              </div>
              <div className="auth-fld">
                <label htmlFor="join-email">{active.isOrg ? 'Work email' : 'Email'}</label>
                <div className="inp">
                  <Mail />
                  <input
                    id="join-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={active.isOrg ? 'you@your-organisation.com' : 'you@example.com'}
                    required
                  />
                </div>
              </div>
              <div className="auth-fld">
                <label htmlFor="join-password">Password</label>
                <div className="inp">
                  <Lock />
                  <input
                    id="join-password"
                    name="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`At least ${MIN_PASSWORD} characters`}
                    required
                    aria-describedby="join-password-strength"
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
                {password && (
                  <>
                    <div className="pw-meter" data-score={strength.score} aria-hidden="true"><i /><i /><i /></div>
                    <p id="join-password-strength" className="hint" aria-live="polite">{strength.label}</p>
                  </>
                )}
              </div>

              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-signal-rose/30 bg-signal-rose/10 px-3 py-2.5 text-sm text-signal-rose">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>
                    {error}
                    {error.includes('already exists') && <> <Link to="/signin" className="link-accent">Sign in</Link></>}
                  </span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading} aria-busy={loading}>
                {loading ? <><Loader2 size={16} className="animate-spin" /> Creating your account…</> : 'Create account'}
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
              {selected !== 'student' && (
                <p className="fine" style={{ marginTop: -6 }}>
                  With Google you’ll confirm the {active.title.toLowerCase()} account type{active.isOrg ? ' and its name' : ''} on the next screen.
                </p>
              )}

              <p className="fine">
                Already have an account? <Link to={selected === 'student' ? '/signin' : `/signin?role=${selected}`} className="link-accent">Sign in</Link>
              </p>
            </form>
          </div>
        </div>
      </div>

      <div className="mt-10 text-center">
        <Link to="/explore" className="link-accent text-sm">
          Continue as a guest — browse projects <ArrowRight size={13} className="inline" />
        </Link>
      </div>
    </AuthLayout>
  );
}
