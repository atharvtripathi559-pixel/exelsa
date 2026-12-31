import React, { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_COSTS,
  OPPORTUNITY_SCOPES,
  type AdminSettings,
  type Opportunity,
  type OpportunityCategory,
  type OpportunityCost,
  type OpportunityScope,
  type PostReport,
  type ScoutRunLog,
  type StudentProject,
} from '../types/exelsa';
import { sanitizeExternalUrl } from '../utils/matching';
import { MarkdownContent } from './MarkdownContent';

interface AdminStudioViewProps {
  opportunities: Opportunity[];
  reviewQueueItems: Opportunity[];
  projects: StudentProject[];
  reports: PostReport[];
  scoutLogs: ScoutRunLog[];
  settings: AdminSettings;
  isScoutRunning: boolean;
  scoutError: string;
  scoutSummary?: string;
  isSeeding?: boolean;
  onSeedCatalog?: () => Promise<void>;
  onRunDailyScout: () => Promise<void>;
  onUpdateSettings: (patch: Partial<AdminSettings>) => void;
  onSaveOpportunity: (opp: Opportunity) => void;
  onDeleteOpportunity: (id: string) => void;
  onApproveReviewItem: (opp: Opportunity) => void;
  onRejectReviewItem: (id: string) => void;
  onResolveReport: (reportId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

const EMPTY_FORM: Omit<Opportunity, 'id' | 'createdAt'> = {
  title: '',
  organization: '',
  category: 'Summer Program',
  scope: 'Online',
  location: 'Online (Global)',
  deadline: '2027-03-15',
  minAge: 14,
  maxAge: 17,
  cost: 'Free',
  costDetails: 'No fee',
  selectivity: 'Selective',
  duration: '4 weeks',
  summary: '',
  eligibility: ['High school students ages 14–17'],
  benefits: ['Certificate and mentorship'],
  interests: ['AI & Machine Learning'],
  applyUrl: 'https://',
  source: 'Founder Curated',
  status: 'published',
  founderGuide: '## Exelsa Founder\'s Guide\n\n- Share your **application tips** and financial aid strategy here.',
};

export const AdminStudioView: React.FC<AdminStudioViewProps> = ({
  opportunities,
  reviewQueueItems,
  projects,
  reports,
  scoutLogs,
  settings,
  isScoutRunning,
  scoutError,
  scoutSummary,
  isSeeding,
  onSeedCatalog,
  onRunDailyScout,
  onUpdateSettings,
  onSaveOpportunity,
  onDeleteOpportunity,
  onApproveReviewItem,
  onRejectReviewItem,
  onResolveReport,
  onDeleteProject,
}) => {
  const [section, setSection] = useState<'overview' | 'listings' | 'scout' | 'moderation'>('overview');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [previewMd, setPreviewMd] = useState(false);
  const [form, setForm] = useState<Omit<Opportunity, 'id' | 'createdAt'>>(EMPTY_FORM);
  const [eligText, setEligText] = useState('High school students ages 14–17');
  const [benefitsText, setBenefitsText] = useState('Certificate and mentorship');
  const [interestsText, setInterestsText] = useState('AI & Machine Learning');

  const reviewQueue = reviewQueueItems;
  const openReports = useMemo(
    () => reports.filter((r) => !r.resolved),
    [reports]
  );
  const aiThisWeek = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000;
    return opportunities.filter(
      (o) => o.source === 'AI Daily Scout' && Date.parse(o.createdAt) >= weekAgo
    ).length;
  }, [opportunities]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEligText(EMPTY_FORM.eligibility.join('\n'));
    setBenefitsText(EMPTY_FORM.benefits.join('\n'));
    setInterestsText(EMPTY_FORM.interests.join(', '));
    setPreviewMd(false);
    setShowEditor(true);
  };

