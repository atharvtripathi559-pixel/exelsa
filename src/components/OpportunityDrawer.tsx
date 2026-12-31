import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  ExternalLink,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import type { Opportunity } from '../types/exelsa';
import { getDeadlineCountdown, sanitizeExternalUrl } from '../utils/matching';
import { MarkdownContent } from './MarkdownContent';

interface OpportunityDrawerProps {
  opportunity: Opportunity | null;
  matchScore: number;
  isTracked: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleTrack: (oppId: string) => void;
  onToggleCompare: (oppId: string) => void;
}

export const OpportunityDrawer: React.FC<OpportunityDrawerProps> = ({
  opportunity,
  matchScore,
  isTracked,
  isCompared,
  onClose,
  onToggleTrack,
  onToggleCompare,
}) => {
  const [tab, setTab] = useState<'overview' | 'guide'>('overview');

  useEffect(() => {
    setTab('overview');
  }, [opportunity?.id]);

  useEffect(() => {
    if (!opportunity) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opportunity, onClose]);

  if (!opportunity) return null;

  const countdown = getDeadlineCountdown(opportunity.deadline);
  const safeApplyUrl = sanitizeExternalUrl(opportunity.applyUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 glass-panel"
      role="dialog"
      aria-modal="true"
      aria-label={opportunity.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl h-full overflow-y-auto border-l border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 border-b border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#12161F]/95 px-6 py-4 backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="font-medium text-neutral-700 dark:text-neutral-300">
                  {opportunity.organization}
                </span>
                <span aria-hidden="true">·</span>
                <span>{opportunity.source}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-medium text-indigo-700 dark:text-indigo-400 tabular-nums">
                  {matchScore}% Match
                </span>
              </div>
              <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-snug">
                {opportunity.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close opportunity details"
              className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-1 border-b border-neutral-200 dark:border-neutral-800 -mb-4 pb-0">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'overview'
                  ? 'border-indigo-700 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Overview & Eligibility
            </button>
            <button
              type="button"
              onClick={() => setTab('guide')}
              className={`px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'guide'
                  ? 'border-indigo-700 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
            >
              Exelsa Founder's Guide
            </button>
          </div>
        </div>

        <div className="flex-1 p-6 space-y-6">
          {opportunity.bannerImage && tab === 'overview' && (
            <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 aspect-[16/9]">
              <img
                src={opportunity.bannerImage}
                alt={opportunity.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          )}

          {tab === 'overview' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5 text-xs">
                <div>
                  <div className="text-neutral-500 dark:text-neutral-400">Deadline</div>
                  <div className={`mt-1 font-mono font-semibold tabular-nums ${
                    countdown.isUrgent
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-neutral-900 dark:text-neutral-100'
                  }`}>
                    {opportunity.deadline}
                  </div>
                  <div className={`text-[11px] ${
                    countdown.isUrgent ? 'text-red-600 dark:text-red-400 font-medium' : 'text-neutral-500'
                  }`}>
                    {countdown.label}
                  </div>
                </div>
                <div>
                  <div className="text-neutral-500 dark:text-neutral-400">Cost & Aid</div>
                  <div className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">
                    {opportunity.cost}
                  </div>
                </div>
                <div>
                  <div className="text-neutral-500 dark:text-neutral-400">Ages</div>
                  <div className="mt-1 font-mono font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums">
                    {opportunity.minAge}–{opportunity.maxAge} yrs
                  </div>
                </div>
                <div>
                  <div className="text-neutral-500 dark:text-neutral-400">Duration</div>
                  <div className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">
                    {opportunity.duration}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {opportunity.location} ({opportunity.scope})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  {opportunity.selectivity}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {opportunity.category}
                </span>
              </div>

              <section>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Overview
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                  {opportunity.summary}
                </p>
                {opportunity.costDetails && (
                  <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                    Financial details: {opportunity.costDetails}
                  </p>
                )}
              </section>

              <section>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Eligibility Criteria
                </h3>
                <ul className="mt-2 space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  {opportunity.eligibility.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  What You Gain
                </h3>
                <ul className="mt-2 space-y-2 text-sm text-neutral-700 dark:text-neutral-300 list-disc pl-5">
                  {opportunity.benefits.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                  Related fields:{' '}
                  <span className="text-neutral-700 dark:text-neutral-300">
                    {opportunity.interests.join(' · ')}
                  </span>
                </div>
              </section>
            </>
          ) : (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/40 p-5">
              {opportunity.founderGuide?.trim() ? (
                <MarkdownContent content={opportunity.founderGuide} />
              ) : (
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  No Founder's Guide has been published for this listing yet. Use the Gemini AI Scout to brainstorm tailored essay angles and application strategy.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#12161F]/95 px-6 py-4 backdrop-blur flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleTrack(opportunity.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isTracked
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {isTracked ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Saved in Tracker
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                  Save to Tracker
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(opportunity.id)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCompared
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-200'
                  : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {isCompared ? 'In Compare' : 'Compare'}
            </button>
          </div>

          {safeApplyUrl ? (
            <a
              href={safeApplyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              Apply Now
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          ) : (
            <span className="text-xs text-neutral-500">External link unavailable</span>
          )}
        </div>
      </div>
    </div>
  );
};
