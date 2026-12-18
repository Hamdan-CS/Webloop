import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Bookmark, PenLine, X } from 'lucide-react';
import { fetchProjects } from '@/services/api';
import { statusLabel } from '@/utils/labels';
import { Button } from '@/components/shared/ui/Button';
import type { Project } from '@/types';
import type { Post } from '../types';

interface GuestSidebarProps {
  posts: Post[] | null;
  activeTag: string | null;
  onTag: (tag: string | null) => void;
}

const PERKS = [
  { icon: Heart, text: 'Like the posts you enjoy' },
  { icon: MessageCircle, text: 'Comment and ask questions' },
  { icon: Bookmark, text: 'Save guides for later' },
  { icon: PenLine, text: 'Share what you are building' },
];

/** Desktop-only right column for signed-out visitors on /feed. */
export function GuestSidebar({ posts, activeTag, onTag }: GuestSidebarProps) {
  const [projects, setProjects] = useState<Project[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProjects({ sort: 'most_active' })
      .then((r) => { if (alive) setProjects(r.slice(0, 4)); })
      .catch(() => { if (alive) setProjects([]); });
    return () => { alive = false; };
  }, []);

  // topics that appear in the posts guests can see, most used first
  const counts = new Map<string, number>();
  for (const p of posts ?? []) for (const t of p.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  const topics = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-24 flex max-h-[calc(100dvh-7rem)] flex-col gap-4 overflow-y-auto overscroll-contain pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-lenis-prevent>
        <section className="wl-gside rounded-2xl p-5">
          <h2 className="heading text-base">Join the conversation</h2>
          <p className="mt-1 text-sm text-slate-500">A free account lets you take part, not just read.</p>
          <ul className="mt-4 flex flex-col gap-2.5">
            {PERKS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 text-sm text-slate-600">
                <Icon size={15} className="shrink-0 text-accent-500" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-col gap-2">
            <Link to="/join"><Button className="w-full">Join WebLoop, it's free</Button></Link>
            <Link to="/signin" state={{ from: '/feed' }} className="text-center text-sm font-medium text-slate-600 hover:underline">
              I already have an account
            </Link>
          </div>
        </section>

        {topics.length > 0 && (
          <section className="wl-gside rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="heading text-base">Topics</h2>
              {activeTag && (
                <button type="button" onClick={() => onTag(null)} className="flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800">
                  <X size={12} /> Clear
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {topics.map(([tag, n]) => (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={activeTag === tag}
                  onClick={() => onTag(activeTag === tag ? null : tag)}
                  className="fp-tag"
                  style={activeTag === tag ? { background: 'var(--feed-teal)', color: '#fff' } : undefined}
                >
                  #{tag} <span style={{ opacity: 0.6 }}>{n}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="wl-gside rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="heading text-base">Trending projects</h2>
            <Link to="/explore" className="text-xs font-medium text-accent-500 hover:underline">See all</Link>
          </div>
          {projects === null ? (
            <div className="mt-3 flex flex-col gap-2">
              {[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/5" />)}
            </div>
          ) : projects.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No active projects yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link to={`/projects/${p.slug}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-black/5">
                    {p.cover_image_url
                      ? <img src={p.cover_image_url} alt="" className="h-9 w-9 shrink-0 rounded-md object-cover" />
                      : <span className="h-9 w-9 shrink-0 rounded-md bg-accent-500/15" aria-hidden="true" />}
                    <span className="min-w-0">
                      <b className="block truncate text-sm font-semibold text-slate-800">{p.title}</b>
                      <small className="block truncate text-xs text-slate-500">{p.summary ?? statusLabel[p.status]}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
