import React from 'react';
import { ExternalLink, Plus, X } from 'lucide-react';
import type { Opportunity, StudentProfile } from '../types/exelsa';
import { computeMatchScore, getDeadlineCountdown, sanitizeExternalUrl } from '../utils/matching';

interface CompareViewProps {
  compareIds: string[];
  opportunities: Opportunity[];
  profile: StudentProfile;
  onRemoveCompare: (oppId: string) => void;
  onAddCompare: (oppId: string) => void;
  onOpenDrawer: (opp: Opportunity) => void;
  onGoExplore: () => void;
}

export const CompareView: React.FC<CompareViewProps> = ({
  compareIds,
  opportunities,
  profile,
  onRemoveCompare,
  onAddCompare,
  onOpenDrawer,
  onGoExplore,
}) => {
  const published = opportunities.filter((o) => o.status === 'published');
  const selected = compareIds
    .map((id) => published.find((o) => o.id === id))
    .filter((o): o is Opportunity => Boolean(o));

  const available = published.filter((o) => !compareIds.includes(o.id));

  const rows: Array<{
    label: string;
    render: (opp: Opportunity) => React.ReactNode;
  }> = [
    {
      label: 'AI Match Score',
      render: (opp) => (
        <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
          {computeMatchScore(opp, profile)}%
        </span>
      ),
    },
    {
      label: 'Deadline',
      render: (opp) => {
        const info = getDeadlineCountdown(opp.deadline);
        return (
          <div>
            <div className={`font-mono font-medium tabular-nums ${info.isUrgent ? 'text-red-600 dark:text-red-400' : ''}`}>
              {opp.deadline}
            </div>
            <div className={`text-xs ${info.isUrgent ? 'text-red-600 dark:text-red-400 font-medium' : 'text-neutral-500'}`}>
              {info.label}
            </div>
          </div>
        );
      },
    },
    {
      label: 'Age Limit',
      render: (opp) => (
        <span className="font-mono tabular-nums">
          Ages {opp.minAge}–{opp.maxAge}
        </span>
      ),
    },
    {
      label: 'Scope & Location',
      render: (opp) => `${opp.scope} · ${opp.location}`,
    },
    {
      label: 'Cost & Financial Aid',
      render: (opp) => (
        <div>
          <div className={opp.cost !== 'Paid' ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-medium'}>
            {opp.cost}
          </div>
          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            {opp.costDetails}
          </div>
        </div>
      ),
    },
    {
      label: 'Selectivity',
      render: (opp) => opp.selectivity,
    },
    {
      label: 'Duration',
      render: (opp) => opp.duration,
    },
    {
      label: 'Category',
      render: (opp) => opp.category,
    },
    {
      label: 'Source',
      render: (opp) => opp.source,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Compare Programs
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Compare up to 3 opportunities side by side across deadlines, aid, selectivity, and Match %.
          </p>
        </div>

        {selected.length < 3 && available.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              defaultValue=""
              aria-label="Add opportunity to compare"
              onChange={(e) => {
                if (e.target.value) {
                  onAddCompare(e.target.value);
                  e.target.value = '';
                }
              }}
              className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-3 py-2 text-xs font-medium text-neutral-800 dark:text-neutral-200 max-w-xs"
            >
              <option value="" disabled>+ Add program to compare...</option>
              {available.map((opp) => (
                <option key={opp.id} value={opp.id}>
                  {opp.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selected.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-20 px-6 text-center">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            No programs selected yet
          </h2>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
            Tick "Compare" on up to 3 opportunity cards from Explore Opportunities, or pick one from the dropdown above.
          </p>
          <button
            type="button"
            onClick={onGoExplore}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Select from Explore
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50/70 dark:bg-[#0F131A]">
                <th className="w-44 p-4 text-xs font-semibold text-neutral-500 dark:text-neutral-400 align-top">
                  Attribute
                </th>
                {selected.map((opp) => (
                  <th key={opp.id} className="p-4 align-top min-w-[210px]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                          {opp.organization}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenDrawer(opp)}
                          className="mt-1 text-left text-sm font-semibold text-neutral-900 dark:text-neutral-100 hover:text-indigo-700 dark:hover:text-indigo-400 cursor-pointer"
                        >
                          {opp.title}
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${opp.title} from comparison`}
                        onClick={() => onRemoveCompare(opp.id)}
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="p-4 text-xs font-medium text-neutral-500 dark:text-neutral-400 align-top">
                    {row.label}
                  </td>
                  {selected.map((opp) => (
                    <td
                      key={`${row.label}-${opp.id}`}
                      className="p-4 text-sm text-neutral-800 dark:text-neutral-200 align-top"
                    >
                      {row.render(opp)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="p-4 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Action
                </td>
                {selected.map((opp) => {
                  const safeUrl = sanitizeExternalUrl(opp.applyUrl);
                  return (
                    <td key={`act-${opp.id}`} className="p-4">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                        >
                          Apply Now
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs text-neutral-400">No link</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
