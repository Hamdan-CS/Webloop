import { useState } from 'react';
import { Clock, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { isPendingOrg, requestOrgVerification } from '@/services/api';
import { notify } from '@/utils/notify';

/**
 * Company / University dashboards: until WebLoop approves the account it can
 * save drafts but not publish (migration 032). Not requested → form;
 * requested → waiting. Hidden once approved (the check badge shows instead).
 */
export function OrgApprovalCard() {
  const { profile, user, refreshProfile } = useAuth();
  const [website, setWebsite] = useState(profile?.org_website ?? profile?.website_url ?? '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!profile || !isPendingOrg(profile)) return null;

  const kind = profile.creator_type === 'university' ? 'university' : 'company';
  const requested = !!profile.org_verification_requested_at;
  const emailConfirmed = !!user?.email_confirmed_at;

  const send = async () => {
    setBusy(true);
    try {
      await requestOrgVerification(website, note);
      notify.success('Request sent. WebLoop will review it.');
      await refreshProfile();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Could not send the request');
    }
    setBusy(false);
  };

  return (
    <section className="w-box" aria-labelledby="org-approval-h" style={{ marginBottom: 16 }}>
      <div className="w-box-h">
        <b id="org-approval-h" className="flex items-center gap-1.5"><ShieldCheck size={16} /> Get your {kind} approved</b>
        {requested && <small className="flex items-center gap-1"><Clock size={12} /> Waiting for review</small>}
      </div>
      <p className="w-muted">
        To keep students safe, WebLoop checks every {kind} before it can publish projects. Until then you can set up your profile and save projects as drafts.
      </p>
      {requested ? (
        <p className="mt-2 text-sm text-slate-400">We have your request for {profile.org_website}. You’ll get a notification when it’s reviewed, usually within 2 working days.</p>
      ) : !emailConfirmed ? (
        <p className="mt-2 text-sm text-signal-amber">Confirm your email address first: open the link we sent to {user?.email}.</p>
      ) : (
        <div className="mt-3 space-y-2">
          <input
            className="pub-in"
            type="url"
            inputMode="url"
            autoComplete="url"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            placeholder={kind === 'university' ? 'https://www.your-university.edu' : 'https://www.your-company.com'}
            aria-label={`Official ${kind} website`}
          />
          <textarea
            className="pub-in"
            rows={3}
            maxLength={600}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={kind === 'university'
              ? 'Who you are at the university, e.g. Capstone coordinator, Faculty of Engineering.'
              : 'Who you are at the company, e.g. Engineering manager hiring interns for our data team.'}
            aria-label="About you and your organisation"
          />
          <p className="text-xs text-slate-500">Tip: signing up with an email on the same domain as your website makes approval faster.</p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy || note.trim().length < 10 || !/^https?:\/\/\S+\.\S+/i.test(website.trim())}
            onClick={send}
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />} Ask WebLoop to approve us
          </button>
        </div>
      )}
    </section>
  );
}
