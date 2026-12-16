import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/shared/ui/Button';

/** Shown above the feed for signed-out visitors: they can read, not take part. */
export function GuestBanner() {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 wl-gside rounded-xl px-4 py-3 text-sm">
      <p className="text-slate-500">
        You're browsing as a guest. <span className="text-slate-700">Join free to like, comment, save and post.</span>
      </p>
      <div className="flex items-center gap-3">
        <Link to="/signin" state={{ from: '/feed' }} className="font-medium text-slate-600 hover:underline">Sign in</Link>
        <Link to="/join" className="font-medium text-accent-500 hover:underline">Join WebLoop</Link>
      </div>
    </div>
  );
}

/** Join call-to-action under the last guest post. */
export function GuestJoinGate() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
      <h3 className="heading text-xl">Want to join the conversation?</h3>
      <p className="max-w-sm text-sm text-slate-400">
        Create a free account to see older posts, like and save them, comment, and share what you're building.
      </p>
      <div className="flex gap-3">
        <Button onClick={() => navigate('/join')}>Join the Platform</Button>
        <Button variant="secondary" onClick={() => navigate('/signin', { state: { from: '/feed' } })}>
          Sign In
        </Button>
      </div>
    </div>
  );
}
