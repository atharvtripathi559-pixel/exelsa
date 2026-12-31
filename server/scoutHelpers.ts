export interface TavilyRawResult {
  title?: unknown;
  url?: unknown;
  content?: unknown;
  score?: unknown;
}

export interface VerifiedTavilyResult {
  url: string;
  normalizedUrl: string;
  title: string;
  content: string;
  score: number;
}

export interface ScoutFilterInput {
  location?: string;
  category?: string;
  age?: number | null;
  query?: string;
}

export function sanitizeHttpUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : '';
  } catch {
    return '';
  }
}

export function normalizeUrlForAllowlist(url: unknown): string | null {
  const safe = sanitizeHttpUrl(url);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    parsed.hash = '';
    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const pathname = parsed.pathname.replace(/\/+$/, '') || '';
    // Keep meaningful query params, drop common tracking params
    const kept = new URLSearchParams();
    parsed.searchParams.forEach((value, key) => {
      if (!key.toLowerCase().startsWith('utm_') && key.toLowerCase() !== 'ref') {
        kept.append(key, value);
      }
    });
    const qs = kept.toString();
    return `${parsed.protocol}//${hostname}${pathname}${qs ? `?${qs}` : ''}`;
  } catch {
    return null;
  }
}

export function extractVerifiedTavilyResults(rawResults: unknown): VerifiedTavilyResult[] {
  if (!Array.isArray(rawResults)) return [];
  const seen = new Set<string>();
  const verified: VerifiedTavilyResult[] = [];

  for (const item of rawResults) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as TavilyRawResult;
    const url = sanitizeHttpUrl(raw.url);
    const normalizedUrl = normalizeUrlForAllowlist(url);
    if (!url || !normalizedUrl || seen.has(normalizedUrl)) continue;
    seen.add(normalizedUrl);

    const title =
      typeof raw.title === 'string' && raw.title.trim()
        ? raw.title.trim().slice(0, 180)
        : url;
    const content =
      typeof raw.content === 'string'
        ? raw.content.replace(/\s+/g, ' ').trim().slice(0, 900)
        : '';
    const score = typeof raw.score === 'number' && Number.isFinite(raw.score) ? raw.score : 0;

    verified.push({ url, normalizedUrl, title, content, score });
  }

  return verified.slice(0, 10);
}

export function getTargetCycleYear(todayIso: string): number {
  const year = Number(todayIso.slice(0, 4)) || new Date().getUTCFullYear();
  const month = Number(todayIso.slice(5, 7)) || 1;
  return month >= 10 ? year + 1 : year;
}

export function buildTavilySearchQuery(
  filters: ScoutFilterInput,
  todayIso: string
): string {
  const targetYear = getTargetCycleYear(todayIso);
  const agePart =
    typeof filters.age === 'number' && filters.age >= 14 && filters.age <= 17
      ? `age ${filters.age} high school students`
      : 'high school students ages 14-17';

  const categoryPart = filters.category
    ? `${filters.category.toLowerCase()} apply deadline`
    : 'summer program winter program internship research volunteering apply deadline';

  const parts = [
    filters.query?.trim() || '',
    categoryPart,
    agePart,
    filters.location?.trim() || 'India international online',
    `${targetYear}`,
  ].filter(Boolean);

  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 380);
}

export function buildRelatedSearchSuggestions(
  filters: ScoutFilterInput,
  todayIso: string
): string[] {
  const targetYear = getTargetCycleYear(todayIso);
  const loc = filters.location?.trim() || 'India & Online';
  const ageLabel =
    typeof filters.age === 'number' && filters.age >= 14 && filters.age <= 17
      ? `age ${filters.age}`
      : 'ages 14–17';
  const topic = filters.query?.trim()
    ? filters.query.split(',')[0].trim().slice(0, 32)
    : '';

  const candidates = [
    topic
      ? `Free ${topic} research programs ${ageLabel} ${targetYear}`
      : `Free STEM research programs for high school ${targetYear}`,
    `Full scholarship summer programs ${loc} ${ageLabel}`,
    `Online internships for high school students ${ageLabel}`,
    `Youth volunteering fellowships ${loc} ${targetYear}`,
    `Winter academic programs ${ageLabel} applications open`,
  ];

  return Array.from(new Set(candidates.map((s) => s.replace(/\s+/g, ' ').trim()))).slice(0, 5);
}

export function isUpcomingDeadline(deadlineIso: string, todayIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadlineIso)) return false;
  return deadlineIso >= todayIso;
}

export function filterOpportunitiesByVerifiedUrls<
  T extends { officialUrl?: string; applyUrl?: string; deadline?: string }
>(
  opportunities: T[],
  tavilyResults: VerifiedTavilyResult[],
  todayIso: string
): {
  opportunities: T[];
  filteredOutExpired: number;
  filteredOutUnverified: number;
} {
  const allowlist = new Map<string, string>();
  for (const r of tavilyResults) {
    allowlist.set(r.normalizedUrl, r.url);
  }

  const kept: T[] = [];
  let filteredOutExpired = 0;
  let filteredOutUnverified = 0;

  for (const opp of opportunities) {
    if (opp.deadline && /^\d{4}-\d{2}-\d{2}$/.test(opp.deadline)) {
      if (!isUpcomingDeadline(opp.deadline, todayIso)) {
        filteredOutExpired += 1;
        continue;
      }
    }

    const candidateNorm =
      normalizeUrlForAllowlist(opp.officialUrl) ||
      normalizeUrlForAllowlist(opp.applyUrl);
    if (!candidateNorm || !allowlist.has(candidateNorm)) {
      filteredOutUnverified += 1;
      continue;
    }

    const canonicalUrl = allowlist.get(candidateNorm)!;
    kept.push({
      ...opp,
      officialUrl: canonicalUrl,
      applyUrl: canonicalUrl,
    });
  }

  return {
    opportunities: kept,
    filteredOutExpired,
    filteredOutUnverified,
  };
}

export function isConfiguredSecret(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const upper = trimmed.toUpperCase();
  if (upper.startsWith('MY_') && upper.endsWith('_KEY')) return false;
  return true;
}
