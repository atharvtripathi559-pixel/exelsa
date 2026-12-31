import type {
  AdminSettings,
  Opportunity,
  PostReport,
  ScoutChatMessage,
  ScoutRunLog,
  StudentProfile,
  StudentProject,
  TeamRequest,
  TrackerEntry,
} from '../types/exelsa';
import {
  DEFAULT_PROFILE,
  SEED_ADMIN_SETTINGS,
  SEED_OPPORTUNITIES,
  SEED_PROJECTS,
  SEED_REPORTS,
  SEED_REQUESTS,
  SEED_SCOUT_LOGS,
  SEED_TRACKER,
} from '../data/seedData';

const KEYS = {
  opportunities: 'exelsa_opportunities_v1',
  tracker: 'exelsa_tracker_v1',
  profile: 'exelsa_profile_v1',
  projects: 'exelsa_projects_v1',
  requests: 'exelsa_requests_v1',
  reports: 'exelsa_reports_v1',
  scoutLogs: 'exelsa_scout_logs_v1',
  scoutMessages: 'exelsa_scout_messages_v1',
  adminSettings: 'exelsa_admin_settings_v1',
  compareIds: 'exelsa_compare_ids_v1',
  theme: 'exelsa_theme_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const loadOpportunities = (): Opportunity[] =>
  readJson<Opportunity[]>(KEYS.opportunities, SEED_OPPORTUNITIES);
export const saveOpportunities = (items: Opportunity[]): void =>
  writeJson(KEYS.opportunities, items);

export const loadTracker = (): TrackerEntry[] =>
  readJson<TrackerEntry[]>(KEYS.tracker, SEED_TRACKER);
export const saveTracker = (items: TrackerEntry[]): void =>
  writeJson(KEYS.tracker, items);

export const loadProfile = (): StudentProfile =>
  readJson<StudentProfile>(KEYS.profile, DEFAULT_PROFILE);
export const saveProfile = (profile: StudentProfile): void =>
  writeJson(KEYS.profile, profile);

export const loadProjects = (): StudentProject[] =>
  readJson<StudentProject[]>(KEYS.projects, SEED_PROJECTS);
export const saveProjects = (items: StudentProject[]): void =>
  writeJson(KEYS.projects, items);

export const loadRequests = (): TeamRequest[] =>
  readJson<TeamRequest[]>(KEYS.requests, SEED_REQUESTS);
export const saveRequests = (items: TeamRequest[]): void =>
  writeJson(KEYS.requests, items);

export const loadReports = (): PostReport[] =>
  readJson<PostReport[]>(KEYS.reports, SEED_REPORTS);
export const saveReports = (items: PostReport[]): void =>
  writeJson(KEYS.reports, items);

export const loadScoutLogs = (): ScoutRunLog[] =>
  readJson<ScoutRunLog[]>(KEYS.scoutLogs, SEED_SCOUT_LOGS);
export const saveScoutLogs = (items: ScoutRunLog[]): void =>
  writeJson(KEYS.scoutLogs, items);

export const loadScoutMessages = (): ScoutChatMessage[] =>
  readJson<ScoutChatMessage[]>(KEYS.scoutMessages, []);
export const saveScoutMessages = (items: ScoutChatMessage[]): void =>
  writeJson(KEYS.scoutMessages, items);

export const loadAdminSettings = (): AdminSettings =>
  readJson<AdminSettings>(KEYS.adminSettings, SEED_ADMIN_SETTINGS);
export const saveAdminSettings = (settings: AdminSettings): void =>
  writeJson(KEYS.adminSettings, settings);

export const loadCompareIds = (): string[] =>
  readJson<string[]>(KEYS.compareIds, []);
export const saveCompareIds = (ids: string[]): void =>
  writeJson(KEYS.compareIds, ids.slice(0, 3));

export const loadTheme = (): 'light' | 'dark' => {
  try {
    const t = localStorage.getItem(KEYS.theme);
    if (t === 'dark' || t === 'light') return t;
    return 'light';
  } catch {
    return 'light';
  }
};

export const saveTheme = (theme: 'light' | 'dark'): void => {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
};
