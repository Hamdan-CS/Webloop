-- 035: the team owner can delete a team for good.
-- Deleting the row cascades (existing FKs): team_members, invitations and the
-- team's conversations go with it; projects keep existing and become
-- personal (projects.team_id ON DELETE SET NULL).

CREATE OR REPLACE FUNCTION public.delete_team(p_team_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_team_owner(p_team_id) THEN
    RAISE EXCEPTION 'NOT_TEAM_OWNER';
  END IF;
  DELETE FROM teams WHERE id = p_team_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_team(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_team(uuid) TO authenticated;
