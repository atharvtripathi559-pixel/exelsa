import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Columns3,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  TRACKER_STAGES,
  type Opportunity,
  type StudentProfile,
  type TrackerEntry,
  type TrackerStage,
} from '../types/exelsa';
import { computeChecklistProgress, getDeadlineCountdown } from '../utils/matching';
import { MarkdownContent } from './MarkdownContent';

interface TrackerViewProps {
  tracker: TrackerEntry[];
  opportunities: Opportunity[];
  profile: StudentProfile;
  onUpdateEntry: (oppId: string, patch: Partial<TrackerEntry>) => void;
  onRemoveEntry: (oppId: string) => void;
  onOpenDrawer: (opp: Opportunity) => void;
  onGoExplore: () => void;
}

export const TrackerView: React.FC<TrackerViewProps> = ({
  tracker,
  opportunities,
  profile,
  onUpdateEntry,
  onRemoveEntry,
  onOpenDrawer,
  onGoExplore,
}) => {
  const [viewMode, setViewMode] = useState<'kanban' | 'timeline'>('kanban');
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [newChecklistLabel, setNewChecklistLabel] = useState('');
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapError, setRoadmapError] = useState('');

  const oppMap = useMemo(
    () => new Map(opportunities.map((o) => [o.id, o])),
    [opportunities]
  );

  const enriched = useMemo(() => {
    return tracker
      .map((entry) => {
        const opp = oppMap.get(entry.opportunityId);
        if (!opp) return null;
        return {
          entry,
          opp,
          progress: computeChecklistProgress(entry.checklist),
          countdown: getDeadlineCountdown(opp.deadline),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [tracker, oppMap]);

  const activeItem = enriched.find((item) => item.entry.opportunityId === activeEntryId) || null;

  const toggleChecklistItem = (entry: TrackerEntry, itemId: string) => {
    const next = entry.checklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    onUpdateEntry(entry.opportunityId, { checklist: next });
  };

  const addChecklistItem = (entry: TrackerEntry) => {
    const label = newChecklistLabel.trim();
    if (!label) return;
    const next = [
      ...entry.checklist,
      { id: `item-${Date.now()}`, label: label.slice(0, 80), done: false },
    ];
    onUpdateEntry(entry.opportunityId, { checklist: next });
    setNewChecklistLabel('');
  };

  const removeChecklistItem = (entry: TrackerEntry, itemId: string) => {
    const next = entry.checklist.filter((item) => item.id !== itemId);
    onUpdateEntry(entry.opportunityId, { checklist: next });
  };

  const generateRoadmap = async (entry: TrackerEntry, opp: Opportunity) => {
    setRoadmapLoading(true);
    setRoadmapError('');
    try {
      const res = await fetch('/api/scout/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunity: opp, profile }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate preparation roadmap.');
      }
      onUpdateEntry(entry.opportunityId, { aiRoadmap: data.roadmap });
    } catch (err) {
      setRoadmapError(err instanceof Error ? err.message : 'Network error generating roadmap.');
    } finally {
      setRoadmapLoading(false);
    }
  };

  if (enriched.length === 0) {
    return (
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-20 px-6 text-center">
        <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          Your Application Tracker is empty
        </h2>
        <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
          Save opportunities from Explore or the Gemini AI Scout to track Kanban stages, document checklists, notes, and AI preparation roadmaps.
        </p>
        <button
          type="button"
          onClick={onGoExplore}
          className="mt-5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
        >
          Browse Opportunities
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            My Application Tracker
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400 tabular-nums">
            {enriched.length} active {enriched.length === 1 ? 'application' : 'applications'} · Click any card to edit documents, notes, or generate an AI prep roadmap.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'kanban'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <Columns3 className="w-3.5 h-3.5" aria-hidden="true" />
            Kanban Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            Deadline Timeline
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 overflow-x-auto pb-2">
          {TRACKER_STAGES.map((stage) => {
            const stageItems = enriched.filter((item) => item.entry.stage === stage);
            return (
              <div
                key={stage}
                className="flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A] p-3 min-h-[320px]"
              >
                <div className="flex items-center justify-between px-1 pb-3 border-b border-neutral-200/80 dark:border-neutral-800/80">
                  <h2 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                    {stage}
                  </h2>
                  <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                    {stageItems.length}
                  </span>
                </div>

                <div className="mt-3 space-y-3 flex-1">
                  {stageItems.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-neutral-400">
                      No applications here
                    </div>
                  ) : (
                    stageItems.map(({ entry, opp, progress, countdown }) => (
                      <div
                        key={entry.opportunityId}
                        className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-3.5 space-y-2.5 transition-colors hover:border-indigo-400 dark:hover:border-indigo-700"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRoadmapError('');
                            setActiveEntryId(entry.opportunityId);
                          }}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                            {opp.organization}
                          </div>
                          <div className="mt-0.5 text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                            {opp.title}
                          </div>
                        </button>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                            <span>Checklist</span>
                            <span className="font-mono font-medium">{progress}%</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                            <div
                              className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="space-y-2 pt-0.5">
                          <div className={`font-mono text-[11px] tabular-nums whitespace-nowrap ${
                            countdown.isUrgent
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : 'text-neutral-500 dark:text-neutral-400'
                          }`}>
                            {countdown.label}
                          </div>
                          <select
                            value={entry.stage}
                            aria-label={`Move ${opp.title} stage`}
                            onChange={(e) =>
                              onUpdateEntry(entry.opportunityId, {
                                stage: e.target.value as TrackerStage,
                              })
                            }
                            className="w-full rounded-md border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0B0D11] px-2 py-1 text-[11px] text-neutral-700 dark:text-neutral-300 focus:border-indigo-500 focus:outline-none"
                          >
                            {TRACKER_STAGES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] divide-y divide-neutral-200 dark:divide-neutral-800">
          {[...enriched]
            .sort((a, b) => a.countdown.daysLeft - b.countdown.daysLeft)
            .map(({ entry, opp, progress, countdown }) => (
              <div
                key={entry.opportunityId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-24 shrink-0">
                    <div className={`font-mono text-xs font-semibold tabular-nums ${
                      countdown.isUrgent
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-neutral-900 dark:text-neutral-100'
                    }`}>
                      {opp.deadline}
                    </div>
                    <div className={`text-[11px] tabular-nums ${
                      countdown.isUrgent ? 'text-red-600 dark:text-red-400 font-medium' : 'text-neutral-500'
                    }`}>
                      {countdown.label}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRoadmapError('');
                        setActiveEntryId(entry.opportunityId);
                      }}
                      className="text-left text-base font-semibold text-neutral-900 dark:text-neutral-100 hover:text-indigo-700 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      {opp.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span>{opp.organization}</span>
                      <span aria-hidden="true">·</span>
                      <span>Stage: {entry.stage}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{progress}% ready</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:block w-28 h-2 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRoadmapError('');
                      setActiveEntryId(entry.opportunityId);
                    }}
                    className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                  >
                    Open Workspace
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {/* Application detail modal (Checklist, Notes, AI Prep Roadmap) */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${activeItem.opp.title}`}
          onClick={() => setActiveEntryId(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span>{activeItem.opp.organization}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Due {activeItem.opp.deadline}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
                    {activeItem.progress}% Complete
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-neutral-900 dark:text-neutral-100">
                  {activeItem.opp.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close application workspace"
                onClick={() => setActiveEntryId(null)}
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <label htmlFor="tracker-stage-select" className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Stage
                </label>
                <select
                  id="tracker-stage-select"
                  value={activeItem.entry.stage}
                  onChange={(e) =>
                    onUpdateEntry(activeItem.entry.opportunityId, {
                      stage: e.target.value as TrackerStage,
                    })
                  }
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100"
                >
                  {TRACKER_STAGES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenDrawer(activeItem.opp)}
                  className="text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  View Program Guide
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRemoveEntry(activeItem.entry.opportunityId);
                    setActiveEntryId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/70 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>

            {/* Checklist */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  Document Checklist
                </h3>
                <span className="text-xs font-mono text-neutral-500 tabular-nums">
                  {activeItem.entry.checklist.filter((c) => c.done).length}/{activeItem.entry.checklist.length} done
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${activeItem.progress}%` }}
                />
              </div>

              <div className="space-y-2">
                {activeItem.entry.checklist.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-neutral-200 dark:border-neutral-800 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => toggleChecklistItem(activeItem.entry, item.id)}
                      className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-neutral-400 shrink-0" />
                      )}
                      <span className={`text-sm ${item.done ? 'line-through text-neutral-400' : 'text-neutral-800 dark:text-neutral-200'}`}>
                        {item.label}
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete checklist item ${item.label}`}
                      onClick={() => removeChecklistItem(activeItem.entry, item.id)}
                      className="text-neutral-400 hover:text-red-500 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addChecklistItem(activeItem.entry);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={newChecklistLabel}
                  onChange={(e) => setNewChecklistLabel(e.target.value)}
                  placeholder="Add custom requirement (e.g., Portfolio PDF)..."
                  aria-label="New checklist requirement"
                  className="flex-1 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add
                </button>
              </form>
            </section>

            {/* Private notes */}
            <section className="space-y-2">
              <label htmlFor="tracker-notes" className="block text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Private Notes
              </label>
              <textarea
                id="tracker-notes"
                rows={3}
                value={activeItem.entry.notes}
                onChange={(e) =>
                  onUpdateEntry(activeItem.entry.opportunityId, { notes: e.target.value })
                }
                placeholder="Draft essay hooks, teacher email reminders, or link ideas..."
                className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-600 focus:outline-none"
              />
            </section>

            {/* AI Prep Roadmap */}
            <section className="space-y-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    AI Preparation Roadmap
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Week-by-week plan counting backward from {activeItem.opp.deadline}.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={roadmapLoading}
                  onClick={() => generateRoadmap(activeItem.entry, activeItem.opp)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  {roadmapLoading
                    ? 'Generating...'
                    : activeItem.entry.aiRoadmap
                      ? 'Regenerate AI Prep Roadmap'
                      : 'Generate AI Prep Roadmap'}
                </button>
              </div>

              {roadmapError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {roadmapError}
                </p>
              )}

              {activeItem.entry.aiRoadmap && (
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800">
                  <MarkdownContent content={activeItem.entry.aiRoadmap} />
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
