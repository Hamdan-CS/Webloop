-- 032_org_approval_and_role_choice
--
-- 1. Company / University approval.
--    Anyone could sign up as a company or university and publish (even paid)
--    projects straight away. profiles.verified already exists, is admin-only
--    (no client UPDATE grant since 005) and drives the check badge, so it now
--    also gates publishing: an unapproved company/university can save drafts
--    but can't open a project (published / recruiting / in_progress) until a
--    WebLoop admin approves it. Accounts ask for approval with their website
--    and a short note; admins approve or decline from the moderation page.
--
-- 2. Role choice for Google sign-ups.
--    Google OAuth can't carry our creator_type metadata, so every new Google
--    account silently became a student, and creator_type can't be changed
--    from the client. New OAuth accounts now start with role_chosen = false;
--    the app sends them to /choose-role, and choose_initial_role() sets the
--    role exactly once. Company/University picked here still need approval (1).

-- ============================================================
-- 1. Columns
-- ============================================================
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS role_chosen boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS org_website text,
  ADD COLUMN IF NOT EXISTS org_verification_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS org_verification_note text;
-- no UPDATE grants: written only by the RPCs below

-- ============================================================
-- 2. Signup trigger: OAuth accounts without a role must choose one
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  base_handle text;
  final_handle text;
  suffix int := 0;
  v_creator_type text;
  v_display_name text;
  v_avatar_url text;
  v_role_chosen boolean;
BEGIN
  v_display_name := COALESCE(
    NEW.raw_user_meta_data->>'display_name',
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1)
  );
  v_avatar_url := COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture'
  );

  base_handle := lower(regexp_replace(v_display_name, '[^a-zA-Z0-9]+', '-', 'g'));
  base_handle := trim(both '-' from base_handle);
  IF base_handle = '' THEN
    base_handle := 'user';
  END IF;

  final_handle := base_handle;
  WHILE EXISTS (SELECT 1 FROM profiles WHERE handle = final_handle) LOOP
    suffix := suffix + 1;
    final_handle := base_handle || '-' || suffix::text;
  END LOOP;

  -- a role sent by our own sign-up form counts as chosen; an OAuth sign-up
  -- (no creator_type in metadata) starts as a student until the user picks
  v_role_chosen := (NEW.raw_user_meta_data ? 'creator_type')
    OR coalesce(NEW.raw_app_meta_data->>'provider', 'email') = 'email';

  v_creator_type := COALESCE(NEW.raw_user_meta_data->>'creator_type', 'student');
  IF v_creator_type NOT IN ('student', 'company', 'university', 'independent') THEN
    v_creator_type := 'student';
  END IF;

  INSERT INTO profiles (id, user_id, display_name, handle, creator_type, avatar_url, is_demo, role_chosen)
  VALUES (
    gen_random_uuid(),
    NEW.id,
    v_display_name,
    final_handle,
    v_creator_type,
    v_avatar_url,
    false,
    v_role_chosen
  );

  RETURN NEW;
END;
$function$;

-- ============================================================
-- 3. choose_initial_role: once, for accounts that haven't chosen yet
-- ============================================================
CREATE OR REPLACE FUNCTION public.choose_initial_role(p_role text, p_display_name text DEFAULT NULL)
RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o profiles;
  v_name text := nullif(btrim(coalesce(p_display_name, '')), '');
BEGIN
  SELECT * INTO o FROM profiles WHERE user_id = auth.uid();
  IF o.id IS NULL THEN RAISE EXCEPTION 'NO_PROFILE'; END IF;
  IF o.role_chosen THEN RAISE EXCEPTION 'ROLE_ALREADY_CHOSEN'; END IF;
  IF p_role NOT IN ('student', 'company', 'university', 'independent') THEN RAISE EXCEPTION 'INVALID_ROLE'; END IF;
  IF v_name IS NOT NULL AND char_length(v_name) > 80 THEN RAISE EXCEPTION 'NAME_TOO_LONG'; END IF;

  UPDATE profiles
  SET creator_type = p_role,
      role_chosen = true,
      display_name = coalesce(v_name, display_name),
      updated_at = now()
  WHERE id = o.id
  RETURNING * INTO o;
  RETURN o;
