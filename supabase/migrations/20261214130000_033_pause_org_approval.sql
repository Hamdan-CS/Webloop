-- 033_pause_org_approval
--
-- WebLoop isn't public yet, so company/university approval (032) is paused:
-- unapproved companies and universities can publish again. Nothing is
-- removed: the trigger, the approval RPCs and the columns all stay. The app
-- side is switched off by ORG_APPROVAL_ENABLED in src/config/features.ts.
--
-- To turn approval on at launch:
--   ALTER TABLE projects ENABLE TRIGGER projects_check_org;
-- and set ORG_APPROVAL_ENABLED = true.

ALTER TABLE projects DISABLE TRIGGER projects_check_org;
