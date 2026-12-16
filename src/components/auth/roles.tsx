import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, GraduationCap, Lightbulb } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/utils/cn';
import { getDashboardPath } from '@/utils/roles';
import type { CreatorType, Profile } from '@/types';
import { ORG_APPROVAL_ENABLED } from '@/config/features';

export type Role = CreatorType;
export const ROLES: Role[] = ['student', 'company', 'university', 'independent'];
/** sessionStorage key: the role picked on /join before "Continue with Google", pre-selected on /choose-role. */
export const PENDING_ROLE_KEY = 'wl_pending_role';
export const isRole = (v: string | null | undefined): v is Role => !!v && (ROLES as string[]).includes(v);

export interface RoleCard {
  role: Role;
  tint: string;
  icon: ReactNode;
  title: string;
  desc: string;
  benefits: string[];
  /** Label/placeholder/hint for the name field on sign-up. */
  nameLabel: string;
  namePlaceholder: string;
  nameHint?: string;
  /** Company/University: an organisation, not a person (name/email labels). */
  isOrg: boolean;
  /** Reviewed by WebLoop before it can publish (only while ORG_APPROVAL_ENABLED). */
  needsApproval: boolean;
}

export const ROLE_CARDS: RoleCard[] = [
  {
    role: 'student',
    tint: 'r-s',
    icon: <Users />,
    title: 'Student',
    desc: 'Build real projects, find teammates, and create a portfolio backed by verified contributions.',
    benefits: ['Publish your own project ideas', 'Apply to company and student projects', 'Collect verified contributions', 'Get discovered by companies hiring'],
    nameLabel: 'Your name',
    namePlaceholder: 'First and last name',
    isOrg: false,
    needsApproval: false,
  },
  {
    role: 'company',
    tint: 'r-c',
    icon: <Building2 />,
    title: 'Company',
    desc: 'Publish scoped projects, recruit student contributors, and hire from demonstrated work.',
    benefits: ['Publish paid or educational projects', 'Review applications and portfolios', 'Assign tasks and verify contributions', 'Hire from proven contributors'],
    nameLabel: 'Company name',
    namePlaceholder: 'Official company name',
    nameHint: ORG_APPROVAL_ENABLED ? 'Shown on your public profile and projects. Use a work email on your company’s domain: it makes approval faster.' : 'Shown on your public profile and projects.',
    isOrg: true,
    needsApproval: ORG_APPROVAL_ENABLED,
  },
  {
    role: 'university',
    tint: 'r-u',
    icon: <GraduationCap />,
    title: 'University',
    desc: 'Run capstone programs, form student teams, and connect coursework with real industry projects.',
    benefits: ['Run mentored capstone programs', 'Form and track student teams', 'Connect with sponsoring companies', 'Showcase educational outcomes'],
    nameLabel: 'University name',
    namePlaceholder: 'Official university name',
    nameHint: ORG_APPROVAL_ENABLED ? 'Shown on your public profile and projects. Use your university email address: it makes approval faster.' : 'Shown on your public profile and projects.',
    isOrg: true,
    needsApproval: ORG_APPROVAL_ENABLED,
  },
  {
    role: 'independent',
    tint: 'r-i',
    icon: <Lightbulb />,
    title: 'Independent',
    desc: 'Share projects and research, guide students, and recommend talent.',
    benefits: ['Publish independent and research projects', 'Let students join, assign tasks and review work', 'Recommend students to companies', 'Endorse skills and get a Verified Independent badge'],
    nameLabel: 'Your name',
    namePlaceholder: 'First and last name',
    nameHint: 'Independents are people (freelancers, alumni, researchers), so use your own name.',
    isOrg: false,
    needsApproval: false,
  },
];

export const roleCard = (role: Role): RoleCard => ROLE_CARDS.find((r) => r.role === role) ?? ROLE_CARDS[0];

/** Role cards as a real radio group: one tab stop, arrow keys move and select. */
export function RolePicker({ value, onChange, label = 'Choose your role' }: { value: Role; onChange: (r: Role) => void; label?: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + ROLE_CARDS.length) % ROLE_CARDS.length;
    onChange(ROLE_CARDS[next].role);
    refs.current[next]?.focus();
  };

  return (
    <div className="roles" role="radiogroup" aria-label={label}>
      {ROLE_CARDS.map((r, i) => (
        <button
          key={r.role}
          ref={(el) => { refs.current[i] = el; }}
          type="button"
          role="radio"
          aria-checked={value === r.role}
          tabIndex={value === r.role ? 0 : -1}
          onClick={() => onChange(r.role)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={cn('role-card', r.tint, value === r.role && 'on')}
        >
          <span className="ri">{r.icon}</span>
          <b>{r.title}</b>
          <span className="role-desc">{r.desc}</span>
          <span className="rad" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/** Where a signed-in user belongs: the role picker first, then `next`, then their dashboard. */
export function postAuthPath(profile: Profile, next?: string | null): string {
  if (profile.role_chosen === false) return '/choose-role';
  return next || getDashboardPath(profile.creator_type);
}

/**
 * Auth pages (sign-in, join) aren't for people who are already signed in:
 * send them on. `paused` stops it while the page's own submit handler is
 * navigating, so the two never race.
 */
export function useRedirectIfSignedIn(next: string | null, paused: boolean) {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (paused || loading || !user || !profile) return;
    navigate(postAuthPath(profile, next), { replace: true });
  }, [paused, loading, user, profile, next, navigate]);
  return { checking: loading || (!!user && !!profile && !paused) };
}
