import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { lazy, useEffect } from 'react';
import { Toaster } from 'sonner';
import { AuthPromptProvider } from '@/components/auth/AuthPrompt';
import { LoopLoader } from '@/components/shared/ui/LoopLoader';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { DesignProvider } from '@/design-system/DesignProvider';
import { BadgeSync } from '@/components/app/BadgeSync';
import { MessagesProvider } from '@/components/messaging/MessagesProvider';
import { SiteFrame } from '@/components/layout/SiteFrame';
import { RoleRoute } from '@/components/auth/RoleRoute';
import { getDashboardPath } from '@/utils/roles';
import { GuestOnlyRoute } from '@/components/auth/GuestOnlyRoute';
import { HomeRoute } from '@/components/auth/HomeRoute';
import { GlobalTip } from '@/components/shared/ui/GlobalTip';
import { AuthErrorBanner } from '@/components/auth/AuthErrorBanner';
import { PageTransition } from '@/components/layout/PageTransition';

// Route-level code splitting: each page ships as its own chunk instead of
// one ~1.3MB bundle, so a visitor only downloads the page they land on.
const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const FeedPage = lazy(() => import('@/pages/FeedPage').then((m) => ({ default: m.FeedPage })));
const AdminModerationPage = lazy(() => import('@/pages/AdminModerationPage').then((m) => ({ default: m.AdminModerationPage })));
const ExplorePage = lazy(() => import('@/pages/ExplorePage').then((m) => ({ default: m.ExplorePage })));
const GalleryPage = lazy(() => import('@/pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const CompaniesPage = lazy(() => import('@/pages/CompaniesPage').then((m) => ({ default: m.CompaniesPage })));
const HowItWorksPage = lazy(() => import('@/pages/HowItWorksPage').then((m) => ({ default: m.HowItWorksPage })));
const JoinPage = lazy(() => import('@/pages/JoinPage').then((m) => ({ default: m.JoinPage })));
const SignInPage = lazy(() => import('@/pages/SignInPage').then((m) => ({ default: m.SignInPage })));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const ProjectDetailPage = lazy(() => import('@/pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })));
const CreatorProfilePage = lazy(() => import('@/pages/CreatorProfilePage').then((m) => ({ default: m.CreatorProfilePage })));
const PublishProjectPage = lazy(() => import('@/pages/PublishProjectPage').then((m) => ({ default: m.PublishProjectPage })));
const MyApplicationsPage = lazy(() => import('@/pages/MyApplicationsPage').then((m) => ({ default: m.MyApplicationsPage })));
const TeamPage = lazy(() => import('@/pages/TeamPage').then((m) => ({ default: m.TeamPage })));
const MyInvitationsPage = lazy(() => import('@/pages/MyInvitationsPage').then((m) => ({ default: m.MyInvitationsPage })));
const MyProjectsPage = lazy(() => import('@/pages/MyProjectsPage').then((m) => ({ default: m.MyProjectsPage })));
const EditProfilePage = lazy(() => import('@/pages/EditProfilePage').then((m) => ({ default: m.EditProfilePage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const MessagesPage = lazy(() => import('@/pages/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const ChooseRolePage = lazy(() => import('@/pages/ChooseRolePage').then((m) => ({ default: m.ChooseRolePage })));
const BuildProfilePage = lazy(() => import('@/pages/BuildProfilePage').then((m) => ({ default: m.BuildProfilePage })));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const StudentDashboard = lazy(() => import('@/pages/dashboards/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const CompanyDashboard = lazy(() => import('@/pages/dashboards/CompanyDashboard').then((m) => ({ default: m.CompanyDashboard })));
const IndependentDashboard = lazy(() => import('@/pages/dashboards/IndependentDashboard').then((m) => ({ default: m.IndependentDashboard })));
const UniversityDashboard = lazy(() => import('@/pages/dashboards/UniversityDashboard').then((m) => ({ default: m.UniversityDashboard })));

/**
 * Students get the same rich wizard used at signup (university/major/skills
 * fields the plain settings form doesn't have), reused in "edit" mode.
 * Company/university accounts have no use for those student-only fields, so
 * they keep the plain settings form.
 */
function SettingsRoute() {
  const { profile, loading } = useAuth();
  if (loading) return <RouteLoading />;
  if (profile?.creator_type === 'student') return <BuildProfilePage mode="edit" />;
  return <EditProfilePage />;
}

/**
 * My Projects / My Applications now live inline on the student dashboard
 * (Projects and Requests tabs), with fuller functionality than these standalone
 * pages had (owner status/delete controls, join-request accept/decline). A
 * student/team account is sent straight there; company/university accounts
 * keep using these pages as before, since that merge is student-dashboard-only.
 */
function MyProjectsRoute() {
  const { loading } = useAuth();
  if (loading) return <RouteLoading />;
  // every role gets the projects page (owned + joined); students used to be
  // sent back to their dashboard, which left the sidebar's Projects link with no page
  return <MyProjectsPage />;
}

function MyApplicationsRoute() {
  const { profile, loading } = useAuth();
  if (loading) return <RouteLoading />;
  if (profile && profile.creator_type === 'student') {
    return <Navigate to="/dashboard/student" replace />;
  }
  return <MyApplicationsPage />;
}

function RouteLoading() {
  return (
    <div className="flex h-[60vh] items-center justify-center">
      <LoopLoader size={24} />
    </div>
  );
}

/**
 * Google OAuth signs a brand-new user in the same way it signs a returning
 * one back in — there's no separate "signup" step to hook a redirect into.
 * A page reload that restores a persisted session fires 'INITIAL_SESSION',
 * not 'SIGNED_IN', so gating on a genuine 'SIGNED_IN' event first rules out
 * "just reopened the app" and leaves only an interactive sign-in just now.
 * Within that, comparing the auth user's created_at and last_sign_in_at
 * (near-identical only on that very first session ever) isolates a true
 * first-time signup from a returning user signing back in via Google.
 */
function NewStudentOnboardingRedirect() {
  const { user, profile, loading, authEvent } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user || !profile) return;
    if (authEvent !== 'SIGNED_IN') return;
    if (profile.creator_type !== 'student') return;
    if (profile.role_chosen === false) return; // RoleChoiceRedirect goes first
    if (location.pathname === '/build-profile' || location.pathname === '/choose-role') return;

    const seenKey = `wl_build_profile_seen_${user.id}`;
    if (sessionStorage.getItem(seenKey)) return;

    const createdAt = new Date(user.created_at).getTime();
    const lastSignInAt = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : createdAt;
    const isFreshSignup = Math.abs(lastSignInAt - createdAt) < 10_000;

    sessionStorage.setItem(seenKey, '1');
    if (isFreshSignup) navigate('/build-profile', { replace: true });
  }, [loading, user, profile, authEvent, location.pathname, navigate]);

  return null;
}

/** React Router doesn't reset scroll position on navigation (it's an SPA —
 * the browser never reloads), so without this, clicking a card from deep
 * down a long page (e.g. the scroll-heavy home page) lands on the new page
 * still scrolled to that same pixel offset, looking like it "opened at the
 * bottom". Skip it on same-page hash jumps so in-page anchors still work. */
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

/** /dashboard → the signed-in user's own dashboard (used by notification links). */
function DashboardRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return <RouteLoading />;
  if (!user || !profile) return <Navigate to="/signin" state={{ from: '/dashboard' }} replace />;
  return <Navigate to={getDashboardPath(profile.creator_type)} replace />;
}

/** A new Google account must pick its account type before anything else (migration 032). */
function RoleChoiceRedirect() {
  const { profile, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || profile?.role_chosen !== false) return;
    if (location.pathname === '/choose-role') return;
    navigate('/choose-role', { replace: true });
  }, [loading, profile?.role_chosen, location.pathname, navigate]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <DesignProvider>
        <AuthProvider>
          <AuthPromptProvider>
          <MessagesProvider>
          <ScrollToTop />
          <RoleChoiceRedirect />
          <NewStudentOnboardingRedirect />
          <SiteFrame>
              <AuthErrorBanner />
              <PageTransition fallback={<RouteLoading />}>
                <Routes>
                  <Route path="/" element={<HomeRoute><HomePage /></HomeRoute>} />
                  <Route path="/feed" element={<FeedPage />} />
                  <Route path="/admin/moderation" element={<AdminModerationPage />} />
                  <Route path="/explore" element={<ExplorePage />} />
                  <Route path="/gallery" element={<GalleryPage />} />
                  <Route path="/companies" element={<CompaniesPage />} />
                  <Route path="/how-it-works" element={<GuestOnlyRoute><HowItWorksPage /></GuestOnlyRoute>} />
                  <Route path="/join" element={<JoinPage />} />
                  <Route path="/signin" element={<SignInPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/projects/:slug" element={<ProjectDetailPage />} />
                  <Route path="/creators/:handle" element={<CreatorProfilePage />} />
                  <Route path="/teams/:slug" element={<TeamPage />} />
                  <Route path="/publish" element={<PublishProjectPage />} />
                  <Route path="/my-applications" element={<MyApplicationsRoute />} />
                  <Route path="/my-invitations" element={<MyInvitationsPage />} />
                  <Route path="/my-projects" element={<MyProjectsRoute />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/messages" element={<MessagesPage />} />
                  <Route path="/messages/:conversationId" element={<MessagesPage />} />
                  <Route path="/settings/profile" element={<SettingsRoute />} />
                  <Route path="/choose-role" element={<ChooseRolePage />} />
                  <Route path="/build-profile" element={<BuildProfilePage />} />
                  <Route path="/dashboard" element={<DashboardRedirect />} />
                  <Route path="/dashboard/student" element={<RoleRoute allowed={['student']}><StudentDashboard /></RoleRoute>} />
                  <Route path="/dashboard/company" element={<RoleRoute allowed={['company']}><CompanyDashboard /></RoleRoute>} />
                  <Route path="/dashboard/university" element={<RoleRoute allowed={['university']}><UniversityDashboard /></RoleRoute>} />
                  <Route path="/dashboard/independent" element={<RoleRoute allowed={['independent']}><IndependentDashboard /></RoleRoute>} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </PageTransition>
          </SiteFrame>
          <BadgeSync />
          <GlobalTip />
          <Toaster theme="light" position="bottom-center" />
          </MessagesProvider>
          </AuthPromptProvider>
        </AuthProvider>
      </DesignProvider>
    </BrowserRouter>
  );
}

export default App;
