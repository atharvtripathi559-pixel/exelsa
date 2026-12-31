import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChecklistProgress,
  computeMatchScore,
  deduplicateOpportunities,
  getDeadlineCountdown,
  isAdminEmail,
  isDailyScoutDue,
  sanitizeExternalUrl,
} from './matching';
import type { Opportunity, StudentProfile } from '../types/exelsa';

const baseProfile: StudentProfile = {
  name: 'Aarav',
  email: 'aarav@example.com',
  age: 15,
  grade: '10th Grade',
  city: 'Bengaluru',
  country: 'India',
  interests: ['AI & Machine Learning', 'Economics & Finance'],
  needsFinancialAid: true,
  onboarded: true,
};

const baseOpp: Opportunity = {
  id: 'opp-1',
  title: 'AI Policy & Economics Fellowship',
  organization: 'Global Youth Lab',
  category: 'Research',
  scope: 'Online',
  location: 'Online (Global)',
  deadline: '2027-01-05',
  minAge: 14,
  maxAge: 17,
  cost: 'Free',
  costDetails: 'Fully funded',
  selectivity: 'Highly selective (8%)',
  duration: '6 weeks',
  summary: 'Explore artificial intelligence and economics research with mentors.',
  eligibility: ['Ages 14–17'],
  benefits: ['Mentorship'],
  interests: ['AI & Machine Learning', 'Economics & Finance'],
  applyUrl: 'https://example.org/fellowship',
  source: 'Founder Curated',
  status: 'published',
  founderGuide: '# Guide',
  createdAt: '2026-12-20T00:00:00Z',
};

test('getDeadlineCountdown detects urgent (<7 days), normal, due today, and expired', () => {
  const now = new Date('2026-12-31T10:00:00Z');
  const urgent = getDeadlineCountdown('2027-01-05', now);
  assert.equal(urgent.daysLeft, 5);
  assert.equal(urgent.isUrgent, true);
  assert.equal(urgent.isExpired, false);
  assert.equal(urgent.label, '5 days left');

  const today = getDeadlineCountdown('2026-12-31', now);
  assert.equal(today.daysLeft, 0);
  assert.equal(today.isUrgent, true);
  assert.equal(today.label, 'Due today');

  const normal = getDeadlineCountdown('2027-02-15', now);
  assert.equal(normal.isUrgent, false);
  assert.equal(normal.isExpired, false);

  const expired = getDeadlineCountdown('2026-12-20', now);
  assert.equal(expired.isExpired, true);
  assert.equal(expired.label, 'Closed');
});

test('computeMatchScore rewards age fit, interest overlap, and financial aid', () => {
  const highScore = computeMatchScore(baseOpp, baseProfile);
  assert.ok(highScore >= 85, `Expected high score >= 85, got ${highScore}`);

  const mismatchedOpp: Opportunity = {
    ...baseOpp,
    id: 'opp-2',
    title: 'Marine Sculpture Workshop',
    summary: 'Carving stone and classical ceramics.',
    interests: ['Design & Media'],
    minAge: 17,
    maxAge: 17,
    cost: 'Paid',
    scope: 'National',
    location: 'London, UK',
  };
  const lowScore = computeMatchScore(mismatchedOpp, baseProfile);
  assert.ok(lowScore < highScore, `Expected lowScore (${lowScore}) < highScore (${highScore})`);
});

test('computeChecklistProgress calculates rounded percentage accurately', () => {
  assert.equal(computeChecklistProgress([]), 0);
  assert.equal(
    computeChecklistProgress([
      { id: '1', label: 'A', done: true },
      { id: '2', label: 'B', done: false },
      { id: '3', label: 'C', done: true },
      { id: '4', label: 'D', done: false },
    ]),
    50
  );
  assert.equal(
    computeChecklistProgress([
      { id: '1', label: 'A', done: true },
      { id: '2', label: 'B', done: true },
    ]),
    100
  );
});

test('sanitizeExternalUrl blocks dangerous schemes and permits http/https', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeExternalUrl('not a url'), null);
  assert.equal(sanitizeExternalUrl('https://mit.edu/program'), 'https://mit.edu/program');
});

test('deduplicateOpportunities filters duplicates and expired deadlines', () => {
  const now = new Date('2026-12-31T00:00:00Z');
  const existing = [
    {
      title: 'AI Policy Fellowship',
      organization: 'Global Lab',
      applyUrl: 'https://example.com/a',
    },
  ];
  const incoming = [
    {
      title: 'ai policy fellowship',
      organization: 'Global Lab',
      applyUrl: 'https://other.com/a',
      deadline: '2027-02-01',
    },
    {
      title: 'Completely Different Title',
      organization: 'Mirror Org',
      officialUrl: 'https://example.com/a/?utm_source=google',
      deadline: '2027-02-15',
    },
    {
      title: 'Expired Program',
      organization: 'Past Org',
      applyUrl: 'https://example.com/past',
      deadline: '2026-12-01',
    },
    {
      title: 'Fresh Summer Research',
      organization: 'Youth Institute',
      officialUrl: 'https://example.com/fresh',
      deadline: '2027-03-01',
    },
  ];
  const filtered = deduplicateOpportunities(existing, incoming, now);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].title, 'Fresh Summer Research');
});

test('isDailyScoutDue triggers only after 24 hours', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  assert.equal(isDailyScoutDue(null, now), false);
  assert.equal(isDailyScoutDue('2026-12-31T00:00:00Z', now), false);
  assert.equal(isDailyScoutDue('2026-12-30T11:00:00Z', now), true);
});

test('isAdminEmail matches exact admin email case-insensitively', () => {
  assert.equal(isAdminEmail('atharvtripathi559@gmail.com'), true);
  assert.equal(isAdminEmail('ATHARVTRIPATHI559@GMAIL.COM'), true);
  assert.equal(isAdminEmail('student@gmail.com'), false);
  assert.equal(isAdminEmail(''), false);
});
