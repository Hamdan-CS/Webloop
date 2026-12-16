import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Check, ExternalLink, X } from 'lucide-react';
import { GlassCard } from '@/design-system';
import { Button } from '@/components/shared/ui/Button';
import { Avatar } from '@/components/shared/ui/Avatar';
import { Badge } from '@/components/shared/ui/Badge';
import { relativeDate } from '@/utils/labels';
import { notify } from '@/utils/notify';
import { adminListOrgRequests, adminVerifyOrg, type OrgRequest } from '@/services/api';

const domainOf = (s: string | null) => {
  if (!s) return null;
  try { return new URL(s.includes('://') ? s : `https://${s}`).hostname.replace(/^www\./, '').toLowerCase(); } catch { return null; }
};

/** Admin: company/university accounts waiting for approval (migration 032). */
export function AdminOrgQueue() {
  const [requests, setRequests] = useState<OrgRequest[]>([]);

  const load = useCallback(() => {
    adminListOrgRequests().then(setRequests).catch(() => setRequests([]));
  }, []);
  useEffect(load, [load]);

  const decide = async (r: OrgRequest, approve: boolean) => {
    try {
      await adminVerifyOrg(r.profile_id, approve);
      notify.success(approve ? `${r.display_name} is approved and can publish` : 'Request declined');
      load();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Something went wrong');
    }
  };

  return (
    <section className="mt-6" aria-labelledby="org-req-h">
      <h2 id="org-req-h" className="heading text-lg flex items-center gap-2"><Building2 size={16} /> Company and university approval requests</h2>
      <div className="mt-3 flex flex-col gap-2">
        {requests.length === 0 ? <p className="text-sm text-slate-500">No requests waiting.</p> : requests.map((r) => {
          const site = domainOf(r.website);
          const mail = r.email.split('@')[1]?.toLowerCase() ?? '';
          // a work email on the website's domain (or a subdomain of it) is a strong signal
          const domainMatch = !!site && (mail === site || mail.endsWith(`.${site}`) || site.endsWith(`.${mail}`));
          return (
            <GlassCard key={r.profile_id} raised className="flex flex-wrap items-start gap-3 p-4">
              <Avatar src={r.avatar_url} name={r.display_name} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/creators/${r.handle}`} className="text-sm font-semibold text-white hover:underline">{r.display_name}</Link>
                  <Badge>{r.creator_type === 'university' ? 'University' : 'Company'}</Badge>
                  {domainMatch ? <Badge tone="green">Email matches website</Badge> : <Badge tone="amber">Email domain differs</Badge>}
                </div>
                <p className="text-xs text-slate-500">{r.email} · asked {relativeDate(r.requested_at)}</p>
                {r.note && <p className="mt-1 text-sm text-slate-300">{r.note}</p>}
                {r.website && (
                  <a href={r.website} target="_blank" rel="noopener noreferrer" className="link-accent mt-1 inline-flex items-center gap-1 text-xs">
                    {r.website} <ExternalLink size={11} />
                  </a>
                )}
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decide(r, true)}><Check size={13} /> Approve</Button>
                <Button size="sm" variant="secondary" onClick={() => decide(r, false)}><X size={13} /> Decline</Button>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </section>
  );
}
