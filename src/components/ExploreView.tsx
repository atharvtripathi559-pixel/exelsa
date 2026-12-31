import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  RotateCcw,
  Search,
  Square,
} from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_COSTS,
  OPPORTUNITY_SCOPES,
  type Opportunity,
  type StudentProfile,
} from '../types/exelsa';
import { HERO_BANNER_IMG } from '../data/seedData';
import { computeMatchScore, getDeadlineCountdown } from '../utils/matching';

interface ExploreViewProps {
  opportunities: Opportunity[];
  profile: StudentProfile;
  trackedIds: Set<string>;
  compareIds: string[];
  onOpenDrawer: (opp: Opportunity) => void;
  onToggleTrack: (oppId: string) => void;
  onToggleCompare: (oppId: string) => void;
  onOpenCompare: () => void;
  onOpenProfile: () => void;
  onOpenScout: () => void;
}

type SortOption = 'match' | 'deadline' | 'newest';

export const ExploreView: React.FC<ExploreViewProps> = ({
  opportunities,
  profile,
  trackedIds,
  compareIds,
  onOpenDrawer,
  onToggleTrack,
  onToggleCompare,
  onOpenCompare,
  onOpenProfile,
  onOpenScout,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [scope, setScope] = useState<string>('All');
  const [ageFilter, setAgeFilter] = useState<string>('All');
  const [cost, setCost] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('match');

  const published = useMemo(
    () => opportunities.filter((o) => o.status === 'published'),
    [opportunities]
  );

  const scored = useMemo(
    () =>
      published.map((opp) => ({
        opp,
        match: computeMatchScore(opp, profile),
        countdown: getDeadlineCountdown(opp.deadline),
      })),
    [published, profile]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scored.filter(({ opp }) => {
      if (category !== 'All' && opp.category !== category) return false;
      if (scope !== 'All' && opp.scope !== scope) return false;
      if (cost !== 'All' && opp.cost !== cost) return false;
      if (ageFilter !== 'All') {
        const ageNum = Number(ageFilter);
        if (ageNum < opp.minAge || ageNum > opp.maxAge) return false;
      }
      if (q) {
        const hay = `${opp.title} ${opp.organization} ${opp.summary} ${opp.location} ${opp.interests.join(' ')} ${opp.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'match') return b.match - a.match;
      if (sortBy === 'deadline') return a.countdown.daysLeft - b.countdown.daysLeft;
      return Date.parse(b.opp.createdAt) - Date.parse(a.opp.createdAt);
    });
    return list;
  }, [scored, search, category, scope, ageFilter, cost, sortBy]);

  const urgentCount = useMemo(
    () => scored.filter((item) => item.countdown.isUrgent && !item.countdown.isExpired).length,
    [scored]
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setScope('All');
    setAgeFilter('All');
    setCost('All');
    setSortBy('match');
  };

  const hasActiveFilters =
    Boolean(search.trim()) ||
    category !== 'All' ||
    scope !== 'All' ||
    ageFilter !== 'All' ||
    cost !== 'All';

  return (
    <div className="space-y-6">
      {/* Calm editorial banner */}
      <section className="relative overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-900">
        <img
          src={HERO_BANNER_IMG}
          alt="Sunlit modern university atrium library"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D11]/90 via-[#0B0D11]/75 to-[#0B0D11]/45" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6 px-6 py-7 sm:px-8 sm:py-8">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Opportunities tailored for ages 14–17
            </h1>
            <p className="mt-2 text-sm text-neutral-200 leading-relaxed max-w-xl">
              Discover curated summer programs, research fellowships, internships, and volunteering — scored live for{' '}
              <span className="font-medium text-white">
                {profile.age}-year-olds in {profile.city || profile.country || 'your region'}
              </span>
              .
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-neutral-300 tabular-nums">
              <span>{published.length} live programs</span>
              <span aria-hidden="true">·</span>
              <span>{trackedIds.size} tracked</span>
              <span aria-hidden="true">·</span>
              <span className={urgentCount > 0 ? 'text-red-300 font-medium' : ''}>
                {urgentCount} closing under 7 days
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tune Match Profile
            </button>
            <button
              type="button"
              onClick={onOpenScout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask AI Scout
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Multi-filter toolbar */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-4 space-y-3">
        <div className="space-y-3">
          <div className="relative w-full">
            <Search
              className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search programs, organizations, locations, or interests (e.g. AI, economics, Bengaluru)..."
              aria-label="Search opportunities"
              className="w-full rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0B0D11] pl-9 pr-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Categories</option>
              {OPPORTUNITY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              aria-label="Filter by scope"
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">All Scopes</option>
              {OPPORTUNITY_SCOPES.map((s) => (
                <option key={s} value={s}>{s === 'Local' ? 'Near Me / Local' : s}</option>
              ))}
            </select>

            <select
              value={ageFilter}
              onChange={(e) => setAgeFilter(e.target.value)}
              aria-label="Filter by age"
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">Ages 14–17</option>
              {[14, 15, 16, 17].map((a) => (
                <option key={a} value={String(a)}>Age {a}</option>
              ))}
            </select>

            <select
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              aria-label="Filter by cost"
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:border-indigo-600 focus:outline-none"
            >
              <option value="All">Any Cost</option>
              {OPPORTUNITY_COSTS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort opportunities"
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:border-indigo-600 focus:outline-none sm:ml-auto"
            >
              <option value="match">Sort: Best AI Match</option>
              <option value="deadline">Sort: Nearest Deadline</option>
              <option value="newest">Sort: Newest</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <div className="flex items-center gap-3">
            <span className="tabular-nums">
              Showing <strong className="text-neutral-900 dark:text-neutral-100">{filtered.length}</strong> of {published.length} opportunities
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer tabular-nums"
            >
              Compare selected ({compareIds.length}/3)
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Cards grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-16 px-6 text-center">
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            No opportunities match these filters
          </h3>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Try clearing a filter or ask the Gemini AI Scout to search the live web for new options.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onOpenScout}
              className="rounded-lg bg-indigo-700 hover:bg-indigo-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Search with AI Scout
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(({ opp, match, countdown }) => {
            const isTracked = trackedIds.has(opp.id);
            const isCompared = compareIds.includes(opp.id);
            const compareFull = !isCompared && compareIds.length >= 3;

            return (
              <article
                key={opp.id}
                className="group flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 transition-colors hover:border-indigo-300 dark:hover:border-indigo-800"
              >
                {/* Top metadata line — clean unboxed typography */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-neutral-500 dark:text-neutral-400 font-medium">
                    {opp.organization}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      match >= 80
                        ? 'text-indigo-700 dark:text-indigo-400'
                        : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {match}% Match
                  </span>
                </div>

                {/* Title */}
                <button
                  type="button"
                  onClick={() => onOpenDrawer(opp)}
                  className="mt-2.5 text-left text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors cursor-pointer leading-snug"
                >
                  {opp.title}
                </button>

                {/* Unboxed metadata row */}
                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>{opp.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{opp.scope}</span>
                  <span aria-hidden="true">·</span>
                  <span className={opp.cost === 'Free' || opp.cost === 'Full Financial Aid' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : ''}>
                    {opp.cost}
                  </span>
                </div>

                <div className="mt-3 flex-1">
                  <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed line-clamp-2">
                    {opp.summary}
                  </p>
                </div>

                {/* Countdown & Source row */}
                <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                      countdown.isUrgent
                        ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900'
                        : 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300'
                    }`}
                  >
                    {countdown.label}
                  </span>

                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {opp.source}
                  </span>
                </div>

                {/* Action controls */}
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleTrack(opp.id)}
                      aria-label={isTracked ? `Remove ${opp.title} from tracker` : `Save ${opp.title} to tracker`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isTracked
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                          : 'border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      {isTracked ? (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          Saved
                        </>
                      ) : (
                        <>
                          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          Save
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={compareFull}
                      onClick={() => onToggleCompare(opp.id)}
                      aria-label={isCompared ? `Remove ${opp.title} from compare` : `Compare ${opp.title}`}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        compareFull
                          ? 'opacity-40 cursor-not-allowed text-neutral-400'
                          : isCompared
                            ? 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 cursor-pointer'
                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer'
                      }`}
                    >
                      {isCompared ? (
                        <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      Compare
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDrawer(opp)}
                    className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
