import React from 'react';
import {
  ShieldCheck,
  Calendar,
  Lock,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Eye,
  FileCheck2,
  HelpCircle,
  Sparkles,
} from 'lucide-react';

interface PublicLandingPageProps {
  onOpenAuth: (initialTab?: 'signin' | 'register' | 'demo', preferredRole?: 'student' | 'volunteer') => void;
  onExploreDemo: () => void;
  onBrowseOpenRequests: () => void;
  onOpenAccessibilityModal: () => void;
}

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  onOpenAuth,
  onExploreDemo,
  onBrowseOpenRequests,
  onOpenAccessibilityModal,
}) => {
  return (
    <div className="space-y-12 pb-16 animate-fadeIn">
      {/* Hero Section */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-2xl bg-surface border border-subtle shadow-sm p-6 sm:p-10 lg:p-12"
      >
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold bg-accent/10 text-accent border border-accent/20">
            <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>Community-Driven Exam Scribe Coordination</span>
          </div>

          <h1
            id="hero-title"
            className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-main tracking-tight leading-tight"
          >
            Coordinating trusted exam scribes with students who need them.
          </h1>

          <p className="text-base sm:text-lg text-muted leading-relaxed">
            ScribeMatch connects students needing physical writing assistance for examinations with
            verified, punctual volunteer scribes. Built on clear privacy boundaries, conflict-safe
            scheduling, and minor safeguards.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('register', 'student')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent text-accent-contrast font-medium text-sm sm:text-base hover:bg-accent-hover transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent min-h-[44px]"
            >
              <span>Request a Scribe (Students)</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('register', 'volunteer')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-surface border border-subtle text-main font-medium text-sm sm:text-base hover:bg-subtle transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent min-h-[44px]"
            >
              <span>Volunteer as Scribe</span>
            </button>

            <button
              type="button"
              onClick={onBrowseOpenRequests}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-accent font-medium text-sm hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent min-h-[44px]"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Browse Open Exams</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-4 border-t border-subtle text-xs sm:text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-accent" aria-hidden="true" />
              100% Free Public Good
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-accent" aria-hidden="true" />
              Time-gated contact reveal
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-accent" aria-hidden="true" />
              Minor Guardian Protection
            </span>
          </div>
        </div>
      </section>

      {/* How it works - 3 distinct steps */}
      <section aria-labelledby="how-it-works-title" className="space-y-6">
        <div className="space-y-2 text-center max-w-2xl mx-auto">
          <h2 id="how-it-works-title" className="text-2xl sm:text-3xl font-bold text-main">
            How ScribeMatch Works
          </h2>
          <p className="text-sm sm:text-base text-muted">
            A reliable, dignified match workflow designed around exam schedules, qualifications, and safety.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center font-bold text-lg">
              1
            </div>
            <h3 className="text-lg font-bold text-main">Post or Browse</h3>
            <p className="text-sm text-muted leading-relaxed">
              Students or their authorized guardians enter exam details (date, venue, subject, and language).
              Volunteers filter open slots matching their language and availability windows.
            </p>
          </div>

          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center font-bold text-lg">
              2
            </div>
            <h3 className="text-lg font-bold text-main">Claim & Review</h3>
            <p className="text-sm text-muted leading-relaxed">
              Volunteers claim an exam slot. Conflict detection immediately checks for overlapping commitments.
              The student reviews ranked candidates and accepts one primary scribe, plus an optional standby.
            </p>
          </div>

          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-accent/10 text-accent flex items-center justify-center font-bold text-lg">
              3
            </div>
            <h3 className="text-lg font-bold text-main">Coordinate & Complete</h3>
            <p className="text-sm text-muted leading-relaxed">
              Direct contact details are securely revealed only to the matched student and accepted scribe.
              Both download calendar files (.ics), meet at the exam hall, and submit mutual post-exam feedback.
            </p>
          </div>
        </div>
      </section>

      {/* Guardrails, Privacy, and Safe Boundaries */}
      <section aria-labelledby="guardrails-title" className="bg-surface rounded-2xl border border-subtle p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Ethical Boundaries & Privacy</span>
          </div>
          <h2 id="guardrails-title" className="text-xl sm:text-2xl font-bold text-main">
            Built for dignity, safety, and operational honesty
          </h2>
          <p className="text-sm text-muted max-w-2xl">
            ScribeMatch adheres to strict data minimization principles to safeguard students and volunteers.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-subtle/50 border border-subtle/70 space-y-2">
            <div className="flex items-center gap-2 text-main font-semibold text-sm">
              <Lock className="w-4 h-4 text-accent flex-shrink-0" aria-hidden="true" />
              <span>No Medical Diagnoses</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              We never collect disability certificates, medical records, or government ID numbers. Only exam venue logistics are shared.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-subtle/50 border border-subtle/70 space-y-2">
            <div className="flex items-center gap-2 text-main font-semibold text-sm">
              <UserCheck className="w-4 h-4 text-accent flex-shrink-0" aria-hidden="true" />
              <span>Minor Guardian Flow</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Accounts for students under 18 require a named parent or legal guardian who coordinates communication and gives consent.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-subtle/50 border border-subtle/70 space-y-2">
            <div className="flex items-center gap-2 text-main font-semibold text-sm">
              <Calendar className="w-4 h-4 text-accent flex-shrink-0" aria-hidden="true" />
              <span>Double-Booking Block</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Scribes cannot hold overlapping accepted slots. Transactions prevent concurrency races, keeping exams protected.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-subtle/50 border border-subtle/70 space-y-2">
            <div className="flex items-center gap-2 text-main font-semibold text-sm">
              <FileCheck2 className="w-4 h-4 text-accent flex-shrink-0" aria-hidden="true" />
              <span>Coordinator Audits</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              Volunteer verification is granted and logged by partner disability coordinators with immutable audit history.
            </p>
          </div>
        </div>
      </section>

      {/* Role Personas & Clear Journeys */}
      <section aria-labelledby="roles-title" className="space-y-6">
        <h2 id="roles-title" className="text-xl sm:text-2xl font-bold text-main text-center">
          Designed for all participants in the examination ecosystem
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Student Journey Card */}
          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 flex items-center justify-center font-semibold text-sm">
                ST
              </div>
              <h3 className="text-lg font-bold text-main">Students & Guardians</h3>
              <p className="text-sm text-muted">
                Post your upcoming exam dates, subjects, and exam venue. Review incoming volunteer claims, evaluate match score rankings, accept a scribe, and download an invite.
              </p>
            </div>
            <div className="pt-4 border-t border-subtle">
              <button
                type="button"
                onClick={() => onOpenAuth('signin', 'student')}
                className="w-full py-2.5 px-4 rounded-lg bg-subtle hover:bg-subtle/80 text-main font-medium text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]"
              >
                Sign In as Student
              </button>
            </div>
          </div>

          {/* Volunteer Journey Card */}
          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-semibold text-sm">
                VO
              </div>
              <h3 className="text-lg font-bold text-main">Volunteer Scribes</h3>
              <p className="text-sm text-muted">
                Browse open requests in your city matching your language skills. Set recurring availability windows to get alert notifications when students need help.
              </p>
            </div>
            <div className="pt-4 border-t border-subtle">
              <button
                type="button"
                onClick={() => onOpenAuth('signin', 'volunteer')}
                className="w-full py-2.5 px-4 rounded-lg bg-subtle hover:bg-subtle/80 text-main font-medium text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]"
              >
                Sign In as Volunteer
              </button>
            </div>
          </div>

          {/* Coordinator Journey Card */}
          <div className="bg-surface rounded-xl border border-subtle p-6 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 flex items-center justify-center font-semibold text-sm">
                CO
              </div>
              <h3 className="text-lg font-bold text-main">Partner Coordinators</h3>
              <p className="text-sm text-muted">
                NGO and university coordinators review scribes, verify training certifications, audit logs of verification decisions, and monitor at-risk unfilled exams.
              </p>
            </div>
            <div className="pt-4 border-t border-subtle">
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="w-full py-2.5 px-4 rounded-lg bg-subtle hover:bg-subtle/80 text-main font-medium text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[44px]"
              >
                Coordinator Portal
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Live Interactive Demo Mode Banner */}
      <section aria-labelledby="demo-mode-cta" className="rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>Interactive Evaluation & Testing</span>
            </div>
            <h2 id="demo-mode-cta" className="text-xl sm:text-2xl font-bold text-amber-950 dark:text-amber-100">
              Explore ScribeMatch with Synthetic Demo Accounts
            </h2>
            <p className="text-sm text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
              Switch seamlessly between student, volunteer, and coordinator personas loaded with synthetic
              exam requests, simulated matching candidates, conflict prevention checks, and audit trails.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto flex-shrink-0">
            <button
              type="button"
              onClick={onExploreDemo}
              className="px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm transition-colors shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-amber-500 text-center min-h-[44px]"
            >
              Launch Demo Switcher
            </button>
            <button
              type="button"
              onClick={onOpenAccessibilityModal}
              className="px-4 py-3 rounded-xl bg-surface border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 font-medium text-sm hover:bg-amber-100/50 transition-colors text-center min-h-[44px]"
            >
              Accessibility Statement
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
