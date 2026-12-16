/**
 * Supabase appends OAuth/email-link failures (e.g. invalid provider secret,
 * redirect URI mismatch, expired recovery link) as `error`/`error_description`
 * params on the redirect back to the app, either in the query string or the
 * URL hash depending on the flow. Nothing previously read these, so a failed
 * Google sign-in silently landed on the home page with no explanation.
 */
export function consumeAuthErrorFromUrl(): string | null {
  if (typeof window === 'undefined') return null;

  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(window.location.search);

  const description = hashParams.get('error_description') || queryParams.get('error_description');
  const code = hashParams.get('error') || hashParams.get('error_code') || queryParams.get('error') || queryParams.get('error_code');

  if (!description && !code) return null;

  queryParams.delete('error');
  queryParams.delete('error_code');
  queryParams.delete('error_description');
  const remainingQuery = queryParams.toString();
  const cleanUrl = window.location.pathname + (remainingQuery ? `?${remainingQuery}` : '');
  window.history.replaceState(null, '', cleanUrl);

  return description ? decodeURIComponent(description.replace(/\+/g, ' ')) : `Sign-in failed: ${code}`;
}

/**
 * Where to send someone after they sign in. Only same-site paths are allowed
 * (a `next=//evil.com` or `next=https://…` value would be an open redirect),
 * and the auth pages themselves are skipped so nobody loops back to /signin.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  const path = raw.split(/[?#]/)[0];
  if (['/signin', '/join', '/forgot-password', '/reset-password', '/choose-role'].includes(path)) return null;
  return raw;
}

/** Supabase auth errors rewritten in plain words. Unknown ones pass through. */
export function friendlyAuthError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('invalid login credentials')) return 'That email and password don’t match. Check them and try again, or reset your password.';
  if (m.includes('email not confirmed')) return 'Confirm your email first: open the link we sent to your inbox, then sign in.';
  if (m.includes('user already registered') || m.includes('already been registered')) return 'An account with this email already exists. Sign in instead, or reset your password.';
  if (m.includes('password should be at least') || m.includes('weak password')) return 'Choose a stronger password: at least 8 characters, with letters and numbers.';
  if (m.includes('unable to validate email') || m.includes('invalid format')) return 'Enter a valid email address.';
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('security purposes')) return 'Too many attempts. Wait a minute and try again.';
  if (m.includes('failed to fetch') || m.includes('network')) return 'Can’t reach WebLoop right now. Check your connection and try again.';
  if (m.includes('signups not allowed')) return 'New sign-ups are closed right now.';
  return raw;
}

/** Simple password strength: 0 (too short) to 3 (strong). */
export function passwordStrength(pw: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (pw.length < 8) return { score: 0, label: 'Too short: use at least 8 characters' };
  let kinds = 0;
  if (/[a-z]/.test(pw)) kinds++;
  if (/[A-Z]/.test(pw)) kinds++;
  if (/\d/.test(pw)) kinds++;
  if (/[^A-Za-z0-9]/.test(pw)) kinds++;
  if (pw.length >= 12 && kinds >= 3) return { score: 3, label: 'Strong' };
  if (kinds >= 2) return { score: 2, label: 'Good' };
  return { score: 1, label: 'Weak: mix letters, numbers or symbols' };
}
