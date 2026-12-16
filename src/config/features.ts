/**
 * Company / University approval (migration 032).
 *
 * Off while WebLoop isn't public yet: companies and universities can publish
 * straight away and no approval screens are shown. The code stays in place.
 *
 * To turn it on at launch:
 *   1. set this to true;
 *   2. in Supabase run: ALTER TABLE projects ENABLE TRIGGER projects_check_org;
 *      (migration 033 disabled it).
 */
export const ORG_APPROVAL_ENABLED = false;
