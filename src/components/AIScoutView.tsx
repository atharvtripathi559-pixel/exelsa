import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ExternalLink,
  Globe,
  Loader2,
  MessageSquare,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  type GroundedSource,
  type OpportunityCategory,
  type ScoutChatMessage,
  type ScoutSuggestedOpportunity,
  type StudentProfile,
} from '../types/exelsa';
import { getDeadlineCountdown, sanitizeExternalUrl } from '../utils/matching';
import { MarkdownContent } from './MarkdownContent';

interface AIScoutViewProps {
  messages: ScoutChatMessage[];
  profile: StudentProfile;
  onSendMessage: (text: string) => Promise<void>;
  onSaveSuggested: (item: ScoutSuggestedOpportunity) => void;
  onClearChat: () => void;
  isLoading: boolean;
}

export const AIScoutView: React.FC<AIScoutViewProps> = ({
  messages,
  profile,
  onSendMessage,
  onSaveSuggested,
  onClearChat,
  isLoading,
}) => {
  const [mode, setMode] = useState<'search' | 'chat'>('search');

  // Structured Live Web Search state
  const [searchAge, setSearchAge] = useState<number>(profile.age || 15);
  const [searchLocation, setSearchLocation] = useState<string>(
    [profile.city, profile.country].filter(Boolean).join(', ')
  );
  const [searchCategory, setSearchCategory] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>(
    profile.interests.slice(0, 3).join(', ')
  );
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState<ScoutSuggestedOpportunity[]>([]);
  const [searchSources, setSearchSources] = useState<GroundedSource[]>([]);
  const [searchSuggestions, setSearchSuggestions] = useState<string[]>([]);
  const [lastSearchMeta, setLastSearchMeta] = useState<{
    foundCount: number;
    filteredOutExpired: number;
    searchedAt: string;
  } | null>(null);

  // Chat state
  const [input, setInput] = useState('');
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading]);

  const runLiveSearch = async (overrideQuery?: string) => {
    const activeQuery = (overrideQuery ?? searchQuery).trim();
    if (overrideQuery !== undefined) {
      setSearchQuery(overrideQuery);
    }
    setSearchBusy(true);
    setSearchError('');
    try {
      const res = await fetch('/api/scout-opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age: searchAge,
          location: searchLocation.trim(),
          category: (searchCategory || '') as OpportunityCategory | '',
          query: activeQuery,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Live web search failed.');
      }
      setSearchResults(Array.isArray(data.opportunities) ? data.opportunities : []);
      setSearchSources(Array.isArray(data.sources) ? data.sources : []);
      setSearchSuggestions(Array.isArray(data.searchSuggestions) ? data.searchSuggestions : []);
      setLastSearchMeta({
        foundCount: Number(data.foundCount) || 0,
        filteredOutExpired: Number(data.filteredOutExpired) || 0,
        searchedAt: data.searchedAt || new Date().toISOString(),
      });
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to complete live web search.'
      );
    } finally {
      setSearchBusy(false);
    }
  };

  const quickActions = [
    {
      label: 'Find Opportunities Near Me',
      prompt: `Find real, upcoming free or full-aid programs, internships, or volunteering opportunities near ${profile.city || 'India'}, ${profile.country || ''} or online for a ${profile.age}-year-old interested in ${profile.interests.slice(0, 2).join(' and ') || 'STEM and economics'}.`,
    },
    {
      label: 'Check My Eligibility',
      prompt: `I am a ${profile.age}-year-old in ${profile.grade} from ${profile.country || 'India'} needing financial aid (${profile.needsFinancialAid ? 'yes' : 'flexible'}). Which top international summer and research programs am I eligible to apply for right now?`,
    },
    {
      label: 'Brainstorm Essay Angles',
      prompt: `Give me 3 distinctive, personal essay angles for a ${profile.age}-year-old interested in ${profile.interests.slice(0, 2).join(' and ') || 'AI and economics'} applying to selective youth research fellowships.`,
    },
    {
      label: 'Suggest a Research Project',
      prompt: `Suggest 3 original, publishable high-school research projects a ${profile.age}-year-old could complete in 8 weeks using open datasets around ${profile.interests[0] || 'AI and society'}.`,
    },
  ];

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleSave = (opp: ScoutSuggestedOpportunity) => {
    const key = `${opp.title}::${opp.organization}`;
    setSavedKeys((prev) => new Set(prev).add(key));
    onSaveSuggested(opp);
  };

  return (
    <div className="space-y-4">
      {/* Header + Mode switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Gemini AI Opportunity Scout
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Live web search powered by Tavily &amp; Gemini — verified upcoming programs for ages 14–17.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-1 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'search'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Live Web Finder
          </button>
          <button
            type="button"
            onClick={() => setMode('chat')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'chat'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            AI Mentor Chat
          </button>
        </div>
      </div>

      {mode === 'search' ? (
        <div className="space-y-5">
          {/* Structured Live Search Panel */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLiveSearch();
            }}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[100px_1fr_190px] gap-3">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Age
                </span>
                <select
                  value={searchAge}
                  onChange={(e) => setSearchAge(Number(e.target.value))}
                  aria-label="Student age"
                  className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
                >
                  {[14, 15, 16, 17].map((a) => (
                    <option key={a} value={a}>
                      {a} yrs
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  City / Country
                </span>
                <input
                  type="text"
                  value={searchLocation}
                  onChange={(e) => setSearchLocation(e.target.value)}
                  placeholder="e.g. Bengaluru, India or Remote / Global"
                  className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-indigo-600 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Category
                </span>
                <select
                  value={searchCategory}
                  onChange={(e) => setSearchCategory(e.target.value)}
                  aria-label="Opportunity category"
                  className="mt-1.5 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-[#0B0D11] px-2.5 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
                >
                  <option value="">All Categories</option>
                  {OPPORTUNITY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Interests or keywords (e.g. free AI research, climate internship, economics fellowship)"
                  aria-label="Interests or search keywords"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/60 dark:bg-[#0B0D11] pl-9 pr-3 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={searchBusy}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-60 px-5 py-2.5 text-xs font-semibold text-white transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              >
                {searchBusy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Searching live web…
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Search Live Web
                  </>
                )}
              </button>
            </div>

            {/* Starter prompt chips when no results yet */}
            {searchResults.length === 0 && !searchBusy && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  Try:
                </span>
                {[
                  'Free winter AI research programs',
                  'Paid or free economics summer programs',
                  'High school climate volunteering near India',
                  'Remote coding internships for ages 15–17',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void runLiveSearch(sample)}
                    className="rounded-md border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </form>

          {searchError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs font-medium text-red-700 dark:text-red-300">
              {searchError}
            </div>
          )}

          {/* Google Search Suggestions metadata chips */}
          {searchSuggestions.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Related Search Suggestions
              </div>
              <div className="flex flex-wrap gap-2">
                {searchSuggestions.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={searchBusy}
                    onClick={() => void runLiveSearch(chip)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer"
                  >
                    <Search className="w-3 h-3 text-neutral-400" aria-hidden="true" />
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results summary */}
          {lastSearchMeta && !searchBusy && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span>
                Found <strong className="text-neutral-900 dark:text-neutral-100">{lastSearchMeta.foundCount}</strong> upcoming verified opportunities
                {lastSearchMeta.filteredOutExpired > 0
                  ? ` (${lastSearchMeta.filteredOutExpired} expired result(s) filtered out)`
                  : ''}
              </span>
              <span className="font-mono text-[11px]">
                Searched {new Date(lastSearchMeta.searchedAt).toLocaleTimeString()}
              </span>
            </div>
          )}

          {/* Search results grid */}
          {searchBusy ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-52 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 animate-pulse space-y-3"
                >
                  <div className="h-3 w-1/3 rounded bg-neutral-200 dark:bg-neutral-800" />
                  <div className="h-5 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
                  <div className="h-12 w-full rounded bg-neutral-100 dark:bg-neutral-800/60" />
                </div>
              ))}
            </div>
          ) : searchResults.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {searchResults.map((opp, idx) => {
                const key = `${opp.title}::${opp.organization}`;
                const isSaved = savedKeys.has(key);
                const safeUrl = sanitizeExternalUrl(opp.officialUrl || opp.applyUrl);
                const countdown = getDeadlineCountdown(opp.deadline);
                const displayCost = opp.costType || opp.cost;

                return (
                  <article
                    key={`${key}-${idx}`}
                    className="flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <span className="text-neutral-500 dark:text-neutral-400 truncate">
                        {opp.organization}
                      </span>
                      <span className="text-[11px] font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0">
                        AI Daily Scout
                      </span>
                    </div>

                    <h2 className="mt-1.5 text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-snug">
                      {opp.title}
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <span>{opp.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{opp.scope}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        {displayCost}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Ages {opp.minAge}–{opp.maxAge}</span>
                    </div>

                    <div className="mt-3 flex-1 space-y-2.5">
                      <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        {opp.summary}
                      </p>

                      {opp.applicationTips && (
                        <div className="rounded-lg bg-neutral-50 dark:bg-[#0B0D11] border border-neutral-100 dark:border-neutral-800 px-3 py-2 text-xs text-neutral-600 dark:text-neutral-300">
                          <span className="font-semibold text-neutral-800 dark:text-neutral-100">
                            Tip:{' '}
                          </span>
                          {opp.applicationTips}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 text-xs border-t border-neutral-100 dark:border-neutral-800 pt-3">
                      <span
                        className={`font-mono text-[11px] font-medium tabular-nums whitespace-nowrap ${
                          countdown.isUrgent
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-neutral-600 dark:text-neutral-300'
                        }`}
                      >
                        Due {opp.deadline} · {countdown.label}
                      </span>
                      <span className="text-[11px] text-neutral-500 truncate">
                        {opp.location}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSave(opp)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          isSaved
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                            : 'bg-indigo-700 hover:bg-indigo-800 text-white'
                        }`}
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        {isSaved ? 'Saved to Tracker' : '+ Save to My Tracker'}
                      </button>

                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap"
                        >
                          Official Page
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-white/60 dark:bg-[#12161F]/60 py-14 px-6 text-center space-y-2">
              <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Ready to search the live web
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
                Enter your age, location, and interests above to discover real, upcoming programs with verified official links and one-click saving to your Tracker.
              </p>
            </div>
          )}

          {/* Grounded web sources footer */}
          {searchSources.length > 0 && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-4">
              <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                Verified Web Sources
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {searchSources.map((src, i) => {
                  const safe = sanitizeExternalUrl(src.url);
                  if (!safe) return null;
                  let host = safe;
                  try {
                    host = new URL(safe).hostname.replace(/^www\./, '');
                  } catch {
                    // keep safe
                  }
                  return (
                    <a
                      key={`src-${i}`}
                      href={safe}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-400 hover:underline"
                    >
                      {src.title?.slice(0, 40) || host}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Existing Conversational AI Mentor Chat */
        <div className="flex flex-col h-[calc(100vh-12rem)] min-h-[500px] max-h-[820px] rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 px-5 py-3">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Mentorship chat tailored to Age {profile.age}, {profile.grade} · {profile.city || profile.country || 'Global'}
            </p>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-8 text-center space-y-5">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                    Ask your 24/7 academic mentor
                  </h2>
                  <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                    Check eligibility, brainstorm essays, or ask for personalized research ideas anytime.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {quickActions.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      disabled={isLoading}
                      onClick={() => void onSendMessage(chip.prompt)}
                      className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A] p-3.5 text-left transition-colors hover:border-indigo-400 dark:hover:border-indigo-700 cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {chip.label}
                      </div>
                      <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-2">
                        {chip.prompt}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-3xl rounded-xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-indigo-700 text-white text-sm'
                        : msg.isError
                          ? 'border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300 text-sm'
                          : 'border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A] text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : msg.isError ? (
                      <p className="leading-relaxed">{msg.content}</p>
                    ) : (
                      <div className="space-y-4">
                        <MarkdownContent content={msg.content} />

                        {msg.opportunities && msg.opportunities.length > 0 && (
                          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
                            <div className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                              Discovered Opportunities
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {msg.opportunities.map((opp, idx) => {
                                const key = `${opp.title}::${opp.organization}`;
                                const isSaved = savedKeys.has(key);
                                const safeUrl = sanitizeExternalUrl(opp.officialUrl || opp.applyUrl);
                                return (
                                  <div
                                    key={`${msg.id}-opp-${idx}`}
                                    className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] p-3.5 space-y-2"
                                  >
                                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                      {opp.organization} · {opp.category}
                                    </div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                                      {opp.title}
                                    </div>
                                    <div className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2">
                                      {opp.summary}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-neutral-500 tabular-nums">
                                      <span>Due {opp.deadline}</span>
                                      <span aria-hidden="true">·</span>
                                      <span>{opp.costType || opp.cost}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => handleSave(opp)}
                                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                          isSaved
                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                                            : 'bg-indigo-700 hover:bg-indigo-800 text-white'
                                        }`}
                                      >
                                        <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
                                        {isSaved ? 'Saved to Tracker' : '+ Save to My Tracker'}
                                      </button>

                                      {safeUrl && (
                                        <a
                                          href={safeUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-400 hover:underline"
                                        >
                                          Visit
                                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800">
                            <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400 mb-1.5">
                              Grounded web sources
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                              {msg.sources.map((src, i) => {
                                const safe = sanitizeExternalUrl(src.url);
                                if (!safe) return null;
                                let host = safe;
                                try {
                                  host = new URL(safe).hostname.replace(/^www\./, '');
                                } catch {
                                  // fallback
                                }
                                return (
                                  <a
                                    key={`${msg.id}-src-${i}`}
                                    href={safe}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-400 hover:underline"
                                  >
                                    {src.title?.slice(0, 36) || host}
                                    <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                                  </a>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {isLoading && (
              <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Searching live web opportunities with Gemini...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="flex items-center gap-2 border-t border-neutral-200 dark:border-neutral-800 p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Ask about free winter research, internships near you, essay hooks..."
              aria-label="Message Gemini AI Scout"
              className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:border-indigo-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
