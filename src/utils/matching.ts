import type {
  ChecklistItem,
  Opportunity,
  StudentProfile,
} from '../types/exelsa';

export interface DeadlineInfo {
  daysLeft: number;
  label: string;
  isUrgent: boolean; // Under 7 days left (or closing today)
  isExpired: boolean;
}

/**
 * Validates that an external link uses safe http/https protocols only.
 */
export function sanitizeExternalUrl(url: string | undefined | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Computes days remaining until a YYYY-MM-DD deadline.
 */
export function getDeadlineCountdown(
  deadlineIso: string,
  now: Date = new Date()
): DeadlineInfo {
  const parts = deadlineIso.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return {
      daysLeft: 999,
      label: 'Rolling',
      isUrgent: false,
      isExpired: false,
    };
  }
  const [year, month, day] = parts;
  const deadlineUtc = Date.UTC(year, month - 1, day);
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.round((deadlineUtc - todayUtc) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      daysLeft: diffDays,
      label: 'Closed',
      isUrgent: false,
      isExpired: true,
    };
  }
  if (diffDays === 0) {
    return {
      daysLeft: 0,
      label: 'Due today',
      isUrgent: true,
      isExpired: false,
    };
  }
  if (diffDays === 1) {
    return {
      daysLeft: 1,
      label: '1 day left',
      isUrgent: true,
      isExpired: false,
    };
  }
  return {
    daysLeft: diffDays,
    label: `${diffDays} days left`,
    isUrgent: diffDays < 7,
    isExpired: false,
  };
}

/**
 * Computes a live AI-profile match percentage (0–99) between a student profile
 * and an opportunity based on age eligibility, overlapping interests, financial
 * aid alignment, and location/scope fit.
 */
export function computeMatchScore(
  opportunity: Opportunity,
  profile: StudentProfile
): number {
  let score = 45;

  // Age eligibility (strongest gate)
  const inAgeRange =
    profile.age >= opportunity.minAge && profile.age <= opportunity.maxAge;
  if (inAgeRange) {
    score += 18;
  } else {
    score -= 22;
  }

  // Interest overlap (up to 25 pts)
  const studentInterests = profile.interests.map((i) => i.toLowerCase());
  const oppText = [
    ...opportunity.interests,
    opportunity.title,
    opportunity.summary,
    opportunity.category,
  ]
    .join(' ')
    .toLowerCase();

  let matchedCount = 0;
  for (const interest of studentInterests) {
    const tokens = interest
      .split(/[\s&/,]+/)
      .filter((t) => t.length >= 2 && t !== 'and');
    if (tokens.some((token) => oppText.includes(token))) {
      matchedCount += 1;
    }
  }
  if (studentInterests.length > 0) {
    const ratio = matchedCount / Math.min(studentInterests.length, 3);
    score += Math.min(24, Math.round(ratio * 24));
  }

  // Financial aid alignment (up to 8 pts)
  if (profile.needsFinancialAid) {
    if (opportunity.cost === 'Free') score += 8;
    else if (opportunity.cost === 'Full Financial Aid') score += 6;
    else score -= 12;
  } else {
    if (opportunity.cost === 'Free' || opportunity.cost === 'Full Financial Aid') {
      score += 4;
    }
  }

  // Location / Scope bonus (up to 4 pts)
  const countryLower = profile.country.trim().toLowerCase();
  const cityLower = profile.city.trim().toLowerCase();
  const locLower = opportunity.location.toLowerCase();
  if (
    opportunity.scope === 'Online' ||
    opportunity.scope === 'International'
  ) {
    score += 4;
  } else if (
    (countryLower && locLower.includes(countryLower)) ||
    (cityLower && locLower.includes(cityLower))
  ) {
    score += 6;
  }

  return Math.max(18, Math.min(99, Math.round(score)));
}

/**
 * Computes completion percentage of a tracker document checklist.
 */
export function computeChecklistProgress(checklist: ChecklistItem[]): number {
  if (!checklist.length) return 0;
  const doneCount = checklist.filter((item) => item.done).length;
  return Math.round((doneCount / checklist.length) * 100);
}

/**
 * Default customizable checklist created when saving an opportunity.
 */
export function createDefaultChecklist(): ChecklistItem[] {
  return [
    { id: 'essays', label: 'Essays & personal statements', done: false },
    { id: 'transcript', label: 'School transcript', done: false },
    { id: 'lors', label: 'Recommendation letters', done: false },
    { id: 'aid', label: 'Financial aid form', done: false },
    { id: 'review', label: 'Final review & submit', done: false },
  ];
}

/**
 * Checks whether more than 24 hours have passed since the last daily AI scout run.
 */
export function isDailyScoutDue(
  lastRunIso: string | null,
  now: Date = new Date()
): boolean {
  if (!lastRunIso) return false; // Avoid surprise burst before explicit first run unless seeded stale
  const lastMs = Date.parse(lastRunIso);
  if (Number.isNaN(lastMs)) return false;
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;
  return now.getTime() - lastMs > twentyFourHoursMs;
}

function normalizeUrlForDedup(url: string | undefined | null): string {
  if (!url) return '';
  try {
    const parsed = new URL(url.trim());
    parsed.hash = '';
    parsed.searchParams.forEach((_val, key) => {
      if (key.toLowerCase().startsWith('utm_')) {
        parsed.searchParams.delete(key);
      }
    });
    return parsed.toString().replace(/\/+$/, '').toLowerCase();
  } catch {
    return url.trim().replace(/\/+$/, '').toLowerCase();
  }
}

/**
 * Deduplicates newly discovered opportunities against existing ones by
 * normalized title OR normalized officialUrl/applyUrl, and drops past deadlines.
 */
export function deduplicateOpportunities<
  T extends {
    title: string;
    organization?: string;
    applyUrl?: string;
    officialUrl?: string;
    deadline: string;
  }
>(
  existing: Array<{
    title: string;
    organization?: string;
    applyUrl?: string;
    officialUrl?: string;
  }>,
  incoming: T[],
  now: Date = new Date()
): T[] {
  const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();

  for (const item of existing) {
    if (item.title) seenTitles.add(norm(item.title));
    const u = normalizeUrlForDedup(item.officialUrl || item.applyUrl);
    if (u) seenUrls.add(u);
  }

  const unique: T[] = [];
  for (const candidate of incoming) {
    const countdown = getDeadlineCountdown(candidate.deadline, now);
    if (countdown.isExpired) continue;

    const titleKey = norm(candidate.title);
    const urlKey = normalizeUrlForDedup(candidate.officialUrl || candidate.applyUrl);
    if (titleKey && seenTitles.has(titleKey)) continue;
    if (urlKey && seenUrls.has(urlKey)) continue;

    if (titleKey) seenTitles.add(titleKey);
    if (urlKey) seenUrls.add(urlKey);
    unique.push(candidate);
  }
  return unique;
}

export function isAdminEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === 'atharvtripathi559@gmail.com';
}
