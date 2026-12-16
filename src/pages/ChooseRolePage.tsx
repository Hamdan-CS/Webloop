import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/shared/ui/Button';
import { LoopLoader } from '@/components/shared/ui/LoopLoader';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { PENDING_ROLE_KEY, RolePicker, isRole, roleCard, type Role } from '@/components/auth/roles';
import { getDashboardPath } from '@/utils/roles';

/**
 * First stop for a brand-new Google account (profile.role_chosen === false).
 * Google can't carry the role picked on /join, so the account starts as a
 * student and the person confirms their real account type here, once.
 */
export function ChooseRolePage() {
  const { user, profile, loading, chooseRole } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Role>(() => {
    const pending = sessionStorage.getItem(PENDING_ROLE_KEY);
    return isRole(pending) ? pending : 'student';
  });
  const [orgName, setOrgName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const active = roleCard(selected);

  if (loading) {
    return (
      <AuthLayout>
        <div className="flex h-[40vh] items-center justify-center"><LoopLoader size={28} /></div>
      </AuthLayout>
    );
  }
  if (!user || !profile) return <Navigate to="/signin" replace />;
  // Already chosen (or an account from before migration 032): nothing to do here.
  if (profile.role_chosen !== false && !saving) return <Navigate to={getDashboardPath(profile.creator_type)} replace />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (active.isOrg && orgName.trim().length < 2) {
      setError(`Enter your ${active.title.toLowerCase()}’s name.`);
      return;
    }
    setSaving(true);
    const { error: err, profile: p } = await chooseRole(selected, active.isOrg ? orgName.trim() : undefined);
    if (err || !p) {
      setSaving(false);
      setError(err ?? 'Something went wrong. Try again.');
      return;
    }
    sessionStorage.removeItem(PENDING_ROLE_KEY);
    if (p.creator_type === 'student') {
      sessionStorage.setItem(`wl_build_profile_seen_${p.user_id}`, '1');
      navigate('/build-profile', { replace: true });
    } else {
      navigate(getDashboardPath(p.creator_type), { replace: true });
    }
  };

  return (
    <AuthLayout wide>
      <div className="join-hd max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">One last step: what kind of account is this?</h1>
        <p className="lead mt-3">
          You signed in with Google as {profile.display_name}. Choose your account type. You can only set this once.
        </p>
      </div>

      <form className="auth2 mt-8" onSubmit={submit}>
        <RolePicker value={selected} onChange={setSelected} label="Choose your account type" />

        <div className="card-g auth-fm" style={{ maxWidth: 560 }}>
          <h3>Continue as {active.title.toLowerCase()}</h3>

          {active.isOrg && (
            <>
              <div className="auth-fld">
                <label htmlFor="choose-org-name">{active.nameLabel}</label>
                <div className="inp">
                  <Building2 />
                  <input
                    id="choose-org-name"
                    name="organization"
                    autoComplete="organization"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder={active.namePlaceholder}
                    maxLength={80}
                    required
                  />
                </div>
                <p className="hint">Replaces your Google name on your public profile.</p>
              </div>
              {active.needsApproval && (
                <div className="auth-note">
                  <ShieldCheck />
                  <span>WebLoop checks every {active.title.toLowerCase()} account before it can publish. You can ask for approval from your dashboard.</span>
                </div>
              )}
            </>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-signal-rose/30 bg-signal-rose/10 px-3 py-2.5 text-sm text-signal-rose">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={saving} aria-busy={saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : `Continue as ${active.title.toLowerCase()}`}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
