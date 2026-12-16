-- 034: open the feed to guests.
-- get_guest_feed() used to return only the 2 newest public posts (plus pins).
-- Guests now see a real feed: up to p_limit (default 20) public posts.
-- Same row shape as 031; read-only, public ('everyone') posts only.
-- The client still sends every action (like, save, comment, try, post) to /join.

DROP FUNCTION IF EXISTS public.get_guest_feed();

CREATE OR REPLACE FUNCTION public.get_guest_feed(p_limit integer DEFAULT 20)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH pinned AS (
    SELECT p.id, p.pinned_rank AS rank
    FROM posts p
    WHERE p.visibility = 'everyone' AND p.removed_at IS NULL
      AND p.pinned_rank IS NOT NULL AND p.pinned_until > now()
  ),
  latest AS (
    SELECT p.id, NULL::smallint AS rank
    FROM posts p
    WHERE p.visibility = 'everyone' AND p.removed_at IS NULL
      AND p.id NOT IN (SELECT id FROM pinned)
    ORDER BY p.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50)
  ),
  picked AS (
    SELECT id, rank FROM pinned
    UNION ALL
    SELECT id, rank FROM latest
  )
  SELECT COALESCE(jsonb_agg(row ORDER BY sort_rank, created_at DESC), '[]'::jsonb) FROM (
    SELECT
      COALESCE(k.rank, 99) AS sort_rank,
      p.created_at,
      jsonb_build_object(
        'id', p.id,
        'post_type', p.post_type,
        'title', p.title,
        'body', p.body,
        'steps', p.steps,
        'tags', p.tags,
        'like_count', p.like_count,
        'comment_count', p.comment_count,
        'is_verified', p.is_verified,
        'pinned_rank', k.rank,
        'created_at', p.created_at,
        'author', jsonb_build_object(
          'id', a.id,
          'display_name', a.display_name,
          'handle', a.handle,
          'avatar_url', a.avatar_url,
          'creator_type', a.creator_type
        ),
        'images', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', pi.id,
            'path', pi.path,
            'position', pi.position,
            'caption', pi.caption,
            'command', pi.command,
            'link_url', pi.link_url,
            'link_label', pi.link_label
          ) ORDER BY pi.position)
          FROM post_images pi WHERE pi.post_id = p.id
        ), '[]'::jsonb)
      ) AS row
    FROM picked k
    JOIN posts p ON p.id = k.id
    JOIN profiles a ON a.id = p.author_id
  ) rows;
$$;

REVOKE EXECUTE ON FUNCTION public.get_guest_feed(integer) FROM public;
GRANT EXECUTE ON FUNCTION public.get_guest_feed(integer) TO anon, authenticated;