  const openEdit = (opp: Opportunity) => {
    setEditingId(opp.id);
    const { id: _id, createdAt: _createdAt, ...rest } = opp;
    setForm(rest);
    setEligText(opp.eligibility.join('\n'));
    setBenefitsText(opp.benefits.join('\n'));
    setInterestsText(opp.interests.join(', '));
    setPreviewMd(false);
    setShowEditor(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.organization.trim()) return;
    const safeUrl = sanitizeExternalUrl(form.applyUrl) || 'https://example.org';
    const existing = editingId ? opportunities.find((o) => o.id === editingId) : undefined;
    const next: Opportunity = {
      ...form,
      id: editingId || `opp-${Date.now()}`,
      title: form.title.trim(),
      organization: form.organization.trim(),
      applyUrl: safeUrl,
      eligibility: eligText.split('\n').map((s) => s.trim()).filter(Boolean),
      benefits: benefitsText.split('\n').map((s) => s.trim()).filter(Boolean),
      interests: interestsText.split(',').map((s) => s.trim()).filter(Boolean),
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    onSaveOpportunity(next);
    setShowEditor(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Exelsa Admin Studio
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Founder workspace · Curate opportunities, author Founder's Guides, control Daily Gemini Scout, and moderate posts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSeedCatalog && (
            <button
              type="button"
              disabled={isSeeding}
              onClick={onSeedCatalog}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-3.5 py-2 text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {isSeeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Database className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              Seed Starter Catalog (8 Opps + 3 Projects)
            </button>
          )}
          <button
            type="button"
            disabled={isScoutRunning}
            onClick={onRunDailyScout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-3.5 py-2 text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {isScoutRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isScoutRunning ? 'Running AI Scout…' : 'Run AI Scout Now'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Opportunity
          </button>
        </div>
      </div>

      {/* KPI stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Opportunities', value: opportunities.length, note: `${reviewQueue.length} in review queue` },
          { label: 'Active Student Profiles', value: 142, note: 'Workspace benchmark' },
          { label: 'Open Student Projects', value: projects.length, note: 'Team & Project Hub' },
          { label: 'AI Discoveries (7d)', value: aiThisWeek, note: scoutLogs.length ? `${scoutLogs.length} scout run(s)` : 'No runs yet' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5"
          >
            <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              {stat.label}
            </div>
            <div className="mt-2 font-mono text-2xl font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums">
              {stat.value}
            </div>
            <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              {stat.note}
            </div>
          </div>
        ))}
      </div>

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-1">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'listings', label: `Opportunity Manager (${opportunities.length})` },
          { id: 'scout', label: `AI Daily Scout (${reviewQueue.length} queued)` },
          { id: 'moderation', label: `Reported Posts (${openReports.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id as typeof section)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              section === item.id
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {scoutSummary && !scoutError && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {scoutSummary}
        </div>
      )}

      {scoutError && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium ${
            scoutError.includes('TAVILY_API_KEY')
              ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
          }`}
        >
          {scoutError}
        </div>
      )}

      {section === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Autonomous Daily Scout Controls
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Last scout run (<span className="font-mono">app_settings/scout</span>):{' '}
              <span className="font-mono text-neutral-800 dark:text-neutral-200">
                {settings.lastScoutRun ? new Date(settings.lastScoutRun).toLocaleString() : 'Never'}
              </span>
            </p>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-neutral-200 dark:border-neutral-800 p-3.5">
              <div>
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                  {settings.autoPublish ? 'Auto-Publish Daily AI Finds Live' : 'Hold in AI Review Queue'}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Toggle whether newly discovered programs publish directly to Explore or wait in <span className="font-mono">ai_review_queue</span> for approval.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoPublish}
                aria-label="Toggle auto-publish daily AI finds"
                onClick={() =>
                  onUpdateSettings({ autoPublish: !settings.autoPublish })
                }
                className={`relative h-6 w-11 rounded-full transition-colors shrink-0 cursor-pointer ${
                  settings.autoPublish ? 'bg-indigo-600' : 'bg-neutral-300 dark:bg-neutral-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    settings.autoPublish ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              Recent Scout Logs
            </h2>
            <div className="space-y-2.5">
              {scoutLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="border-b border-neutral-100 dark:border-neutral-800 pb-2.5 last:border-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between gap-2 text-neutral-500 font-mono">
                    <span>{new Date(log.timestamp).toLocaleString()}</span>
                    <span className={log.status === 'success' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}>
                      {log.status} · +{log.addedCount} added
                    </span>
                  </div>
                  <p className="mt-1 text-neutral-700 dark:text-neutral-300">{log.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'listings' && (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F]">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A] text-neutral-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Program</th>
                <th className="px-4 py-3 font-semibold">Category / Scope</th>
                <th className="px-4 py-3 font-semibold">Deadline</th>
                <th className="px-4 py-3 font-semibold">Source & Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {opportunities.map((opp) => (
                <tr key={opp.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                      {opp.title}
                    </div>
                    <div className="text-[11px] text-neutral-500">{opp.organization}</div>
                  </td>
                  <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">
                    {opp.category} · {opp.scope}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums text-neutral-700 dark:text-neutral-300">
                    {opp.deadline}
                  </td>
                  <td className="px-4 py-3 text-neutral-600 dark:text-neutral-300">
                    {opp.source} ·{' '}
                    <span className={opp.status === 'published' ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                      {opp.status === 'published' ? 'Live' : 'Review Queue'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(opp)}
                        aria-label={`Edit ${opp.title}`}
                        className="rounded p-1.5 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteOpportunity(opp.id)}
                        aria-label={`Delete ${opp.title}`}
                        className="rounded p-1.5 text-neutral-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'scout' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Publishing Mode: {settings.autoPublish ? 'Auto-Publish Live' : 'Hold in Review Queue'}
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Daily freshness triggers automatically when more than 24 hours have passed since {settings.lastScoutRun ? new Date(settings.lastScoutRun).toLocaleString() : 'the last run'}.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ autoPublish: !settings.autoPublish })
              }
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-3.5 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
            >
              Switch to {settings.autoPublish ? 'Hold in Review Queue' : 'Auto-Publish Daily AI Finds'}
            </button>
          </div>

          {reviewQueue.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-12 text-center text-sm text-neutral-500">
              AI Review Queue is clear.
            </div>
          ) : (
            <div className="space-y-3">
              {reviewQueue.map((opp) => (
                <div
                  key={opp.id}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-neutral-500">
                      {opp.organization} · {opp.category} · Due {opp.deadline}
                    </div>
                    <div className="mt-1 text-base font-semibold text-neutral-900 dark:text-neutral-100">
                      {opp.title}
                    </div>
                    <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-300">
                      {opp.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onApproveReviewItem(opp)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(opp)}
                      className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                    >
                      Edit Guide
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectReviewItem(opp.id)}
                      className="rounded-lg border border-red-200 dark:border-red-900 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'moderation' && (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-12 text-center text-sm text-neutral-500">
              No reported posts in queue.
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs text-neutral-500">
                    {rep.reason} · Reported by {rep.reportedBy} ·{' '}
                    <span className={rep.resolved ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-400 font-medium'}>
                      {rep.resolved ? 'Resolved' : 'Open'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                    {rep.projectTitle}
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300">
                    {rep.details || 'No additional notes provided.'}
                  </p>
                </div>
                {!rep.resolved && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onResolveReport(rep.id)}
                      className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-800 dark:text-neutral-200 cursor-pointer"
                    >
                      Mark Resolved
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(rep.projectId);
                        onResolveReport(rep.id);
                      }}
                      className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      Remove Project
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Opportunity + Markdown Guide modal */}
      {showEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Edit opportunity and Founder's Guide"
          onClick={() => setShowEditor(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                {editingId ? 'Edit Opportunity & Founder\'s Guide' : 'Create Opportunity'}
              </h2>
              <button
                type="button"
                aria-label="Close opportunity editor"
                onClick={() => setShowEditor(false)}
                className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Title</span>
                  <input
                    required
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Organization</span>
                  <input
                    required
                    type="text"
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as OpportunityCategory })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  >
                    {OPPORTUNITY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Scope</span>
                  <select
                    value={form.scope}
                    onChange={(e) => setForm({ ...form, scope: e.target.value as OpportunityScope })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  >
                    {OPPORTUNITY_SCOPES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Cost</span>
                  <select
                    value={form.cost}
                    onChange={(e) => setForm({ ...form, cost: e.target.value as OpportunityCost })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  >
                    {OPPORTUNITY_COSTS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Deadline</span>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-2.5 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Location</span>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Duration</span>
                  <input
                    type="text"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Apply URL</span>
                  <input
                    type="url"
                    required
                    value={form.applyUrl}
                    onChange={(e) => setForm({ ...form, applyUrl: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Summary</span>
                <textarea
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Eligibility (one per line)</span>
                  <textarea
                    rows={3}
                    value={eligText}
                    onChange={(e) => setEligText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Benefits (one per line)</span>
                  <textarea
                    rows={3}
                    value={benefitsText}
                    onChange={(e) => setBenefitsText(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Interests (comma-separated)</span>
                <input
                  type="text"
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100"
                />
              </label>

              {/* Markdown Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Exelsa Founder's Guide (Markdown)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewMd((p) => !p)}
                    className="text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {previewMd ? 'Edit Markdown' : 'Preview Markdown'}
                  </button>
                </div>
                {previewMd ? (
                  <div className="min-h-[140px] rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#0B0D11] p-4">
                    <MarkdownContent content={form.founderGuide} />
                  </div>
                ) : (
                  <textarea
                    rows={6}
                    value={form.founderGuide}
                    onChange={(e) => setForm({ ...form, founderGuide: e.target.value })}
                    className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 font-mono text-xs text-neutral-900 dark:text-neutral-100"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-700 hover:bg-indigo-800 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Save Opportunity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
