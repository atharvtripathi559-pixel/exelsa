export type NavView =
  | 'explore'
  | 'tracker'
  | 'team'
  | 'compare'
  | 'scout'
  | 'admin';

export type OpportunityCategory =
  | 'Summer Program'
  | 'Winter Program'
  | 'Internship'
  | 'Research'
  | 'Volunteering';

export type OpportunityScope =
  | 'Local'
  | 'National'
  | 'International'
  | 'Online';

export type OpportunityCost =
  | 'Free'
  | 'Full Financial Aid'
  | 'Paid';

export type OpportunitySource = 'Founder Curated' | 'AI Daily Scout';

export type OpportunityStatus = 'published' | 'review_queue';

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  category: OpportunityCategory;
  scope: OpportunityScope;
  location: string;
  deadline: string; // YYYY-MM-DD
  minAge: number;
  maxAge: number;
  cost: OpportunityCost;
  costDetails: string;
  selectivity: string;
  duration: string;
  summary: string;
  eligibility: string[];
  benefits: string[];
  interests: string[];
  applyUrl: string;
  officialUrl?: string;
  applicationTips?: string;
  source: OpportunitySource;
  status: OpportunityStatus;
  founderGuide: string; // Markdown
  createdAt: string; // ISO string
  bannerImage?: string;
}

export type TrackerStage =
  | 'Saved'
  | 'Preparing'
  | 'Essays & LORs'
  | 'Submitted'
  | 'Decision';

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TrackerEntry {
  opportunityId: string;
  stage: TrackerStage;
  checklist: ChecklistItem[];
  notes: string;
  aiRoadmap?: string;
  snapshot?: Partial<Opportunity>;
  updatedAt: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  age: number;
  grade: string;
  city: string;
  country: string;
  interests: string[];
  needsFinancialAid: boolean;
  onboarded: boolean;
}

export type ProjectCategory =
  | 'Research Paper'
  | 'Tech/App'
  | 'Social Impact/NGO'
  | 'Olympiad/Competition';

export interface TeamRequest {
  id: string;
  projectId: string;
  applicantUid?: string;
  applicantName: string;
  applicantAge: number;
  applicantGrade: string;
  roleRequested: string;
  pitch: string;
  skills: string;
  portfolioUrl?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface StudentProject {
  id: string;
  title: string;
  category: ProjectCategory;
  creatorUid?: string;
  creatorName: string; // Public display name only — never email or phone
  creatorHandle: string; // Anonymous student handle e.g. @ananya_g11
  creatorEmailInternal: string; // Local fallback only — never persisted to Firestore or displayed publicly
  description: string;
  rolesNeeded: string[];
  skillsAndEligibility: string;
  weeklyHours: string;
  filledSpots: number;
  totalSpots: number;
  createdAt: string;
}

export interface PostReport {
  id: string;
  projectId: string;
  projectTitle: string;
  reason: string;
  details: string;
  reporterUid?: string;
  reportedBy: string;
  createdAt: string;
  resolved: boolean;
}

export interface ScoutRunLog {
  id: string;
  timestamp: string;
  trigger: 'manual' | 'auto_daily';
  foundCount: number;
  addedCount: number;
  mode: 'auto_publish' | 'review_queue';
  summary: string;
  status: 'success' | 'error';
}

export interface AdminSettings {
  autoPublish: boolean;
  lastScoutRun: string | null;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface ScoutSuggestedOpportunity {
  title: string;
  organization: string;
  category: OpportunityCategory;
  scope: OpportunityScope;
  location: string;
  deadline: string;
  minAge: number;
  maxAge: number;
  cost: OpportunityCost;
  costType?: OpportunityCost;
  costDetails?: string;
  duration?: string;
  selectivity?: string;
  summary: string;
  applicationTips?: string;
  applyUrl: string;
  officialUrl?: string;
  interests?: string[];
}

export interface ScoutChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: GroundedSource[];
  opportunities?: ScoutSuggestedOpportunity[];
  timestamp: string;
  isError?: boolean;
}

export const ADMIN_EMAIL = 'atharvtripathi559@gmail.com';

export const INTEREST_OPTIONS = [
  'AI & Machine Learning',
  'Computer Science',
  'Economics & Finance',
  'Robotics & Engineering',
  'Biotechnology & Medicine',
  'Climate & Sustainability',
  'Physics & Mathematics',
  'Public Policy & Law',
  'Design & Media',
  'Literature & Humanities',
  'Social Impact',
  'Neuroscience',
] as const;

export const OPPORTUNITY_CATEGORIES: OpportunityCategory[] = [
  'Summer Program',
  'Winter Program',
  'Internship',
  'Research',
  'Volunteering',
];

export const OPPORTUNITY_SCOPES: OpportunityScope[] = [
  'Local',
  'National',
  'International',
  'Online',
];

export const OPPORTUNITY_COSTS: OpportunityCost[] = [
  'Free',
  'Full Financial Aid',
  'Paid',
];

export const TRACKER_STAGES: TrackerStage[] = [
  'Saved',
  'Preparing',
  'Essays & LORs',
  'Submitted',
  'Decision',
];

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'Research Paper',
  'Tech/App',
  'Social Impact/NGO',
  'Olympiad/Competition',
];
