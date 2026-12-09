import { useRef, useState } from 'react';
import { ShieldCheck, Users } from 'lucide-react';
import type { AppStrings } from '../i18n/strings';
import type { Profile, UserRole } from '../types/schema';

interface OnboardingScreenProps {
  profiles: Profile[];
  strings: AppStrings;
  onComplete: (profile: Profile, guardianManaged: boolean, guardianName: string) => void;
}

export function OnboardingScreen({
  profiles,
  strings,
  onComplete,
}: OnboardingScreenProps) {
  const studentProfiles = profiles.filter((p) => p.role === 'student');
  const volunteerProfiles = profiles.filter((p) => p.role === 'volunteer');
  const coordinatorProfiles = profiles.filter((p) => p.role === 'coordinator');

  const [selectedRole, setSelectedRole] = useState<UserRole>('student');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string>('');
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState<string>('');
  const [isGuardian, setIsGuardian] = useState<boolean>(true);
  const [guardianName, setGuardianName] = useState<string>('Lakshmi S. (Guardian)');
  const [volunteerAdultConfirmed, setVolunteerAdultConfirmed] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveStudentId = selectedStudentId || studentProfiles[0]?.id || '';
  const effectiveVolunteerId = selectedVolunteerId || volunteerProfiles[0]?.id || '';
  const effectiveCoordinatorId = selectedCoordinatorId || coordinatorProfiles[0]?.id || '';

  const adultCheckboxRef = useRef<HTMLInputElement>(null);
  const guardianInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (selectedRole === 'student') {
      if (isGuardian && !guardianName.trim()) {
        setError('Enter the parent or guardian name when managing a minor student account.');
        guardianInputRef.current?.focus();
        return;
      }
      const chosen = studentProfiles.find((p) => p.id === effectiveStudentId);
      if (!chosen) {
        setError('Demo profiles are still loading. Please try again in a moment.');
        return;
      }
      onComplete(chosen, isGuardian, guardianName.trim());
      return;
    }

    if (selectedRole === 'coordinator') {
      const chosenCoord = coordinatorProfiles.find((p) => p.id === effectiveCoordinatorId);
      if (!chosenCoord) {
        setError('Demo profiles are still loading. Please try again in a moment.');
        return;
      }
      onComplete(chosenCoord, false, '');
      return;
    }

    if (!volunteerAdultConfirmed) {
      setError(
        'Volunteers must confirm they are 18 years or older and agree to meet only at the official exam venue.'
      );
      adultCheckboxRef.current?.focus();
      return;
    }

    const chosenVol = volunteerProfiles.find((p) => p.id === effectiveVolunteerId);
    if (!chosenVol) {
      setError('Demo profiles are still loading. Please try again in a moment.');
      return;
    }
    onComplete(chosenVol, false, '');
  };

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setError(null);
  };

  return (
    <section aria-labelledby="onboarding-heading" className="mx-auto max-w-3xl space-y-6">
      <div className="surface-card rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {strings.onboardingKicker}
          </p>
          <h1 id="onboarding-heading" className="text-2xl sm:text-3xl font-bold text-balance">
            {strings.onboardingHeading}
          </h1>
          <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
            {strings.onboardingSub}
          </p>
        </div>

        <div
          role="note"
          aria-label="Safety and coordination notice"
          className="surface-subtle rounded-lg p-4 space-y-1.5 text-sm"
        >
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{strings.onboardingSafetyTitle}</span>
          </div>
          <p style={{ color: 'var(--text-secondary)' }}>
            {strings.onboardingSafetyBody}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <fieldset className="space-y-3">
            <legend className="text-base font-bold">1. Select your role</legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label
                htmlFor="role-student"
                className={`surface-card flex cursor-pointer items-start gap-3 rounded-xl p-4 transition-colors ${
                  selectedRole === 'student' ? 'ring-2 ring-blue-700 hc:ring-yellow-400' : ''
                }`}
              >
                <input
                  id="role-student"
                  type="radio"
                  name="onboarding-role"
                  value="student"
                  checked={selectedRole === 'student'}
                  onChange={() => handleRoleChange('student')}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span className="space-y-1">
                  <span className="block text-base font-bold">Student (or Guardian)</span>
                  <span className="block text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Post exam scribe requests, review claims, and accept a match.
                  </span>
                </span>
              </label>

              <label
                htmlFor="role-volunteer"
                className={`surface-card flex cursor-pointer items-start gap-3 rounded-xl p-4 transition-colors ${
                  selectedRole === 'volunteer' ? 'ring-2 ring-blue-700 hc:ring-yellow-400' : ''
                }`}
              >
                <input
                  id="role-volunteer"
                  type="radio"
                  name="onboarding-role"
                  value="volunteer"
                  checked={selectedRole === 'volunteer'}
                  onChange={() => handleRoleChange('volunteer')}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span className="space-y-1">
                  <span className="block text-base font-bold">Volunteer Scribe (18+)</span>
                  <span className="block text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Browse open requests, claim non-overlapping slots, and manage your schedule.
                  </span>
                </span>
              </label>

              <label
                htmlFor="role-coordinator"
                className={`surface-card flex cursor-pointer items-start gap-3 rounded-xl p-4 transition-colors ${
                  selectedRole === 'coordinator' ? 'ring-2 ring-blue-700 hc:ring-yellow-400' : ''
                }`}
              >
                <input
                  id="role-coordinator"
                  type="radio"
                  name="onboarding-role"
                  value="coordinator"
                  checked={selectedRole === 'coordinator'}
                  onChange={() => handleRoleChange('coordinator')}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <span className="space-y-1">
                  <span className="block text-base font-bold">Coordinator</span>
                  <span className="block text-sm" style={{ color: 'var(--text-secondary)' }}>
                    Verify organization volunteers and monitor unfilled exam requests.
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          {selectedRole === 'student' ? (
            <div className="surface-subtle rounded-xl p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="demo-student-select" className="block text-sm font-semibold">
                  2. Choose demo student account
                </label>
                <select
                  id="demo-student-select"
                  value={effectiveStudentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedStudentId(nextId);
                    const found = studentProfiles.find((p) => p.id === nextId);
                    setIsGuardian(Boolean(found?.is_minor_guardian_account));
                    setGuardianName(found?.guardian_name ?? '');
                  }}
                  className="input-field w-full rounded-lg px-3 py-2 text-sm"
                >
                  {studentProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} — {p.education_level}, {p.city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-start gap-3 pt-1">
                <input
                  id="guardian-checkbox"
                  type="checkbox"
                  checked={isGuardian}
                  onChange={(e) => {
                    setIsGuardian(e.target.checked);
                    if (error) setError(null);
                  }}
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <label htmlFor="guardian-checkbox" className="text-sm leading-relaxed">
                  <span className="font-semibold block">
                    Parent or guardian managing requests for a student under 18
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    Guardians can post requests and accept claims on a minor&apos;s behalf. Meetings
                    happen strictly at the exam venue.
                  </span>
                </label>
              </div>

              {isGuardian && (
                <div className="space-y-1.5">
                  <label htmlFor="guardian-name-input" className="block text-sm font-semibold">
                    Parent / guardian display name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={guardianInputRef}
                    id="guardian-name-input"
                    type="text"
                    value={guardianName}
                    onChange={(e) => {
                      setGuardianName(e.target.value);
                      if (error) setError(null);
                    }}
                    aria-invalid={error && isGuardian && !guardianName.trim() ? 'true' : 'false'}
                    aria-describedby={
                      error && isGuardian && !guardianName.trim()
                        ? 'onboarding-form-error'
                        : undefined
                    }
                    className="input-field w-full rounded-lg px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          ) : selectedRole === 'coordinator' ? (
            <div className="surface-subtle rounded-xl p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="demo-coordinator-select" className="block text-sm font-semibold">
                  2. Choose demo coordinator account
                </label>
                <select
                  id="demo-coordinator-select"
                  value={effectiveCoordinatorId}
                  onChange={(e) => setSelectedCoordinatorId(e.target.value)}
                  className="input-field w-full rounded-lg px-3 py-2 text-sm"
                >
                  {coordinatorProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} — {p.education_level}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                Coordinators review volunteer verification status and track unfilled requests sorted
                by exam deadline.
              </p>
            </div>
          ) : (
            <div className="surface-subtle rounded-xl p-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="demo-volunteer-select" className="block text-sm font-semibold">
                  2. Choose demo volunteer account
                </label>
                <select
                  id="demo-volunteer-select"
                  value={effectiveVolunteerId}
                  onChange={(e) => setSelectedVolunteerId(e.target.value)}
                  className="input-field w-full rounded-lg px-3 py-2 text-sm"
                >
                  {volunteerProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.display_name} — {p.city} ({p.languages.join(', ')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-start gap-3 pt-1">
                <input
                  ref={adultCheckboxRef}
                  id="volunteer-adult-confirm"
                  type="checkbox"
                  checked={volunteerAdultConfirmed}
                  onChange={(e) => {
                    setVolunteerAdultConfirmed(e.target.checked);
                    if (error) setError(null);
                  }}
                  aria-invalid={error && !volunteerAdultConfirmed ? 'true' : 'false'}
                  aria-describedby={
                    error && !volunteerAdultConfirmed ? 'onboarding-form-error' : undefined
                  }
                  className="mt-1 h-5 w-5 shrink-0"
                />
                <label htmlFor="volunteer-adult-confirm" className="text-sm leading-relaxed">
                  <span className="font-semibold block">
                    I confirm I am 18 years or older <span aria-hidden="true">*</span>
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    Required safeguard: all volunteer scribes must be adults and agree to meet
                    students only at the official exam venue.
                  </span>
                </label>
              </div>
            </div>
          )}

          {error && (
            <div
              id="onboarding-form-error"
              role="alert"
              className="rounded-lg border p-3.5 text-sm font-semibold"
              style={{
                backgroundColor: 'var(--status-error-bg)',
                color: 'var(--status-error-text)',
                borderColor: 'var(--status-error-border)',
              }}
            >
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>You can switch roles anytime from the Demo mode bar.</span>
            </p>
            <button
              type="submit"
              className="btn-primary inline-flex items-center justify-center rounded-lg px-6 py-3 text-base"
            >
              {selectedRole === 'student'
                ? strings.onboardingContinueStudent
                : selectedRole === 'coordinator'
                ? strings.onboardingContinueCoordinator
                : strings.onboardingContinueVolunteer}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
