import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRelatedSearchSuggestions,
  buildTavilySearchQuery,
  extractVerifiedTavilyResults,
  filterOpportunitiesByVerifiedUrls,
  getTargetCycleYear,
  isConfiguredSecret,
  normalizeUrlForAllowlist,
} from './scoutHelpers';

test('normalizeUrlForAllowlist removes www, hash, trailing slash, and utm params while blocking unsafe schemes', () => {
  assert.equal(normalizeUrlForAllowlist('javascript:alert(1)'), null);
  assert.equal(normalizeUrlForAllowlist('data:text/html,hi'), null);
  assert.equal(
    normalizeUrlForAllowlist('https://www.Example.org/program/?utm_source=tavily&track=hs#apply'),
    'https://example.org/program?track=hs'
  );
  assert.equal(
    normalizeUrlForAllowlist('https://example.org/program?track=hs'),
    'https://example.org/program?track=hs'
  );
});

test('extractVerifiedTavilyResults keeps unique valid http/https results and truncates content', () => {
  const results = extractVerifiedTavilyResults([
    {
      title: 'MIT RSI',
      url: 'https://www.cee.org/programs/rsi/',
      content: 'Free summer research program   for high school students.',
      score: 0.95,
    },
    {
      title: 'Duplicate RSI',
      url: 'https://cee.org/programs/rsi?utm_medium=search',
      content: 'duplicate',
      score: 0.7,
    },
    {
      title: 'Bad Scheme',
      url: 'javascript:void(0)',
      content: 'unsafe',
      score: 0.9,
    },
  ]);

  assert.equal(results.length, 1);
  assert.equal(results[0].title, 'MIT RSI');
  assert.equal(results[0].content, 'Free summer research program for high school students.');
});

test('filterOpportunitiesByVerifiedUrls drops invented URLs and expired deadlines', () => {
  const tavily = extractVerifiedTavilyResults([
    {
      title: 'Valid Program',
      url: 'https://verified.edu/hs-summer',
      content: 'Upcoming program',
    },
    {
      title: 'Old Program',
      url: 'https://verified.edu/old-summer',
      content: 'Past deadline',
    },
  ]);

  const { opportunities, filteredOutExpired, filteredOutUnverified } =
    filterOpportunitiesByVerifiedUrls(
      [
        {
          title: 'Valid Program',
          officialUrl: 'https://www.verified.edu/hs-summer/?utm_source=x',
          deadline: '2027-02-15',
        },
        {
          title: 'Hallucinated Program',
          officialUrl: 'https://invented.example.org/fake',
          deadline: '2027-03-01',
        },
        {
          title: 'Old Program',
          officialUrl: 'https://verified.edu/old-summer',
          deadline: '2026-11-01',
        },
      ],
      tavily,
      '2026-12-31'
    );

  assert.equal(opportunities.length, 1);
  assert.equal(opportunities[0].title, 'Valid Program');
  assert.equal(opportunities[0].officialUrl, 'https://verified.edu/hs-summer');
  assert.equal(filteredOutUnverified, 1);
  assert.equal(filteredOutExpired, 1);
});

test('buildTavilySearchQuery and cycle year target upcoming cycle cleanly', () => {
  assert.equal(getTargetCycleYear('2026-12-31'), 2027);
  assert.equal(getTargetCycleYear('2027-03-10'), 2027);

  const q = buildTavilySearchQuery(
    { age: 16, location: 'Bengaluru, India', category: 'Research', query: 'AI ethics' },
    '2026-12-31'
  );
  assert.match(q, /AI ethics/i);
  assert.match(q, /research/i);
  assert.match(q, /age 16/i);
  assert.match(q, /2027/);

  const suggestions = buildRelatedSearchSuggestions(
    { age: 15, location: 'India', query: 'Climate' },
    '2026-12-31'
  );
  assert.ok(suggestions.length >= 3);
});

test('isConfiguredSecret rejects empty values and template placeholders', () => {
  assert.equal(isConfiguredSecret(undefined), false);
  assert.equal(isConfiguredSecret('   '), false);
  assert.equal(isConfiguredSecret('MY_TAVILY_API_KEY'), false);
  assert.equal(isConfiguredSecret('tvly-realkey123'), true);
});