END;
$$;
REVOKE ALL ON FUNCTION public.choose_initial_role(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.choose_initial_role(text, text) TO authenticated;

-- ============================================================
-- 4. Unapproved companies/universities can't open projects
-- ============================================================
CREATE OR REPLACE FUNCTION public.check_org_project()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o profiles;
  v_open_statuses text[] := ARRAY['published', 'recruiting', 'in_progress'];
BEGIN
  SELECT * INTO o FROM profiles WHERE id = NEW.owner_id;
  IF o.creator_type NOT IN ('company', 'university') OR o.verified OR o.is_demo THEN RETURN NEW; END IF;
  IF NEW.status = ANY (v_open_statuses)
     AND (TG_OP = 'INSERT' OR NOT (OLD.status = ANY (v_open_statuses))) THEN
    RAISE EXCEPTION 'ORG_NOT_VERIFIED';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_check_org ON projects;
CREATE TRIGGER projects_check_org BEFORE INSERT OR UPDATE OF status ON projects
  FOR EACH ROW EXECUTE FUNCTION public.check_org_project();

-- ============================================================
-- 5. Approval requests
-- ============================================================
CREATE OR REPLACE FUNCTION public.request_org_verification(p_website text, p_note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o profiles;
  v_site text := btrim(coalesce(p_website, ''));
BEGIN
  SELECT * INTO o FROM profiles WHERE id = public.current_profile_id();
  IF o.id IS NULL OR o.creator_type NOT IN ('company', 'university') THEN RAISE EXCEPTION 'ONLY_ORGS'; END IF;
  IF o.verified THEN RAISE EXCEPTION 'ALREADY_VERIFIED'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = o.user_id AND email_confirmed_at IS NOT NULL) THEN
    RAISE EXCEPTION 'EMAIL_NOT_CONFIRMED';
  END IF;
  IF v_site !~* '^https?://[^\s/]+\.[^\s]+$' OR char_length(v_site) > 200 THEN RAISE EXCEPTION 'INVALID_WEBSITE'; END IF;
  IF char_length(btrim(coalesce(p_note, ''))) < 10 THEN RAISE EXCEPTION 'NOTE_TOO_SHORT'; END IF;
  UPDATE profiles
  SET org_website = v_site,
      org_verification_note = left(btrim(p_note), 600),
      org_verification_requested_at = now()
  WHERE id = o.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_org_requests()
RETURNS TABLE(profile_id uuid, display_name text, handle text, avatar_url text, creator_type text,
              email text, website text, note text, requested_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'NOT_ADMIN'; END IF;
  RETURN QUERY
    SELECT p.id, p.display_name, p.handle, p.avatar_url, p.creator_type,
           u.email::text, p.org_website, p.org_verification_note, p.org_verification_requested_at
    FROM profiles p
    JOIN auth.users u ON u.id = p.user_id
    WHERE p.creator_type IN ('company', 'university')
      AND p.org_verification_requested_at IS NOT NULL
      AND NOT p.verified
    ORDER BY p.org_verification_requested_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_verify_org(p_profile_id uuid, p_approve boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin() THEN RAISE EXCEPTION 'NOT_ADMIN'; END IF;
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = p_profile_id AND creator_type IN ('company', 'university')) THEN
    RAISE EXCEPTION 'NOT_ORG';
  END IF;
  IF p_approve THEN
    UPDATE profiles SET verified = true WHERE id = p_profile_id;
  ELSE
    UPDATE profiles SET verified = false, org_verification_requested_at = NULL WHERE id = p_profile_id;
  END IF;
  INSERT INTO notifications (recipient_id, type, payload)
  VALUES (p_profile_id, CASE WHEN p_approve THEN 'org_verified' ELSE 'org_declined' END, '{}'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.request_org_verification(text, text) FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_list_org_requests() FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_verify_org(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_org_verification(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_org_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_verify_org(uuid, boolean) TO authenticated;
