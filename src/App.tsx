import { useCallback, useEffect, useState } from 'react';
import {
  Contrast,
  Home,
  LogIn,
  LogOut,
  Menu,
  RotateCcw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import {
  acceptClaim,
  cancelRequest,
  claimRequest,
  clearAuthSession,
  createAvailabilityWindow,
  createRequest,
  declineClaim,
  deleteAccountAndData,
  deleteAvailabilityWindow,
  dismissAlert,
  dismissAllAlerts,
  ensureAuthSession,
  getCoordinatorOverview,
  getMySchedule,
  getProfileById,
  getReminderPreferences,
  getRequestDetail,
  listAvailabilityWindows,
  listCoordinatorAuditLogs,
  listDemoProfiles,
  listMyAlerts,
  listOpenRequests,
  listStudentRequests,
  markRequestCompleted,
  reportProblem,
  resetDemoStore,
  setAvailabilityWindowNotify,
  setDemoSimulatedError,
  setVolunteerVerification,
  submitFeedback,
  updateDemoProfileSafeguards,
  updateProfilePreferences,
  updateReminderPreferences,
  withdrawClaim,
} from './data/repository';
import { STRINGS } from './i18n/strings';
import type {
  AppLanguage,
  AvailabilityWindow,
  CandidateRankResult,
  Claim,
  ClaimWithVolunteer,
  CoordinatorAuditLog,
  CoordinatorOverview,
  CreateAvailabilityInput,
  CreateRequestInput,
  ExamRequest,
  HardFilterResult,
  InAppAlert,
  ProblemReport,
  Profile,
  PublicProfile,
  ReminderPreferences,
  RequestDetail,
  RequestFilters,
  ScheduleItem,
  SubmitFeedbackInput,
  TextSizeScale,
  UpdateProfilePreferencesInput,
  UserRole,
} from './types/schema';
import { AccessibilityStatementModal } from './components/AccessibilityStatementModal';
import { DeleteAccountModal } from './components/ActionModals';
import { AuthModal } from './components/AuthModals';
import { CoordinatorDashboardView } from './components/CoordinatorDashboardView';
import { CreateRequestForm } from './components/CreateRequestForm';
import { OnboardingScreen } from './components/OnboardingScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { PublicLandingPage } from './components/PublicLandingPage';
import { RequestDetailView } from './components/RequestDetailView';
import { ScheduleView } from './components/ScheduleView';
import { StudentRequestsView } from './components/StudentRequestsView';
import { VolunteerAvailabilityView } from './components/VolunteerAvailabilityView';
import { VolunteerBrowseView } from './components/VolunteerBrowseView';
import { NotFoundView } from './components/NotFoundView';

type ActiveScreen =
  | 'landing'
  | 'onboarding'
  | 'student_requests'
  | 'student_create'
  | 'volunteer_browse'
  | 'volunteer_availability'
  | 'schedule'
  | 'coordinator_dashboard'
  | 'request_detail';

const HC_STORAGE_KEY = 'scribematch_high_contrast';
const LANG_STORAGE_KEY = 'scribematch_language';
const TEXT_SIZE_STORAGE_KEY = 'scribematch_text_size';

export default function App() {
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(HC_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [textSize, setTextSize] = useState<TextSizeScale>(() => {
    try {
      const saved = window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
      if (saved === 'large' || saved === 'xl') return saved;
      return 'normal';
    } catch {
      return 'normal';
    }
  });

  const [demoProfiles, setDemoProfiles] = useState<Profile[]>([]);
  const [activeProfile, setActiveProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<ActiveScreen>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'student_requests' : 'landing';
  });
  const [returnScreen, setReturnScreen] = useState<ActiveScreen>('student_requests');
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'register' | 'recover' | 'demo'>('signin');
  const [authModalPreferredRole, setAuthModalPreferredRole] = useState<'student' | 'volunteer'>('student');
  const [accessibilityModalOpen, setAccessibilityModalOpen] = useState<boolean>(false);
  const [coordinatorAuditLogs, setCoordinatorAuditLogs] = useState<CoordinatorAuditLog[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  useEffect(() => {
    const titles: Record<ActiveScreen, string> = {
      landing: 'ScribeMatch — Accessible Exam Scribe Coordination',
      onboarding: 'Sign In & Setup — ScribeMatch',
      student_requests: 'My Exam Requests — ScribeMatch',
      student_create: 'Post Exam Request — ScribeMatch',
      volunteer_browse: 'Open Exam Requests — ScribeMatch',
      volunteer_availability: 'Volunteer Availability — ScribeMatch',
      schedule: 'My Exam Schedule — ScribeMatch',
      coordinator_dashboard: 'Coordinator Overview & Verification — ScribeMatch',
      request_detail: 'Exam Request Details — ScribeMatch',
    };
    document.title = titles[screen] ?? 'ScribeMatch — Accessible Exam Scribe Coordination';
  }, [screen]);

  // Screen data states
  const [studentItems, setStudentItems] = useState<
    Array<{ request: ExamRequest; claims: ClaimWithVolunteer[] }>
  >([]);
  const [browseItems, setBrowseItems] = useState<
    Array<{
      request: ExamRequest;
      student: PublicProfile;
      myClaim: Claim | null;
      eligibility: HardFilterResult | null;
      matchRank: CandidateRankResult | null;
      matchesAvailability: boolean;
    }>
  >([]);
  const [availabilityWindows, setAvailabilityWindows] = useState<AvailabilityWindow[]>([]);
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPreferences | null>(null);
  const [scheduleItems, setScheduleItems] = useState<ScheduleItem[]>([]);
  const [coordinatorOverview, setCoordinatorOverview] = useState<CoordinatorOverview | null>(null);
  const [busyVolunteerId, setBusyVolunteerId] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<InAppAlert[]>([]);
  const [filters, setFilters] = useState<RequestFilters>({});
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [requestDetail, setRequestDetail] = useState<RequestDetail | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Live announcements for screen readers
  const [liveMessage, setLiveMessage] = useState<string>('');
  const [assertiveMessage, setAssertiveMessage] = useState<string>('');

  const announce = useCallback((msg: string, assertive = false) => {
    if (assertive) {
      setAssertiveMessage('');
      setTimeout(() => setAssertiveMessage(msg), 20);
    } else {
      setLiveMessage('');
      setTimeout(() => setLiveMessage(msg), 20);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    try {
      window.localStorage.setItem(HC_STORAGE_KEY, String(highContrast));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('text-scale-large', textSize === 'large');
    document.documentElement.classList.toggle('text-scale-xl', textSize === 'xl');
    try {
      window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, textSize);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [textSize]);

  // Initial load of demo profiles
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const profiles = await listDemoProfiles();
      if (cancelled) return;
      setDemoProfiles(profiles);

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        const defaultStudent = profiles.find((p) => p.role === 'student') ?? profiles[0] ?? null;
        if (defaultStudent && !cancelled) {
          await ensureAuthSession(defaultStudent.id);
        }
        if (cancelled) return;
        setActiveProfile(defaultStudent);
        setScreen('student_requests');
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadScreenData = useCallback(async () => {
    if (!activeProfile || screen === 'landing' || screen === 'onboarding' || screen === 'student_create') {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const userAlerts = await listMyAlerts(activeProfile.id);
      setAlerts(userAlerts);

      if (screen === 'student_requests') {
        const data = await listStudentRequests(activeProfile.id);
        setStudentItems(data);
      } else if (screen === 'volunteer_browse') {
        const data = await listOpenRequests(filters, activeProfile.id);
        setBrowseItems(data);
      } else if (screen === 'volunteer_availability') {
        const [wins, prefs] = await Promise.all([
          listAvailabilityWindows(activeProfile.id),
          getReminderPreferences(activeProfile.id),
        ]);
        setAvailabilityWindows(wins);
        setReminderPrefs(prefs);
      } else if (screen === 'schedule') {
        const role = activeProfile.role === 'volunteer' ? 'volunteer' : 'student';
        const [data, prefs] = await Promise.all([
          getMySchedule(activeProfile.id, role),
          getReminderPreferences(activeProfile.id),
        ]);
        setScheduleItems(data);
        setReminderPrefs(prefs);
      } else if (screen === 'coordinator_dashboard') {
        const [overview, logs] = await Promise.all([
          getCoordinatorOverview(activeProfile.id),
          listCoordinatorAuditLogs(activeProfile.id),
        ]);
        setCoordinatorOverview(overview);
        setCoordinatorAuditLogs(logs);
      } else if (screen === 'request_detail' && selectedRequestId) {
        const detail = await getRequestDetail(selectedRequestId, activeProfile.id);
        setRequestDetail(detail);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load data.';
      setError(msg);
      announce(msg, true);
    } finally {
      setLoading(false);
    }
  }, [activeProfile, screen, filters, selectedRequestId, announce]);

  useEffect(() => {
    loadScreenData();
  }, [loadScreenData]);

  const defaultScreenForRole = (role: UserRole): ActiveScreen => {
    if (role === 'volunteer') return 'volunteer_browse';
    if (role === 'coordinator') return 'coordinator_dashboard';
    return 'student_requests';
  };

  const handleOnboardingComplete = async (
    chosenProfile: Profile,
    guardianManaged: boolean,
    guardianName: string
  ) => {
    try {
      const updated = await updateDemoProfileSafeguards(chosenProfile.id, {
        is_adult_confirmed: chosenProfile.role === 'volunteer' ? true : chosenProfile.is_adult_confirmed,
        is_minor_guardian_account: chosenProfile.role === 'student' ? guardianManaged : false,
        guardian_name: chosenProfile.role === 'student' && guardianManaged ? guardianName : null,
      });
      const freshProfiles = await listDemoProfiles();
      setDemoProfiles(freshProfiles);
      setActiveProfile(updated);
      setScreen(defaultScreenForRole(updated.role));
      setSelectedRequestId(null);
      announce(`Signed in as ${updated.display_name}.`);
    } catch (err) {
      announce(err instanceof Error ? err.message : 'Could not complete setup.', true);
    }
  };

  const handleRoleSwitch = async (role: UserRole, specificProfileId?: string) => {
    const profiles = demoProfiles.length > 0 ? demoProfiles : await listDemoProfiles();
    const target = specificProfileId
      ? profiles.find((p) => p.id === specificProfileId)
      : profiles.find((p) => p.role === role);

    if (!target) return;
    await ensureAuthSession(target.id);
    const latest = (await getProfileById(target.id)) ?? target;
    setActiveProfile(latest);
    setSelectedRequestId(null);
    setError(null);
    setScreen(defaultScreenForRole(latest.role));
    announce(`Switched to ${latest.role} view: ${latest.display_name}.`);
  };

  const handleOpenDetail = (requestId: string, from: ActiveScreen) => {
    setReturnScreen(from);
    setSelectedRequestId(requestId);
    setScreen('request_detail');
  };

  const handleCreateRequestSubmit = async (input: CreateRequestInput) => {
    if (!activeProfile) return;
    const created = await createRequest(activeProfile.id, input);
    setScreen('student_requests');
    announce(`Exam request "${created.exam_name}" posted and now visible to volunteers.`);
  };

  const handleClaimRequest = async (requestId: string, eligibilityConfirmed: boolean) => {
    if (!activeProfile) return;
    try {
      await claimRequest(requestId, activeProfile.id, eligibilityConfirmed);
      await loadScreenData();
      announce('Claim submitted! Waiting for the student or guardian to accept.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Claim blocked.';
      announce(msg, true);
      throw err;
    }
  };

  const handleAcceptClaim = async (claimId: string) => {
    if (!activeProfile) return;
    const result = await acceptClaim(claimId, activeProfile.id);
    await loadScreenData();
    announce(
      `Claim accepted for ${result.request.exam_name}. Counterparty contact details are now visible.`
    );
  };

  const handleDeclineClaim = async (claimId: string) => {
    if (!activeProfile) return;
    await declineClaim(claimId, activeProfile.id);
    await loadScreenData();
    announce('Volunteer claim declined.');
  };

  const handleWithdrawClaim = async (claimId: string, reason: string) => {
    if (!activeProfile) return;
    const updatedReq = await withdrawClaim(claimId, activeProfile.id, reason);
    await loadScreenData();
    announce(
      updatedReq.status === 'matched'
        ? `Withdrew claim from ${updatedReq.exam_name}. Standby scribe automatically promoted and match stays active.`
        : `Withdrew claim from ${updatedReq.exam_name}. Request status is now ${updatedReq.status}.`
    );
  };

  const handleCancelRequest = async (requestId: string, reason: string) => {
    if (!activeProfile) return;
    const updated = await cancelRequest(requestId, activeProfile.id, reason);
    await loadScreenData();
    announce(`Cancelled exam request "${updated.exam_name}".`);
  };

  const handleMarkCompleted = async (requestId: string) => {
    if (!activeProfile) return;
    const updated = await markRequestCompleted(requestId, activeProfile.id);
    await loadScreenData();
    announce(
      `Marked "${updated.exam_name}" completed. Counterparty contact details removed from view.`
    );
  };

  const handleSubmitFeedback = async (requestId: string, input: SubmitFeedbackInput) => {
    if (!activeProfile) return;
    await submitFeedback(requestId, activeProfile.id, input);
    await loadScreenData();
    announce('Thank you — your post-exam feedback has been recorded.');
  };

  const handleToggleVerification = async (volunteerId: string, verified: boolean) => {
    if (!activeProfile) return;
    setBusyVolunteerId(volunteerId);
    try {
      const updatedVol = await setVolunteerVerification(volunteerId, activeProfile.id, verified);
      const freshProfiles = await listDemoProfiles();
      setDemoProfiles(freshProfiles);
      await loadScreenData();
      announce(
        `${updatedVol.display_name} is now ${verified ? 'verified' : 'unverified'}.`
      );
    } catch (err) {
      announce(err instanceof Error ? err.message : 'Unable to update verification.', true);
    } finally {
      setBusyVolunteerId(null);
    }
  };

  const handleCreateAvailability = async (input: CreateAvailabilityInput) => {
    if (!activeProfile) return;
    const created = await createAvailabilityWindow(activeProfile.id, input);
    await loadScreenData();
    announce(
      `Saved availability window for ${created.day_of_week} ${created.start_time} to ${created.end_time}.`
    );
  };

  const handleToggleAvailabilityNotify = async (windowId: string, notifyMatching: boolean) => {
    if (!activeProfile) return;
    await setAvailabilityWindowNotify(windowId, activeProfile.id, notifyMatching);
    await loadScreenData();
    announce(
      `Matching-request alerts ${notifyMatching ? 'enabled' : 'paused'} for availability window.`
    );
  };

  const handleDeleteAvailability = async (windowId: string) => {
    if (!activeProfile) return;
    await deleteAvailabilityWindow(windowId, activeProfile.id);
    await loadScreenData();
    announce('Availability window removed.');
  };

  const handleToggleEmailReminder = async (emailOptIn: boolean) => {
    if (!activeProfile) return;
    const prev = reminderPrefs;
    if (prev) {
      setReminderPrefs({ ...prev, email_opt_in: emailOptIn });
    }
    try {
      const updated = await updateReminderPreferences(activeProfile.id, emailOptIn);
      setReminderPrefs(updated);
      announce(
        `Optional free-tier email reminders ${emailOptIn ? 'enabled' : 'disabled'}.`
      );
    } catch (err) {
      setReminderPrefs(prev);
      announce(
        err instanceof Error ? err.message : 'Unable to update reminder preferences.',
        true
      );
    }
  };

  const handleReportProblem = async (
    requestId: string,
    category: ProblemReport['category'],
    details: string
  ) => {
    if (!activeProfile) return;
    await reportProblem({
      request_id: requestId,
      reported_by_id: activeProfile.id,
      category,
      details,
    });
    announce('Problem report submitted for review.');
  };

  const handleDismissAlert = async (alertId: string) => {
    await dismissAlert(alertId, activeProfile?.id);
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
    announce('Alert dismissed.');
  };

  const handleDismissAllAlerts = async () => {
    if (!activeProfile) return;
    const { dismissedCount } = await dismissAllAlerts(activeProfile.id);
    setAlerts([]);
    announce(`Dismissed ${dismissedCount} ${dismissedCount === 1 ? 'alert' : 'alerts'}.`);
  };

  const handleUpdateProfilePreferences = async (input: UpdateProfilePreferencesInput) => {
    if (!activeProfile) return;
    const updated = await updateProfilePreferences(activeProfile.id, input, activeProfile.id);
    setActiveProfile(updated);
    setDemoProfiles((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    announce('Profile matching preferences updated.');
  };

  const handleDeleteAccount = async () => {
    if (!activeProfile) return;
    const deletedName = activeProfile.display_name;
    await deleteAccountAndData(activeProfile.id, activeProfile.id);
    const freshProfiles = await listDemoProfiles();
    setDemoProfiles(freshProfiles);
    setActiveProfile(null);
    setScreen('onboarding');
    announce(`Deleted account and data for ${deletedName}.`);
  };

  const handleResetDemo = async () => {
    await resetDemoStore();
    const freshProfiles = await listDemoProfiles();
    setDemoProfiles(freshProfiles);
    if (activeProfile) {
      const refreshed = freshProfiles.find((p) => p.id === activeProfile.id) ?? freshProfiles[0];
      if (refreshed) {
        await ensureAuthSession(refreshed.id);
      }
      setActiveProfile(refreshed);
    }
    setFilters({});
    setError(null);
    await loadScreenData();
    announce('Demo data reset to initial state.');
  };

  const handleTriggerErrorDemo = () => {
    setDemoSimulatedError(true);
    loadScreenData();
  };

  const handleSignOut = () => {
    clearAuthSession();
    setActiveProfile(null);
    setScreen('landing');
    announce('Signed out successfully.');
  };

  const handleOpenAuth = (
    tab: 'signin' | 'register' | 'recover' | 'demo' = 'signin',
    preferredRole: 'student' | 'volunteer' = 'student'
  ) => {
    setAuthModalTab(tab);
    setAuthModalPreferredRole(preferredRole);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = async (profile: Profile) => {
    setActiveProfile(profile);
    setAuthModalOpen(false);
    setScreen(defaultScreenForRole(profile.role));
    announce(`Signed in as ${profile.display_name}.`);
  };

  const handleDirectDemoSwitch = async (profileId: string) => {
    const target = demoProfiles.find((p) => p.id === profileId);
    if (!target) return;
    await ensureAuthSession(target.id);
    setActiveProfile(target);
    setAuthModalOpen(false);
    setScreen(defaultScreenForRole(target.role));
    announce(`Switched to demo profile: ${target.display_name} (${target.role}).`);
  };

  const handleSubmitAccessibilityConcern = async (category: string, details: string) => {
    if (activeProfile) {
      const targetReqId =
        studentItems[0]?.request.id ?? browseItems[0]?.request.id ?? 'req-demo-math-01';
      await reportProblem({
        request_id: targetReqId,
        reported_by_id: activeProfile.id,
        category: category === 'safety' ? 'safety' : 'other',
        details,
      });
    }
    announce('Accessibility or safety report recorded.');
  };

  const strings = STRINGS[language];
  const currentRole: UserRole = activeProfile?.role ?? 'student';

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link">
        {strings.skipToMain}
      </a>

      {/* Accessible screen-reader live regions */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveMessage}
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertiveMessage}
      </div>

      {/* Clearly visible Demo Mode & Display Accessibility Bar (non-sticky so mobile viewport stays unobstructed) */}
      <aside
        aria-label="Demo mode and display controls"
        className="border-b border-slate-300 hc:border-white px-4 sm:px-6 py-2.5 text-xs sm:text-sm"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
      >
        <div className="mx-auto max-w-6xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-bold">{strings.demoModeLabel}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{strings.demoModeSub}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <label htmlFor="text-size-select" className="text-xs font-semibold whitespace-nowrap">
                  {strings.textSizeLabel}
                </label>
                <select
                  id="text-size-select"
                  value={textSize}
                  onChange={(e) => {
                    const next = e.target.value as TextSizeScale;
                    setTextSize(next);
                    announce(`Text size set to ${next}.`);
                  }}
                  className="input-field rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="normal">Normal</option>
                  <option value="large">Large</option>
                  <option value="xl">Extra Large</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label htmlFor="language-select" className="text-xs font-semibold whitespace-nowrap">
                  {strings.languageLabel}
                </label>
                <select
                  id="language-select"
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value as AppLanguage;
                    setLanguage(next);
                    announce(`Language changed to ${next === 'hi' ? 'Hindi' : 'English'}.`);
                  }}
                  className="input-field rounded-lg px-2.5 py-1.5 text-xs"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Switch demo role"
                className="inline-flex rounded-lg border border-slate-400 hc:border-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('student')}
                  aria-pressed={activeProfile?.role === 'student'}
                  className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    activeProfile?.role === 'student'
                      ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                      : 'bg-white text-slate-900 hc:bg-black hc:text-white'
                  }`}
                >
                  {strings.roleStudentBtn}
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('volunteer')}
                  aria-pressed={activeProfile?.role === 'volunteer'}
                  className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap border-l border-slate-400 hc:border-white ${
                    activeProfile?.role === 'volunteer'
                      ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                      : 'bg-white text-slate-900 hc:bg-black hc:text-white'
                  }`}
                >
                  {strings.roleVolunteerBtn}
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('coordinator')}
                  aria-pressed={activeProfile?.role === 'coordinator'}
                  className={`min-h-[44px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap border-l border-slate-400 hc:border-white ${
                    activeProfile?.role === 'coordinator'
                      ? 'bg-blue-700 text-white hc:bg-yellow-400 hc:text-black'
                      : 'bg-white text-slate-900 hc:bg-black hc:text-white'
                  }`}
                >
                  {strings.roleCoordinatorBtn}
                </button>
              </div>

              {activeProfile && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="demo-account-switcher" className="sr-only">
                    Switch active demo account
                  </label>
                  <select
                    id="demo-account-switcher"
                    value={activeProfile.id}
                    onChange={(e) => {
                      const next = demoProfiles.find((p) => p.id === e.target.value);
                      if (next) {
                        handleRoleSwitch(next.role, next.id);
                      }
                    }}
                    className="input-field rounded-lg px-2.5 py-1.5 text-xs max-w-[220px]"
                  >
                    {demoProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.display_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setScreen('landing')}
                className="btn-secondary rounded-lg px-3 py-1.5 text-xs whitespace-nowrap"
              >
                About / Landing
              </button>

              <button
                type="button"
                onClick={() => handleOpenAuth('demo')}
                className="btn-secondary rounded-lg px-3 py-1.5 text-xs whitespace-nowrap"
              >
                Demo Personas
              </button>

              <button
                type="button"
                onClick={() => setScreen('onboarding')}
                className="btn-secondary rounded-lg px-3 py-1.5 text-xs whitespace-nowrap"
              >
                {strings.signInScreenBtn}
              </button>

              <button
                type="button"
                onClick={handleResetDemo}
                className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{strings.resetDemoBtn}</span>
              </button>

              {activeProfile && screen !== 'onboarding' && screen !== 'student_create' && screen !== 'landing' && (
                <button
                  type="button"
                  onClick={handleTriggerErrorDemo}
                  className="btn-secondary rounded-lg px-3 py-1.5 text-xs whitespace-nowrap"
                >
                  {strings.simulateErrorBtn}
                </button>
              )}

              <PWAInstallButton label={strings.installAppBtn} />
            </div>
          </div>
        </div>
      </aside>

      {/* Primary Header (3-zone Top Bar Contract) */}
      <header
        className="border-b border-slate-200 hc:border-white px-4 sm:px-6 py-3"
        style={{ backgroundColor: 'var(--bg-surface)' }}
      >
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => setScreen('landing')}
            className="text-xl font-bold tracking-tight whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center hover:opacity-90 transition-opacity"
            aria-label="ScribeMatch home"
          >
            ScribeMatch
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="order-3 md:order-2 w-full md:w-auto flex flex-wrap items-center gap-4 sm:gap-6 border-t md:border-t-0 border-slate-200 hc:border-neutral-700 pt-2 md:pt-0"
          >
            <button
              type="button"
              onClick={() => setScreen('landing')}
              aria-current={screen === 'landing' ? 'page' : undefined}
              className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                screen === 'landing'
                  ? 'border-accent text-accent'
                  : 'border-transparent hover:border-slate-400'
              }`}
            >
              Overview
            </button>

            {activeProfile && (
              <>
                {currentRole === 'student' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setScreen('student_requests')}
                      aria-current={screen === 'student_requests' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 inline-flex items-center gap-1.5 ${
                        screen === 'student_requests'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      <span>{strings.navMyRequests}</span>
                      {alerts.length > 0 && (
                        <span
                          className="rounded-md px-1.5 py-0.5 text-xs font-bold border"
                          style={{
                            backgroundColor: 'var(--status-warn-bg)',
                            color: 'var(--status-warn-text)',
                            borderColor: 'var(--status-warn-border)',
                          }}
                          aria-label={`${alerts.length} alerts`}
                        >
                          {alerts.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('student_create')}
                      aria-current={screen === 'student_create' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                        screen === 'student_create'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      {strings.navNewRequest}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('schedule')}
                      aria-current={screen === 'schedule' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                        screen === 'schedule'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      {strings.navMySchedule}
                    </button>
                  </>
                ) : currentRole === 'volunteer' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setScreen('volunteer_browse')}
                      aria-current={screen === 'volunteer_browse' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 inline-flex items-center gap-1.5 ${
                        screen === 'volunteer_browse'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      <span>{strings.navOpenRequests}</span>
                      {alerts.length > 0 && (
                        <span
                          className="rounded-md px-1.5 py-0.5 text-xs font-bold border"
                          style={{
                            backgroundColor: 'var(--status-warn-bg)',
                            color: 'var(--status-warn-text)',
                            borderColor: 'var(--status-warn-border)',
                          }}
                          aria-label={`${alerts.length} alerts`}
                        >
                          {alerts.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('volunteer_availability')}
                      aria-current={screen === 'volunteer_availability' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                        screen === 'volunteer_availability'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      {strings.navAvailability}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('schedule')}
                      aria-current={screen === 'schedule' ? 'page' : undefined}
                      className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                        screen === 'schedule'
                          ? 'border-accent text-accent'
                          : 'border-transparent hover:border-slate-400'
                      }`}
                    >
                      {strings.navMySchedule}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setScreen('coordinator_dashboard')}
                    aria-current={screen === 'coordinator_dashboard' ? 'page' : undefined}
                    className={`min-h-[44px] px-1 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                      screen === 'coordinator_dashboard'
                        ? 'border-accent text-accent'
                        : 'border-transparent hover:border-slate-400'
                    }`}
                  >
                    {strings.navCoordinatorDashboard}
                  </button>
                )}
              </>
            )}
          </nav>

          {/* Zone 3: Auth controls & High-contrast toggle */}
          <div className="order-2 md:order-3 flex items-center gap-2.5 shrink-0">
            {activeProfile ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-subtle text-xs">
                  <User className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span className="font-semibold text-main">{activeProfile.display_name}</span>
                  <span className="text-muted capitalize">({activeProfile.role})</span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap min-h-[44px]"
                  title="Sign out of current account"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenAuth('signin')}
                  className="btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs whitespace-nowrap min-h-[44px]"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('register')}
                  className="btn-primary inline-flex items-center gap-1 rounded-lg px-3.5 py-1.5 text-xs whitespace-nowrap min-h-[44px]"
                >
                  <span>Register</span>
                </button>
              </div>
            )}

            <button
              type="button"
              aria-pressed={highContrast}
              onClick={() => {
                const next = !highContrast;
                setHighContrast(next);
                announce(`High contrast theme ${next ? 'enabled' : 'disabled'}.`);
              }}
              className="btn-secondary inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs sm:text-sm whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Contrast className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {strings.highContrastLabel}: {highContrast ? strings.highContrastOn : strings.highContrastOff}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 px-4 sm:px-6 py-8">
        <div className="mx-auto max-w-6xl">
          {screen === 'landing' ? (
            <PublicLandingPage
              onOpenAuth={(tab, role) => handleOpenAuth(tab, role)}
              onExploreDemo={() => handleOpenAuth('demo')}
              onBrowseOpenRequests={() => {
                const vol = demoProfiles.find((p) => p.role === 'volunteer') ?? demoProfiles[0];
                if (vol) {
                  handleDirectDemoSwitch(vol.id);
                } else {
                  setScreen('volunteer_browse');
                }
              }}
              onOpenAccessibilityModal={() => setAccessibilityModalOpen(true)}
            />
          ) : screen === 'onboarding' || !activeProfile ? (
            <OnboardingScreen
              profiles={demoProfiles}
              strings={strings}
              onComplete={handleOnboardingComplete}
            />
          ) : screen === 'student_requests' ? (
            <StudentRequestsView
              profile={activeProfile}
              items={studentItems}
              alerts={alerts}
              headingText={strings.studentRequestsHeading}
              signedInPrefix={strings.studentRequestsSubPrefix}
              newRequestBtnText={strings.newExamRequestBtn}
              loading={loading}
              error={error}
              onRetry={loadScreenData}
              onCreateNew={() => setScreen('student_create')}
              onSelectRequest={(id) => handleOpenDetail(id, 'student_requests')}
              onDismissAlert={handleDismissAlert}
              onDismissAllAlerts={handleDismissAllAlerts}
            />
          ) : screen === 'student_create' ? (
            <CreateRequestForm
              profile={activeProfile}
              onCancel={() => setScreen('student_requests')}
              onSubmit={handleCreateRequestSubmit}
            />
          ) : screen === 'volunteer_browse' ? (
            <VolunteerBrowseView
              profile={activeProfile}
              items={browseItems}
              alerts={alerts}
              filters={filters}
              headingText={strings.volunteerBrowseHeading}
              subtitleText={language === 'hi' ? strings.volunteerBrowseSub : undefined}
              loading={loading}
              error={error}
              onFiltersChange={setFilters}
              onRetry={loadScreenData}
              onSelectRequest={(id) => handleOpenDetail(id, 'volunteer_browse')}
              onDismissAlert={handleDismissAlert}
              onDismissAllAlerts={handleDismissAllAlerts}
            />
          ) : screen === 'volunteer_availability' ? (
            <VolunteerAvailabilityView
              profile={activeProfile}
              windows={availabilityWindows}
              reminderPrefs={reminderPrefs}
              headingText={strings.availabilityHeading}
              subtitleText={language === 'hi' ? strings.availabilitySub : undefined}
              loading={loading}
              error={error}
              onRetry={loadScreenData}
              onCreateWindow={handleCreateAvailability}
              onToggleNotify={handleToggleAvailabilityNotify}
              onDeleteWindow={handleDeleteAvailability}
              onToggleEmailReminder={handleToggleEmailReminder}
              onUpdatePreferences={handleUpdateProfilePreferences}
            />
          ) : screen === 'schedule' ? (
            <ScheduleView
              profile={activeProfile}
              items={scheduleItems}
              reminderPrefs={reminderPrefs}
              headingText={strings.scheduleHeading}
              subtitleText={strings.scheduleSub}
              privacyHeading={strings.privacyHeading}
              privacyDesc={strings.privacyDesc}
              deleteAccountBtn={strings.deleteAccountBtn}
              loading={loading}
              error={error}
              onRetry={loadScreenData}
              onExploreAction={() =>
                setScreen(currentRole === 'volunteer' ? 'volunteer_browse' : 'student_create')
              }
              onSelectRequest={(id) => handleOpenDetail(id, 'schedule')}
              onToggleEmailReminder={handleToggleEmailReminder}
              onRequestDeleteAccount={() => setDeleteModalOpen(true)}
              onAnnounce={(msg) => announce(msg)}
            />
          ) : screen === 'coordinator_dashboard' ? (
            <CoordinatorDashboardView
              overview={coordinatorOverview}
              auditLogs={coordinatorAuditLogs}
              headingText={strings.coordinatorHeading}
              signedInPrefix={strings.coordinatorSubPrefix}
              privacyHeading={strings.privacyHeading}
              privacyDesc={strings.privacyDesc}
              deleteAccountBtn={strings.deleteAccountBtn}
              loading={loading}
              error={error}
              busyVolunteerId={busyVolunteerId}
              onRetry={loadScreenData}
              onToggleVerification={handleToggleVerification}
              onRequestDeleteAccount={() => setDeleteModalOpen(true)}
            />
          ) : (
            <RequestDetailView
              profile={activeProfile}
              detail={requestDetail}
              loading={loading}
              error={error}
              onBack={() => setScreen(returnScreen)}
              onRetry={loadScreenData}
              onClaimRequest={handleClaimRequest}
              onAcceptClaim={handleAcceptClaim}
              onDeclineClaim={handleDeclineClaim}
              onWithdrawClaim={handleWithdrawClaim}
              onCancelRequest={handleCancelRequest}
              onMarkCompleted={handleMarkCompleted}
              onSubmitFeedback={handleSubmitFeedback}
              onReportProblem={handleReportProblem}
              onAnnounce={(msg) => announce(msg)}
            />
          )}
        </div>
      </main>

      {activeProfile && (
        <DeleteAccountModal
          open={deleteModalOpen}
          accountName={activeProfile.display_name}
          onClose={() => setDeleteModalOpen(false)}
          onConfirmDelete={handleDeleteAccount}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        initialRole={authModalPreferredRole}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onSwitchDemo={handleDirectDemoSwitch}
        currentUserId={activeProfile?.id}
        demoProfiles={demoProfiles}
      />

      <AccessibilityStatementModal
        isOpen={accessibilityModalOpen}
        onClose={() => setAccessibilityModalOpen(false)}
        onSubmitConcern={handleSubmitAccessibilityConcern}
      />

      <OfflineIndicator />

      {/* Safety & Coordination Footer */}
      <footer
        className="border-t border-slate-200 hc:border-white px-4 sm:px-6 py-6 text-xs sm:text-sm"
        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
      >
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 max-w-3xl">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>{strings.footerNoticeTitle}</strong> {strings.footerNoticeBody}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAccessibilityModalOpen(true)}
              className="text-accent hover:underline font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Accessibility Statement &amp; Report Concern
            </button>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">© {new Date().getFullYear()} ScribeMatch · Free Public Good</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
