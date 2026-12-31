import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Compass,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { NavView, Opportunity, StudentProject, TrackerEntry } from '../types/exelsa';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  opportunities: Opportunity[];
  projects: StudentProject[];
  tracker: TrackerEntry[];
  isAdmin: boolean;
  onSelectOpportunity: (opp: Opportunity) => void;
  onNavigate: (view: NavView) => void;
}

interface PaletteItem {
  id: string;
  group: 'Opportunities' | 'Tracked' | 'Student Projects' | 'Navigation';
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  opportunities,
  projects,
  tracker,
  isAdmin,
  onSelectOpportunity,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<PaletteItem[]>(() => {
    const oppMap = new Map(opportunities.map((o) => [o.id, o]));
    const navItems: PaletteItem[] = [
      { id: 'nav-explore', group: 'Navigation', title: 'Explore Opportunities', subtitle: 'Browse & filter programs', icon: <Compass className="w-4 h-4" />, action: () => onNavigate('explore') },
      { id: 'nav-tracker', group: 'Navigation', title: 'My Tracker', subtitle: 'Kanban board & timeline', icon: <BookmarkCheck className="w-4 h-4" />, action: () => onNavigate('tracker') },
      { id: 'nav-team', group: 'Navigation', title: 'Team & Project Hub', subtitle: 'Find teammates or launch projects', icon: <Users className="w-4 h-4" />, action: () => onNavigate('team') },
      { id: 'nav-compare', group: 'Navigation', title: 'Compare Programs', subtitle: 'Side-by-side matrix', icon: <ArrowRight className="w-4 h-4" />, action: () => onNavigate('compare') },
      { id: 'nav-scout', group: 'Navigation', title: 'Gemini AI Scout', subtitle: 'Live grounded opportunity search', icon: <Sparkles className="w-4 h-4" />, action: () => onNavigate('scout') },
    ];
    if (isAdmin) {
      navItems.push({
        id: 'nav-admin',
        group: 'Navigation',
        title: 'Admin Studio',
        subtitle: 'Manage listings, AI scout & reports',
        icon: <Compass className="w-4 h-4" />,
        action: () => onNavigate('admin'),
      });
    }

    const trackedItems: PaletteItem[] = tracker
      .map((entry) => {
        const opp = oppMap.get(entry.opportunityId);
        if (!opp) return null;
        return {
          id: `trk-${entry.opportunityId}`,
          group: 'Tracked' as const,
          title: opp.title,
          subtitle: `${entry.stage} · Due ${opp.deadline}`,
          icon: <BookmarkCheck className="w-4 h-4" />,
          action: () => onNavigate('tracker'),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const oppItems: PaletteItem[] = opportunities
      .filter((o) => o.status === 'published')
      .map((opp) => ({
        id: `opp-${opp.id}`,
        group: 'Opportunities' as const,
        title: opp.title,
        subtitle: `${opp.organization} · ${opp.category} · ${opp.scope}`,
        icon: <Compass className="w-4 h-4" />,
        action: () => onSelectOpportunity(opp),
      }));

    const projectItems: PaletteItem[] = projects.map((proj) => ({
      id: `proj-${proj.id}`,
      group: 'Student Projects' as const,
      title: proj.title,
      subtitle: `${proj.category} · ${proj.filledSpots}/${proj.totalSpots} spots filled`,
      icon: <Users className="w-4 h-4" />,
      action: () => onNavigate('team'),
    }));

    return [...oppItems, ...trackedItems, ...projectItems, ...navItems];
  }, [opportunities, projects, tracker, isAdmin, onNavigate, onSelectOpportunity]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh] glass-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Quick search command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 dark:border-neutral-800 px-4 py-3">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any opportunity, project, tracker item, or view..."
            aria-label="Search opportunities, projects, and views"
            className="w-full bg-transparent text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
              No matching opportunities, projects, or views found.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  idx === activeIndex
                    ? 'bg-indigo-50 text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100'
                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 shrink-0">
                    {item.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{item.title}</div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-neutral-400 shrink-0">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-neutral-200 dark:border-neutral-800 px-4 py-2 text-[11px] text-neutral-500 dark:text-neutral-400">
          <span>Use arrow keys to navigate and Enter to open</span>
          <span className="font-mono">Esc</span>
        </div>
      </div>
    </div>
  );
};
