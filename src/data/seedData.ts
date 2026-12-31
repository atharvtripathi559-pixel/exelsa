import type {
  AdminSettings,
  Opportunity,
  PostReport,
  ScoutRunLog,
  StudentProfile,
  StudentProject,
  TeamRequest,
  TrackerEntry,
} from '../types/exelsa';
import { createDefaultChecklist } from '../utils/matching';

export const HERO_BANNER_IMG = '/src/assets/images/exelsa_hero_banner_1798723572618.jpg';
export const STEM_RESEARCH_IMG = '/src/assets/images/track_stem_research_1798723571821.jpg';
export const GLOBAL_SUMMIT_IMG = '/src/assets/images/track_global_summit_1798723574381.jpg';

export const DEFAULT_PROFILE: StudentProfile = {
  name: 'Riya Sharma',
  email: 'student@exelsa.app',
  age: 15,
  grade: '10th Grade',
  city: 'Bengaluru',
  country: 'India',
  interests: ['AI & Machine Learning', 'Economics & Finance', 'Climate & Sustainability'],
  needsFinancialAid: true,
  onboarded: false,
};

export const SEED_OPPORTUNITIES: Opportunity[] = [
  {
    id: 'opp-iisc-young-science',
    title: 'IISc Young Science Fellows Winter Cohort',
    organization: 'Indian Institute of Science Youth Outreach',
    category: 'Winter Program',
    scope: 'Local',
    location: 'Bengaluru, India',
    deadline: '2027-01-05', // 5 days from 2026-12-31 — urgent red badge demo
    minAge: 14,
    maxAge: 17,
    cost: 'Free',
    costDetails: 'No tuition fee; lab materials included for selected fellows.',
    selectivity: 'Selective (~12%)',
    duration: '2 weeks (Hybrid)',
    summary:
      'Hands-on winter cohort pairing high school students with graduate mentors in computational biology, clean energy materials, and applied physics.',
    eligibility: [
      'Ages 14–17 currently enrolled in Classes 9–12',
      'Based in or able to commute to Bengaluru for weekend lab sessions',
      'Demonstrated curiosity in STEM through coursework or personal projects',
    ],
    benefits: [
      'Direct mentorship from IISc PhD researchers',
      'Lab safety certification and poster showcase',
      'Official certificate of research participation',
    ],
    interests: ['AI & Machine Learning', 'Biotechnology & Medicine', 'Physics & Mathematics', 'Climate & Sustainability'],
    applyUrl: 'https://iisc.ac.in/',
    source: 'Founder Curated',
    status: 'published',
    bannerImage: STEM_RESEARCH_IMG,
    createdAt: '2026-12-18T09:00:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

This is one of the strongest free local cohorts for students in India who want **early lab exposure** before Grade 12.

### 1. Application Strategy
- **Pick one specific problem**, not a broad field. Instead of "I love AI," write about "using lightweight vision models to detect crop blight on low-end Android phones."
- Include a short link or description of **one self-started build** (even a school science notebook scan counts).

### 2. Essay Tips
- Keep paragraphs under 4 lines so faculty reviewers scan quickly.
- End your statement with **one testable question** you hope to investigate during the cohort.

### 3. Recommendation Note
- Ask a Science or Math teacher who has watched you debug a hard problem — not just someone who gave you an A+.`,
  },
  {
    id: 'opp-lumiere-breakthrough',
    title: 'Global Youth Research Scholars (Need-Blind)',
    organization: 'International Research Collective',
    category: 'Research',
    scope: 'Online',
    location: 'Online (Global)',
    deadline: '2027-01-12',
    minAge: 14,
    maxAge: 17,
    cost: 'Full Financial Aid',
    costDetails: '100% tuition waivers available for students demonstrating financial need.',
    selectivity: 'Highly selective (~9%)',
    duration: '12 weeks',
    summary:
      'One-on-one mentored independent research track culminating in a formal 15-page academic paper suitable for preprint submission or youth journals.',
    eligibility: [
      'High school students worldwide ages 14–17',
      'Weekly availability of 5–7 hours for independent reading and analysis',
      'Strong written English; no prior research publications required',
    ],
    benefits: [
      'Individual weekly mentor sessions with university researchers',
      'Structured literature review and methodology coaching',
      'Dedicated financial aid track covering full program fees',
    ],
    interests: ['AI & Machine Learning', 'Economics & Finance', 'Neuroscience', 'Public Policy & Law'],
    applyUrl: 'https://www.lumiere-education.com/',
    source: 'Founder Curated',
    status: 'published',
    bannerImage: STEM_RESEARCH_IMG,
    createdAt: '2026-12-20T11:30:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

### Winning Your Financial Aid Application
1. **Apply early in the cycle**: Waiver funds are allocated on a rolling basis.
2. **Be transparent and specific** in the financial need note; a concise parent income summary works better than vague prose.

### Picking a Winning Research Track
- Combine **two disciplines** you genuinely care about (for example, *AI + Economics* or *Climate + Public Policy*). Interdisciplinary proposals stand out immediately.
- Read 2 open-access papers on arXiv or Google Scholar before drafting your proposal so you cite real terminology accurately.`,
  },
  {
    id: 'opp-yygs-global',
    title: 'Yale Young Global Scholars (YYGS)',
    organization: 'Yale University',
    category: 'Summer Program',
    scope: 'International',
    location: 'New Haven, USA',
    deadline: '2027-01-20',
    minAge: 16,
    maxAge: 17,
    cost: 'Full Financial Aid',
    costDetails: 'Generous need-based scholarships cover up to 100% of tuition and travel grants.',
    selectivity: 'Highly selective (~10–15%)',
    duration: '2 weeks (Residential)',
    summary:
      'Academic enrichment summit bringing together high school juniors and seniors from 150+ countries across Politics & Economics, Innovations in Science, and Literature.',
    eligibility: [
      'Must be ages 16–18 by the start of the summer session',
      'Currently in Grade 10 or 11 (or international equivalent)',
      'First-time YYGS participant',
    ],
    benefits: [
      'Seminars led by Yale faculty and practitioners',
      'Collaborative capstone research symposium',
      'Global alumni network of young leaders',
    ],
    interests: ['Economics & Finance', 'Public Policy & Law', 'Literature & Humanities', 'Climate & Sustainability'],
    applyUrl: 'https://globalscholars.yale.edu/',
    source: 'Founder Curated',
    status: 'published',
    bannerImage: GLOBAL_SUMMIT_IMG,
    createdAt: '2026-12-21T08:00:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

YYGS values **intellectual curiosity and peer dialogue** over raw test scores.

### Essay & Short-Answer Playbook
- **400-word essay**: Tell a story about a moment you changed your mind after listening to someone with a different perspective.
- **Fast Take (200 words)**: Show playful precision. Pick an unexpected everyday observation and unpack it with calm logic.
- **Financial Aid**: Over $3M is awarded annually. Never self-reject because of the sticker price — request the application fee waiver early.`,
  },
  {
    id: 'opp-nyas-junior-academy',
    title: 'Junior Academy Innovation Challenges',
    organization: 'New York Academy of Sciences',
    category: 'Volunteering',
    scope: 'Online',
    location: 'Online (Global)',
    deadline: '2027-01-29',
    minAge: 14,
    maxAge: 17,
    cost: 'Free',
    costDetails: 'Completely free for all accepted students worldwide.',
    selectivity: 'Selective (~15%)',
    duration: '10 weeks per challenge',
    summary:
      'Collaborative global STEM and social-impact engineering challenges where teenage teams design solutions to clean water, urban heat, and health access.',
    eligibility: [
      'Ages 13–17 passionate about science, engineering, or sustainability',
      'Reliable internet access for weekly virtual team sprints',
      'Commitment to teamwork across international time zones',
    ],
    benefits: [
      'Free membership in the global Launchpad innovation platform',
      'Guidance from industry scientists and engineers',
      'Recognized community service & global collaboration hours',
    ],
    interests: ['Climate & Sustainability', 'Robotics & Engineering', 'Social Impact', 'Biotechnology & Medicine'],
    applyUrl: 'https://www.nyas.org/learning/high-school-research-programs/the-junior-academy/',
    source: 'AI Daily Scout',
    status: 'published',
    createdAt: '2026-12-29T06:15:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

Use Exelsa's **Team & Project Hub** to recruit 1–2 reliable teammates before the challenge kicks off!

### Why It Matters
- Admissions committees love seeing sustained **cross-cultural problem solving**.
- Document your weekly prototypes, CAD renders, or user surveys so your final pitch deck tells a verifiable story.`,
  },
  {
    id: 'opp-national-ai-intern',
    title: 'CivicTech Youth Data Internship',
    organization: 'OpenData India Fellowship',
    category: 'Internship',
    scope: 'National',
    location: 'Remote / New Delhi, India',
    deadline: '2027-02-08',
    minAge: 15,
    maxAge: 17,
    cost: 'Free',
    costDetails: 'Unpaid learning fellowship with cloud compute credits included.',
    selectivity: 'Selective (~14%)',
    duration: '6 weeks (Part-time)',
    summary:
      'Build open-source public dashboards tracking air quality, transit reliability, and school library access across Indian cities using Python and public datasets.',
    eligibility: [
      'Students ages 15–17 residing in India',
      'Basic familiarity with Python, spreadsheets, or data visualization',
      'Ability to commit 6 hours per week after school',
    ],
    benefits: [
      'Ship a real public-interest dataset project with attribution',
      'Portfolio review by civic technologists and software engineers',
      'Certificate and mentorship recommendation letter for strong performers',
    ],
    interests: ['Computer Science', 'AI & Machine Learning', 'Public Policy & Law', 'Social Impact'],
    applyUrl: 'https://data.gov.in/',
    source: 'AI Daily Scout',
    status: 'published',
    createdAt: '2026-12-30T05:00:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

### How to Stand Out Without Prior Internships
- Submit a **1-page mini-analysis** of any open civic dataset (e.g., rainfall or bus delays in your own city).
- Clean charts and a clear 3-bullet insight summary beat complex models with no real-world takeaway.`,
  },
  {
    id: 'opp-stanford-ai4all',
    title: 'AI4ALL High School Summer Lab',
    organization: 'Stanford University & Partner Campuses',
    category: 'Summer Program',
    scope: 'International',
    location: 'Stanford, CA / Hybrid',
    deadline: '2027-02-18',
    minAge: 14,
    maxAge: 16,
    cost: 'Full Financial Aid',
    costDetails: 'Full scholarships and fee waivers available for qualifying students.',
    selectivity: 'Selective (~11%)',
    duration: '3 weeks',
    summary:
      'Explore human-centered artificial intelligence through hands-on coding labs, robotics workshops, and ethics discussions alongside university researchers.',
    eligibility: [
      'Rising 10th or 11th graders (ages 14–16)',
      'Curiosity about ethical AI and community applications',
      'No prior machine learning experience required',
    ],
    benefits: [
      'Project-based AI curriculum taught by graduate researchers',
      'Lifetime membership in the AI4ALL Changemakers alumni community',
      'Direct pathways to university research internships',
    ],
    interests: ['AI & Machine Learning', 'Computer Science', 'Robotics & Engineering', 'Social Impact'],
    applyUrl: 'https://ai-4-all.org/',
    source: 'Founder Curated',
    status: 'published',
    createdAt: '2026-12-22T14:20:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

Do **not** feel intimidated if you haven't trained a neural network yet. AI4ALL specifically looks for students who connect technology to **human outcomes** (accessibility, healthcare, education, climate).

- In your short essays, explain *who* would benefit if your idea worked and *what risk* you would guard against.`,
  },
  {
    id: 'opp-teachfor-literacy',
    title: 'Weekend STEM & Reading Mentor Drive',
    organization: 'Youth Civic Literacy Network',
    category: 'Volunteering',
    scope: 'Local',
    location: 'Mumbai, Bengaluru & Pune, India',
    deadline: '2027-02-27',
    minAge: 14,
    maxAge: 17,
    cost: 'Free',
    costDetails: 'Zero fees; printed activity kits supplied by partner NGOs.',
    selectivity: 'Open with brief interview',
    duration: '8 weekends',
    summary:
      'Lead interactive math puzzles, foundational English reading circles, and beginner coding demos for middle-school learners at community learning centers.',
    eligibility: [
      'High school students ages 14–17',
      'Warm communication style and punctuality across 8 Saturday mornings',
      'Parent/guardian consent form submitted before orientation',
    ],
    benefits: [
      'Verified 40+ hours of community service',
      'Hands-on leadership and curriculum design practice',
      'NGO coordinator reference letter',
    ],
    interests: ['Social Impact', 'Literature & Humanities', 'Physics & Mathematics', 'Computer Science'],
    applyUrl: 'https://www.bhumi.ngo/',
    source: 'Founder Curated',
    status: 'published',
    createdAt: '2026-12-19T16:10:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

Volunteering stands out most when you **build a repeatable resource** instead of just showing up once.
- Create simple 1-page visual worksheets or bilingual flashcards during your weekends. That turns a standard service drive into a measurable leadership story.`,
  },
  {
    id: 'opp-wharton-global-youth',
    title: 'Essentials of Finance & Venture Lab',
    organization: 'Global Business Youth Academy',
    category: 'Summer Program',
    scope: 'Online',
    location: 'Online (Live Cohorts)',
    deadline: '2027-03-14',
    minAge: 15,
    maxAge: 17,
    cost: 'Paid',
    costDetails: 'Program fee applies; partial merit grants available for early applicants.',
    selectivity: 'Moderate (~28%)',
    duration: '2 weeks',
    summary:
      'Intensive seminar covering financial literacy, startup unit economics, market research, and pitching a live venture deck to angel mentors.',
    eligibility: [
      'Ages 15–17 interested in business, finance, or entrepreneurship',
      'Comfortable participating in live case-study discussions',
    ],
    benefits: [
      'Hands-on valuation and pitch-deck critique sessions',
      'Peer startup cohort and mentor feedback rubric',
      'Completion credential and sample equity memo',
    ],
    interests: ['Economics & Finance', 'Design & Media', 'Public Policy & Law'],
    applyUrl: 'https://globalyouth.wharton.upenn.edu/',
    source: 'AI Daily Scout',
    status: 'published',
    bannerImage: GLOBAL_SUMMIT_IMG,
    createdAt: '2026-12-28T10:00:00.000Z',
    founderGuide: `## Exelsa Founder's Guide

Since this program is **Paid**, weigh its ROI carefully against free alternatives like *YYGS (with aid)* or launching your own team project inside **Exelsa's Hub**.
- If you do apply, focus on testing a real customer hypothesis rather than quoting generic startup buzzwords.`,
  },
];

export const SEED_PROJECTS: StudentProject[] = [
  {
    id: 'proj-medibridge',
    title: 'MediBridge: Vernacular Prescription Reader',
    category: 'Tech/App',
    creatorName: 'Ananya K.',
    creatorHandle: '@ananya_g11',
    creatorEmailInternal: 'ananya.seed@example.invalid',
    description:
      'Building a lightweight mobile web app that reads printed prescriptions and translates dosage schedules into Hindi, Kannada, and Tamil audio reminders for elderly patients.',
    rolesNeeded: ['React Native / Web Dev', 'UI/UX Designer', 'Medical Fact-Checker'],
    skillsAndEligibility: 'Ages 14–17 · Comfort with React, Figma, or Hindi/Kannada/Tamil translation review.',
    weeklyHours: '5–6 hrs/week',
    filledSpots: 2,
    totalSpots: 4,
    createdAt: '2026-12-24T12:00:00.000Z',
  },
  {
    id: 'proj-heat-island',
    title: 'Urban Heat Island Mapping Research Paper',
    category: 'Research Paper',
    creatorName: 'Kabir M.',
    creatorHandle: '@kabir_climate',
    creatorEmailInternal: 'kabir.seed@example.invalid',
    description:
      'Co-authoring an open-access quantitative study comparing satellite land-surface temperatures with neighborhood tree canopy density across 5 fast-growing South Asian cities.',
    rolesNeeded: ['Python / GIS Analyst', 'Literature Review Lead'],
    skillsAndEligibility: 'Ages 15–17 · Basic Python, Google Earth Engine, or strong academic writing.',
    weeklyHours: '4–5 hrs/week',
    filledSpots: 1,
    totalSpots: 3,
    createdAt: '2026-12-26T15:30:00.000Z',
  },
  {
    id: 'proj-finlit-youth',
    title: 'RupeeWise: Teen Financial Literacy NGO',
    category: 'Social Impact/NGO',
    creatorName: 'Meera R.',
    creatorHandle: '@meera_econ',
    creatorEmailInternal: 'meera.seed@example.invalid',
    description:
      'Student-run non-profit creating interactive budgeting workshops and scam-awareness decks for government high school students across 3 partner districts.',
    rolesNeeded: ['Curriculum Designer', 'Workshop Coordinator', 'Social Media Storyteller'],
    skillsAndEligibility: 'Ages 14–17 · Organized, empathetic communicators passionate about economics & equity.',
    weeklyHours: '3–4 hrs/week',
    filledSpots: 3,
    totalSpots: 5,
    createdAt: '2026-12-27T09:15:00.000Z',
  },
];

export const SEED_TRACKER: TrackerEntry[] = [
  {
    opportunityId: 'opp-iisc-young-science',
    stage: 'Essays & LORs',
    checklist: [
      { id: 'essays', label: 'Essays & personal statements', done: true },
      { id: 'transcript', label: 'School transcript', done: true },
      { id: 'lors', label: 'Recommendation letters', done: false },
      { id: 'aid', label: 'Financial aid form', done: true },
      { id: 'review', label: 'Final review & submit', done: false },
    ],
    notes: 'Ms. Nair agreed to write the physics recommendation letter by Jan 2. Double-check weekend schedule conflicts before submitting.',
    updatedAt: '2026-12-30T18:00:00.000Z',
  },
  {
    opportunityId: 'opp-lumiere-breakthrough',
    stage: 'Preparing',
    checklist: createDefaultChecklist().map((item, idx) =>
      idx === 1 ? { ...item, done: true } : item
    ),
    notes: 'Drafting research question combining lightweight ML models with agricultural price volatility.',
    updatedAt: '2026-12-29T14:20:00.000Z',
  },
];

export const SEED_REQUESTS: TeamRequest[] = [
  {
    id: 'req-1',
    projectId: 'proj-medibridge',
    applicantName: 'Dev Patel',
    applicantAge: 16,
    applicantGrade: '11th Grade',
    roleRequested: 'UI/UX Designer',
    pitch: 'I redesigned our school club portal with accessible high-contrast typography and would love to simplify the dosage reminder flow for seniors.',
    skills: 'Figma, Accessibility design, Hindi fluency',
    portfolioUrl: 'https://example.org/dev-design',
    status: 'pending',
    createdAt: '2026-12-29T11:00:00.000Z',
  },
];

export const SEED_REPORTS: PostReport[] = [
  {
    id: 'rep-1',
    projectId: 'proj-finlit-youth',
    projectTitle: 'RupeeWise: Teen Financial Literacy NGO',
    reason: 'Clarification needed',
    details: 'Confirming whether workshop hours are conducted strictly on weekends and supervised by school faculty.',
    reportedBy: 'Community Member',
    createdAt: '2026-12-30T08:30:00.000Z',
    resolved: false,
  },
];

export const SEED_SCOUT_LOGS: ScoutRunLog[] = [
  {
    id: 'log-1',
    timestamp: '2026-12-30T06:00:00.000Z',
    trigger: 'auto_daily',
    foundCount: 6,
    addedCount: 3,
    mode: 'auto_publish',
    summary: 'Discovered 6 programs via Google Search Grounding; deduplicated 3 existing entries and published 3 fresh opportunities for ages 14–17.',
    status: 'success',
  },
];

export const SEED_ADMIN_SETTINGS: AdminSettings = {
  autoPublish: true,
  lastScoutRun: '2026-12-30T06:00:00.000Z',
};
