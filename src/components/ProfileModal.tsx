import React, { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { INTEREST_OPTIONS, type StudentProfile } from '../types/exelsa';
import { isAdminEmail } from '../utils/matching';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  profile: StudentProfile;
  firebaseUser: User | null;
  authReady: boolean;
  authError?: string;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSave: (next: StudentProfile) => Promise<void> | void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  onClose,
  profile,
  firebaseUser,
  authReady,
  authError,
  onGoogleSignIn,
  onSignOut,
  onSave,
}) => {
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age);
  const [grade, setGrade] = useState(profile.grade);
  const [city, setCity] = useState(profile.city);
  const [country, setCountry] = useState(profile.country);
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [needsFinancialAid, setNeedsFinancialAid] = useState(profile.needsFinancialAid);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isVerifiedAdmin = Boolean(
    firebaseUser && firebaseUser.emailVerified && isAdminEmail(firebaseUser.email || '')
  );

  useEffect(() => {
    if (open) {
      setName(profile.name || firebaseUser?.displayName || '');
      setAge(profile.age);
      setGrade(profile.grade);
      setCity(profile.city);
      setCountry(profile.country);
      setInterests(profile.interests);
      setNeedsFinancialAid(profile.needsFinancialAid);
      setError('');
    }
  }, [open, profile, firebaseUser]);

  if (!open) return null;

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : prev.length >= 6
          ? prev
          : [...prev, interest]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your display name.');
      return;
    }
    if (interests.length === 0) {
      setError('Select at least one interest so Exelsa can compute Match % accurately.');
      return;
    }
    setBusy(true);
    try {
      await onSave({
        name: name.trim(),
        email: firebaseUser?.email || '',
        age,
        grade,
        city: city.trim(),
        country: country.trim(),
        interests,
        needsFinancialAid,
        onboarded: true,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Student profile and account settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
              Your Student Profile
            </h2>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              Powers live Match % badges, Gemini AI Scout personalization, and cloud sync via Google Sign-In.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile modal"
            className="rounded-md p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Auth Card */}
        <div className="mt-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#0B0D11] p-4">
          {!authReady ? (
            <p className="text-xs text-neutral-500">Checking authentication status…</p>
          ) : firebaseUser ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  <span className="truncate">{firebaseUser.displayName || 'Signed in with Google'}</span>
                  {isVerifiedAdmin && (
                    <span className="inline-flex items-center gap-1 rounded bg-indigo-100 dark:bg-indigo-950 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-800 dark:text-indigo-300 shrink-0">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      Admin
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate">
                  {firebaseUser.email}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSignOut();
                  } finally {
                    setBusy(false);
                  }
                }}
                disabled={busy}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                Sign in with Google to save your application tracker, team projects, and join requests in Cloud Firestore. Admin Studio unlocks strictly for <span className="font-mono">atharvtripathi559@gmail.com</span>.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onGoogleSignIn();
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
              >
                Sign in with Google
              </button>
            </div>
          )}
          {authError && (
            <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Display Name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              />
            </label>

            <div className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Verified Account Email
              </span>
              <div className="mt-1.5 flex h-[38px] w-full items-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#0B0D11]/60 px-3 text-xs font-mono text-neutral-500 dark:text-neutral-400 truncate">
                {firebaseUser?.email || 'Not signed in'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-[84px_128px_1fr_1fr] gap-3">
            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Age</span>
              <select
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              >
                {[14, 15, 16, 17].map((a) => (
                  <option key={a} value={a}>{a} yrs</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Grade</span>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              >
                {['9th Grade', '10th Grade', '11th Grade', '12th Grade'].map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">City</span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
                className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Country</span>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="India"
                className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Interests (select up to 6)
              </span>
              <span className="text-xs font-mono text-neutral-500 tabular-nums">
                {interests.length}/6
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {INTEREST_OPTIONS.map((interest) => {
                const active = interests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => toggleInterest(interest)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    {interest}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={needsFinancialAid}
              onChange={(e) => setNeedsFinancialAid(e.target.checked)}
              className="h-4 w-4 rounded border-neutral-300 text-indigo-700 focus:ring-indigo-600"
            />
            <div>
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                Prioritize Free & Full Financial Aid programs
              </div>
              <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Boosts Match % for zero-fee and full-scholarship opportunities.
              </div>
            </div>
          </label>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}

          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Student emails are never shown publicly on project cards or team posts.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 px-5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>

        <div className="mt-5 border-t border-neutral-100 dark:border-neutral-800/80 pt-3 text-center">
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
            Built by{' '}
            <span className="font-semibold text-neutral-700 dark:text-neutral-200">
              Atharv Tripathi
            </span>{' '}
            &amp;{' '}
            <span className="font-medium text-indigo-700 dark:text-indigo-400">
              Google AI Studio
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};
