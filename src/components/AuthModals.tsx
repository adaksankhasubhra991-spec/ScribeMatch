import React, { useState, useEffect } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Phone,
  MapPin,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  KeyRound,
} from 'lucide-react';
import { registerUser, loginUser, requestAccountRecovery } from '../data/repository';
import type { Profile, UserRole, RegisterUserInput, LoginUserInput } from '../types/schema';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'signin' | 'register' | 'recover' | 'demo';
  initialRole?: 'student' | 'volunteer';
  onClose: () => void;
  onSuccess: (profile: Profile) => void;
  onSwitchDemo: (profileId: string) => void;
  currentUserId?: string;
  demoProfiles: Profile[];
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'signin',
  initialRole = 'student',
  onClose,
  onSuccess,
  onSwitchDemo,
  currentUserId,
  demoProfiles,
}) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'register' | 'recover' | 'demo'>(initialTab);
  const [role, setRole] = useState<UserRole>(initialRole);

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  // Register state
  const [displayName, setDisplayName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Mumbai');
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [isMinorGuardian, setIsMinorGuardian] = useState(false);
  const [guardianName, setGuardianName] = useState('');
  const [adultConfirmed, setAdultConfirmed] = useState(false);

  // Recovery state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryResult, setRecoveryResult] = useState<{ message: string; token?: string } | null>(null);

  // Status & error states
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setRole(initialRole);
    setErrorMsg(null);
    setSuccessMsg(null);
    setRecoveryResult(null);
  }, [initialTab, initialRole, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const input: LoginUserInput = {
        email: signInEmail.trim(),
        password: signInPassword.trim(),
      };
      const res = await loginUser(input);
      setSuccessMsg(`Welcome back, ${res.profile.display_name}!`);
      setTimeout(() => {
        onSuccess(res.profile);
      }, 400);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid credentials. Please check and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (role === 'volunteer' && !adultConfirmed) {
      setErrorMsg('Volunteers must confirm they are at least 18 years of age.');
      return;
    }

    if (role === 'student' && isMinorGuardian && !guardianName.trim()) {
      setErrorMsg('Please provide the parent or legal guardian full name for student accounts under 18.');
      return;
    }

    setLoading(true);
    try {
      const input: RegisterUserInput = {
        email: registerEmail.trim(),
        password: registerPassword.trim(),
        displayName: displayName.trim(),
        role,
        city: city.trim(),
        phone: phone.trim(),
        languages: [selectedLanguage],
        subjects: role === 'volunteer' ? ['General', 'Science', 'Humanities'] : [],
        isMinorGuardian: role === 'student' ? isMinorGuardian : false,
        guardianName: role === 'student' && isMinorGuardian ? guardianName.trim() : undefined,
        adultConfirmed: role === 'volunteer' ? adultConfirmed : true,
      };

      const res = await registerUser(input);
      setSuccessMsg(`Account created! Welcome to ScribeMatch, ${res.profile.display_name}.`);
      setTimeout(() => {
        onSuccess(res.profile);
      }, 500);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed. Please review your entries.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await requestAccountRecovery(recoveryEmail.trim());
      setRecoveryResult({
        message: res.message,
        token: res.recoveryToken,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process recovery request.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoSelect = (p: Profile) => {
    onSwitchDemo(p.id);
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="relative w-full max-w-lg bg-white opacity-100 shadow-2xl rounded-2xl border border-slate-200 my-8 overflow-hidden text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-900/10 text-amber-900 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="auth-modal-title" className="text-lg font-bold text-slate-900">
                {activeTab === 'signin' && 'Sign In to ScribeMatch'}
                {activeTab === 'register' && 'Create ScribeMatch Account'}
                {activeTab === 'recover' && 'Account Recovery'}
                {activeTab === 'demo' && 'Quick Demo Switcher'}
              </h2>
              <p className="text-xs text-slate-600">
                {activeTab === 'signin' && 'Access your active exam requests and volunteer schedules'}
                {activeTab === 'register' && 'Register as a student or community volunteer scribe'}
                {activeTab === 'recover' && 'Reset your password or recover access'}
                {activeTab === 'demo' && 'Switch between synthetic personas without credentials'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 bg-slate-100 text-xs sm:text-sm font-medium">
          <button
            type="button"
            onClick={() => {
              setActiveTab('signin');
              setErrorMsg(null);
            }}
            className={`flex-1 py-3 text-center transition-colors border-b-2 min-h-[44px] ${
              activeTab === 'signin'
                ? 'border-[#A0673A] text-[#A0673A] font-semibold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setErrorMsg(null);
            }}
            className={`flex-1 py-3 text-center transition-colors border-b-2 min-h-[44px] ${
              activeTab === 'register'
                ? 'border-[#A0673A] text-[#A0673A] font-semibold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('demo');
              setErrorMsg(null);
            }}
            className={`flex-1 py-3 text-center transition-colors border-b-2 min-h-[44px] ${
              activeTab === 'demo'
                ? 'border-[#A0673A] text-[#A0673A] font-semibold bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Demo Switcher
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto bg-white text-slate-900">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs sm:text-sm flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* SIGN IN TAB */}
          {activeTab === 'signin' && (
            <div className="space-y-6">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label htmlFor="signin-email" className="block text-xs font-semibold text-slate-900 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="signin-email"
                      type="email"
                      required
                      value={signInEmail}
                      onChange={(e) => setSignInEmail(e.target.value)}
                      placeholder="e.g. meera.guardian.demo@example.invalid"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="signin-password" className="block text-xs font-semibold text-slate-900">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('recover')}
                      className="text-xs text-[#A0673A] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A]"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="signin-password"
                      type="password"
                      required
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#A0673A] text-white font-medium text-sm hover:bg-[#85522c] transition-colors shadow-sm disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#A0673A] min-h-[44px] flex items-center justify-center gap-2"
                >
                  {loading ? 'Signing in...' : 'Sign In'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              {/* Demo accounts quick links */}
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                    Or sign in with demo accounts (1-Click)
                  </span>
                  <span className="text-xs text-slate-500">Pass: ScribeMatch2026!</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSignInEmail('meera.guardian.demo@example.invalid');
                      setSignInPassword('ScribeMatch2026!');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors text-xs flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900">Meera S. (Student)</div>
                      <div className="text-slate-600 truncate">meera.guardian.demo@example.invalid</div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 shrink-0">Guardian</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSignInEmail('arjun.volunteer.demo@example.invalid');
                      setSignInPassword('ScribeMatch2026!');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors text-xs flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900">Arjun V. (Volunteer)</div>
                      <div className="text-slate-600 truncate">arjun.volunteer.demo@example.invalid</div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 shrink-0">Verified</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSignInEmail('rohan.demo@example.invalid');
                      setSignInPassword('ScribeMatch2026!');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors text-xs flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900">Rohan K. (Student)</div>
                      <div className="text-slate-600 truncate">rohan.demo@example.invalid</div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 shrink-0">Adult</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSignInEmail('coordinator.das.demo@example.invalid');
                      setSignInPassword('ScribeMatch2026!');
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors text-xs flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-slate-900">Ms. Das (Coordinator)</div>
                      <div className="text-slate-600 truncate">coordinator.das.demo@example.invalid</div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 shrink-0">Coordinator</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* REGISTER TAB */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-900 mb-1">Select Account Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`p-3 rounded-xl border text-left transition-all min-h-[44px] ${
                      role === 'student'
                        ? 'border-[#A0673A] bg-[#A0673A]/5 ring-1 ring-[#A0673A]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold text-xs text-slate-900">Student / Guardian</div>
                    <div className="text-[11px] text-slate-600">Request scribes for exams</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('volunteer')}
                    className={`p-3 rounded-xl border text-left transition-all min-h-[44px] ${
                      role === 'volunteer'
                        ? 'border-[#A0673A] bg-[#A0673A]/5 ring-1 ring-[#A0673A]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="font-bold text-xs text-slate-900">Volunteer Scribe</div>
                    <div className="text-[11px] text-slate-600">Help write exams for students</div>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-900 mb-1">
                  Full Name / Display Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Kavita Sharma"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-900 mb-1">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-900 mb-1">
                    Phone (Revealed only upon accepted match)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="reg-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-900 mb-1">
                    Password (min. 8 characters)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={8}
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-city" className="block text-xs font-semibold text-slate-900 mb-1">
                    City / Metro Area
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <select
                      id="reg-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    >
                      <option value="Mumbai">Mumbai</option>
                      <option value="Delhi">Delhi / NCR</option>
                      <option value="Bengaluru">Bengaluru</option>
                      <option value="Pune">Pune</option>
                      <option value="Hyderabad">Hyderabad</option>
                      <option value="Chennai">Chennai</option>
                      <option value="Kolkata">Kolkata</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="reg-lang" className="block text-xs font-semibold text-slate-900 mb-1">
                  Primary Language for Exams
                </label>
                <select
                  id="reg-lang"
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi</option>
                  <option value="Marathi">Marathi</option>
                  <option value="Kannada">Kannada</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Bengali">Bengali</option>
                </select>
              </div>

              {/* Student Minor Guardian Section */}
              {role === 'student' && (
                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isMinorGuardian}
                      onChange={(e) => setIsMinorGuardian(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded text-[#A0673A] border-slate-300 focus:ring-[#A0673A]"
                    />
                    <div className="text-xs text-slate-900">
                      <span className="font-semibold block">Student is under 18 years of age</span>
                      <span className="text-slate-600">A parent or legal guardian will oversee exam coordination.</span>
                    </div>
                  </label>

                  {isMinorGuardian && (
                    <div className="pt-2">
                      <label htmlFor="reg-guardian" className="block text-xs font-semibold text-slate-900 mb-1">
                        Parent or Legal Guardian Full Name
                      </label>
                      <input
                        id="reg-guardian"
                        type="text"
                        required={isMinorGuardian}
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="e.g. Rajesh Sharma"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Volunteer Adult Attestation */}
              {role === 'volunteer' && (
                <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={adultConfirmed}
                      onChange={(e) => setAdultConfirmed(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded text-[#A0673A] border-slate-300 focus:ring-[#A0673A]"
                    />
                    <div className="text-xs text-slate-900">
                      <span className="font-semibold block">18+ Volunteer Age Attestation (Required)</span>
                      <span className="text-slate-600">
                        I confirm I am at least 18 years old, commit to arrive on time, and will write faithfully
                        according to the student's dictation.
                      </span>
                    </div>
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#A0673A] text-white font-medium text-sm hover:bg-[#85522c] transition-colors shadow-sm disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#A0673A] min-h-[44px] flex items-center justify-center gap-2"
              >
                {loading ? 'Creating account...' : 'Create Account'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          )}

          {/* RECOVERY TAB */}
          {activeTab === 'recover' && (
            <div className="space-y-4">
              <form onSubmit={handleRecovery} className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enter your registered email address. If an account is found, a secure reset token is generated.
                </p>

                <div>
                  <label htmlFor="recover-email" className="block text-xs font-semibold text-slate-900 mb-1">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" aria-hidden="true" />
                    <input
                      id="recover-email"
                      type="email"
                      required
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                      placeholder="e.g. meera.guardian.demo@example.invalid"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A] min-h-[44px]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#A0673A] text-white font-medium text-sm hover:bg-[#85522c] transition-colors shadow-sm disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#A0673A] min-h-[44px] flex items-center justify-center gap-2"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  {loading ? 'Generating...' : 'Request Account Recovery'}
                </button>
              </form>

              {recoveryResult && (
                <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
                  <div className="flex items-center gap-2 text-teal-800 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Instructions Issued</span>
                  </div>
                  <p className="text-xs text-slate-600">{recoveryResult.message}</p>
                  {recoveryResult.token && (
                    <div className="pt-2 text-xs">
                      <span className="font-semibold text-slate-900">Simulated Reset Token (Dev Mode): </span>
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 text-[#A0673A] font-mono text-[11px]">
                        {recoveryResult.token}
                      </code>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('signin')}
                  className="text-xs text-[#A0673A] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A0673A]"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}

          {/* DEMO SWITCHER TAB */}
          {activeTab === 'demo' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                Select any synthetic persona below to test student, volunteer, or coordinator journeys instantly.
              </div>

              <div className="space-y-2">
                {demoProfiles.map((p) => {
                  const isCurrent = p.id === currentUserId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleQuickDemoSelect(p)}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between min-h-[44px] ${
                        isCurrent
                          ? 'border-[#A0673A] bg-[#A0673A]/10 ring-1 ring-[#A0673A]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{p.display_name}</span>
                          {p.verified && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                              <ShieldCheck className="w-3 h-3" aria-hidden="true" /> Verified
                            </span>
                          )}
                          {p.is_minor_guardian_account && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 font-semibold">
                              Minor ({p.guardian_name})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-600">
                          {p.city ?? 'Metro area'} • {p.languages.join(', ')} • {p.completed_exams_count} exams completed
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase font-bold text-slate-500 tracking-wider">
                          {p.role}
                        </span>
                        {isCurrent ? (
                          <span className="text-xs text-[#A0673A] font-semibold px-2 py-0.5 rounded bg-[#A0673A]/10">Active</span>
                        ) : (
                          <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
