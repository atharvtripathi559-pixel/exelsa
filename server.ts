import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import {
  buildRelatedSearchSuggestions,
  buildTavilySearchQuery,
  extractVerifiedTavilyResults,
  filterOpportunitiesByVerifiedUrls,
  isConfiguredSecret,
  isUpcomingDeadline,
  sanitizeHttpUrl,
  type ScoutFilterInput,
  type VerifiedTavilyResult,
} from './server/scoutHelpers.ts';

const PORT = Number(process.env.PORT) || 3000;
const MODEL = 'gemini-helium';
const TAVILY_SEARCH_ENDPOINT = 'https://api.tavily.com/search';

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Unable to authenticate with Gemini API. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota reached. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw.slice(0, 300) || 'Gemini request failed.',
  };
}

interface GroundedSource {
  url: string;
  title?: string;
}

function extractCitations(interaction: any): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];
  for (const step of interaction?.steps ?? []) {
    if (step?.type === 'model_output') {
      for (const block of step?.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block?.annotations ?? []) {
            if (ann?.type === 'url_citation' && typeof ann?.url === 'string') {
              const url = ann.url.trim();
              if ((url.startsWith('https://') || url.startsWith('http://')) && !seen.has(url)) {
                seen.add(url);
                sources.push({
                  url,
                  title: typeof ann.title === 'string' ? ann.title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 12);
}

function extractSearchSuggestions(interaction: any): string[] {
  const seen = new Set<string>();
  const suggestions: string[] = [];

  const pushQuery = (val: unknown) => {
    if (typeof val !== 'string') return;
    const cleaned = val.replace(/\s+/g, ' ').trim().slice(0, 80);
    if (cleaned.length >= 4 && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      suggestions.push(cleaned);
    }
  };

  for (const step of interaction?.steps ?? []) {
    if (step?.type === 'google_search_call' || step?.type === 'google_search_result') {
      const queries = step?.arguments?.queries ?? step?.queries;
      if (Array.isArray(queries)) {
        for (const q of queries) pushQuery(q);
      }
      if (typeof step?.arguments?.query === 'string') {
        pushQuery(step.arguments.query);
      }
      if (Array.isArray(step?.result)) {
        for (const r of step.result) {
          pushQuery(r?.query);
          if (Array.isArray(r?.web_search_queries)) {
            for (const q of r.web_search_queries) pushQuery(q);
          }
        }
      }
    }
  }

  // Check top-level grounding metadata if present on SDK response
  const metaQueries =
    interaction?.grounding_metadata?.web_search_queries ??
    interaction?.groundingMetadata?.webSearchQueries;
  if (Array.isArray(metaQueries)) {
    for (const q of metaQueries) pushQuery(q);
  }

  return suggestions.slice(0, 8);
}

function sanitizeUrl(url: unknown): string {
  return sanitizeHttpUrl(url);
}

function extractJsonBlock(
  text: string,
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  cleanText: string;
  opportunities: any[];
  searchSuggestions: string[];
  filteredOutExpired: number;
} {
  const fenceRegex = /```json\s*([\s\S]*?)```/i;
  const match = text.match(fenceRegex);
  let jsonCandidate = match ? match[1] : '';
  let cleanText = match ? text.replace(fenceRegex, '').trim() : text.trim();

  if (!jsonCandidate) {
    const trimmed = text.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      jsonCandidate = trimmed;
      cleanText = '';
    }
  }

  if (!jsonCandidate) {
    return { cleanText, opportunities: [], searchSuggestions: [], filteredOutExpired: 0 };
  }

  try {
    const parsed = JSON.parse(jsonCandidate);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.opportunities)
        ? parsed.opportunities
        : [];
    const searchSuggestions = Array.isArray(parsed?.searchSuggestions)
      ? parsed.searchSuggestions
          .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length >= 3)
          .map((x: string) => x.trim().slice(0, 80))
          .slice(0, 6)
      : [];
    const { opportunities, filteredOutExpired } = normalizeOpportunities(list, todayIso);
    return { cleanText, opportunities, searchSuggestions, filteredOutExpired };
  } catch {
    return { cleanText, opportunities: [], searchSuggestions: [], filteredOutExpired: 0 };
  }
}

const VALID_CATEGORIES = new Set([
  'Summer Program',
  'Winter Program',
  'Internship',
  'Research',
  'Volunteering',
]);
const VALID_SCOPES = new Set(['Local', 'National', 'International', 'Online']);
const VALID_COSTS = new Set(['Free', 'Full Financial Aid', 'Paid']);

function normalizeCostType(raw: unknown): 'Free' | 'Full Financial Aid' | 'Paid' {
  if (typeof raw !== 'string') return 'Free';
  const trimmed = raw.trim();
  if (VALID_COSTS.has(trimmed)) return trimmed as 'Free' | 'Full Financial Aid' | 'Paid';
  const lower = trimmed.toLowerCase();
  if (lower.includes('full') && (lower.includes('aid') || lower.includes('scholar'))) {
    return 'Full Financial Aid';
  }
  if (lower.includes('free') || lower.includes('stipend') || lower.includes('no fee')) {
    return 'Free';
  }
  if (lower.includes('paid') || lower.includes('tuition') || lower.includes('fee')) {
    return 'Paid';
  }
  return 'Free';
}

function normalizeOpportunities(
  rawList: any[],
  todayIso: string
): { opportunities: any[]; filteredOutExpired: number } {
  const normalized: any[] = [];
  let filteredOutExpired = 0;

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
    const organization =
      typeof item.organization === 'string' ? item.organization.trim().slice(0, 120) : '';
    if (!title || !organization) continue;

    const deadlineRaw = typeof item.deadline === 'string' ? item.deadline.trim() : '';
    const validDeadline = /^\d{4}-\d{2}-\d{2}$/.test(deadlineRaw) ? deadlineRaw : '';
    if (validDeadline && !isUpcomingDeadline(validDeadline, todayIso)) {
      filteredOutExpired += 1;
      continue;
    }

    const officialUrl =
      sanitizeUrl(item.officialUrl) ||
      sanitizeUrl(item.applyUrl) ||
      sanitizeUrl(item.url);
    if (!officialUrl) continue;

    const category = VALID_CATEGORIES.has(item.category) ? item.category : 'Summer Program';
    const scope = VALID_SCOPES.has(item.scope) ? item.scope : 'Online';
    const costType = normalizeCostType(item.costType ?? item.cost);
    const minAge = Number.isFinite(Number(item.minAge))
      ? Math.max(13, Math.min(18, Math.round(Number(item.minAge))))
      : 14;
    const maxAge = Number.isFinite(Number(item.maxAge))
      ? Math.max(minAge, Math.min(18, Math.round(Number(item.maxAge))))
      : 17;
    const applicationTips =
      typeof item.applicationTips === 'string'
        ? item.applicationTips.trim().slice(0, 600)
        : '';

    normalized.push({
      title,
      organization,
      category,
      scope,
      location:
        typeof item.location === 'string' && item.location.trim()
          ? item.location.trim().slice(0, 100)
          : 'Online (Global)',
      deadline:
        validDeadline || new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10),
      minAge,
      maxAge,
      costType,
      cost: costType,
      costDetails:
        typeof item.costDetails === 'string' && item.costDetails.trim()
          ? item.costDetails.trim().slice(0, 220)
          : costType,
      duration:
        typeof item.duration === 'string' && item.duration.trim()
          ? item.duration.trim().slice(0, 80)
          : 'Varies',
      selectivity:
        typeof item.selectivity === 'string' && item.selectivity.trim()
          ? item.selectivity.trim().slice(0, 80)
          : 'Selective',
      summary: typeof item.summary === 'string' ? item.summary.trim().slice(0, 500) : '',
      applicationTips,
      officialUrl,
      applyUrl: officialUrl,
      interests: Array.isArray(item.interests)
        ? item.interests
            .filter((x: unknown): x is string => typeof x === 'string')
            .map((x: string) => x.trim().slice(0, 60))
            .slice(0, 5)
        : [],
    });
  }
  return { opportunities: normalized.slice(0, 8), filteredOutExpired };
}

function getTavilyApiKey(): string {
  const key = process.env.TAVILY_API_KEY;
  if (!isConfiguredSecret(key)) {
    throw new Error(
      'TAVILY_API_KEY_MISSING: Live web search requires TAVILY_API_KEY. Add your free Tavily API key in Settings > Secrets and try again.'
    );
  }
  return key.trim();
}

function formatScoutError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.startsWith('TAVILY_API_KEY_MISSING:')) {
    return { status: 503, message: raw.replace('TAVILY_API_KEY_MISSING:', '').trim() };
  }
  if (raw.startsWith('TAVILY_AUTH_ERROR:')) {
    return { status: 403, message: raw.replace('TAVILY_AUTH_ERROR:', '').trim() };
  }
  if (raw.startsWith('TAVILY_RATE_LIMIT:')) {
    return { status: 429, message: raw.replace('TAVILY_RATE_LIMIT:', '').trim() };
  }
  if (raw.startsWith('TAVILY_ERROR:')) {
    return { status: 502, message: raw.replace('TAVILY_ERROR:', '').trim() };
  }
  return formatGeminiError(error);
}

async function searchTavilyWeb(
  query: string,
  apiKey: string,
  maxResults = 10
): Promise<VerifiedTavilyResult[]> {
  let response: Response;
  try {
    response = await fetch(TAVILY_SEARCH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query,
        search_depth: 'basic',
        max_results: Math.min(Math.max(1, maxResults), 10),
        include_answer: false,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error(
      'TAVILY_ERROR: Could not reach Tavily Search API. Please check your connection and try again.'
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      'TAVILY_AUTH_ERROR: Tavily API rejected the configured TAVILY_API_KEY. Please verify it in Settings > Secrets.'
    );
  }
  if (response.status === 429) {
    throw new Error(
      'TAVILY_RATE_LIMIT: Tavily free search limit reached. Please wait a moment and try again.'
    );
  }
  if (!response.ok) {
    throw new Error(
      `TAVILY_ERROR: Tavily search returned HTTP ${response.status}. Please try again shortly.`
    );
  }

  const data = (await response.json()) as { results?: unknown };
  return extractVerifiedTavilyResults(data?.results);
}

const SCOUT_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    opportunities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          organization: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Summer Program', 'Winter Program', 'Internship', 'Research', 'Volunteering'],
          },
          scope: {
            type: 'string',
            enum: ['Local', 'National', 'International', 'Online'],
          },
          location: { type: 'string' },
          minAge: { type: 'integer' },
          maxAge: { type: 'integer' },
          deadline: { type: 'string' },
          costType: {
            type: 'string',
            enum: ['Free', 'Full Financial Aid', 'Paid'],
          },
          costDetails: { type: 'string' },
          duration: { type: 'string' },
          selectivity: { type: 'string' },
          officialUrl: { type: 'string' },
          summary: { type: 'string' },
          applicationTips: { type: 'string' },
          interests: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'title',
          'organization',
          'category',
          'scope',
          'location',
          'minAge',
          'maxAge',
          'deadline',
          'costType',
          'officialUrl',
          'summary',
        ],
      },
    },
    searchSuggestions: { type: 'array', items: { type: 'string' } },
  },
  required: ['opportunities'],
};

async function runTavilyGeminiScoutPipeline(params: {
  filters: ScoutFilterInput;
  existingTitles: string[];
  existingUrls: string[];
}) {
  const ai = getGeminiClient();
  const tavilyKey = getTavilyApiKey();
  const today = new Date().toISOString().slice(0, 10);

  const tavilyQuery = buildTavilySearchQuery(params.filters, today);
  const tavilyResults = await searchTavilyWeb(tavilyQuery, tavilyKey, 10);
  const fallbackSuggestions = buildRelatedSearchSuggestions(params.filters, today);

  if (tavilyResults.length === 0) {
    return {
      opportunities: [],
      sources: [],
      searchSuggestions: fallbackSuggestions,
      foundCount: 0,
      filteredOutExpired: 0,
      filteredOutUnverified: 0,
      searchProvider: 'tavily',
      searchedAt: new Date().toISOString(),
      filters: params.filters,
    };
  }

  const formattedSnippets = tavilyResults
    .map(
      (r, idx) =>
        `[${idx + 1}] Title: ${r.title}\nURL: ${r.url}\nSnippet: ${r.content || '(No snippet provided)'}`
    )
    .join('\n\n');

  const filterLines: string[] = [];
  if (params.filters.age) {
    filterLines.push(`- Target student age: ${params.filters.age} (eligible at age ${params.filters.age})`);
  } else {
    filterLines.push('- Target student age range: 14–17 (high school students)');
  }
  if (params.filters.location) {
    filterLines.push(`- Location / region preference: ${params.filters.location}`);
  } else {
    filterLines.push('- Geographic mix: Local/India, National, International, and Online');
  }
  if (params.filters.category) {
    filterLines.push(`- Preferred category: ${params.filters.category}`);
  } else {
    filterLines.push('- Categories: Summer Program, Winter Program, Internship, Research, Volunteering');
  }
  if (params.filters.query) {
    filterLines.push(`- Interests / keywords: ${params.filters.query}`);
  }

  const prompt = `Today's date is ${today}.
Analyze ONLY the live Tavily web search results below and extract 5 to 8 real, upcoming high school opportunities (ages 14–17) matching these criteria:
${filterLines.join('\n')}

STRICT RULES:
1. Every opportunity's "officialUrl" MUST be copied verbatim from one of the exact "URL:" entries below. NEVER invent, modify, shorten, or substitute any URL.
2. Skip any program whose deadline is clearly before ${today}.
3. If a snippet does not state an exact closing date, estimate the next upcoming cycle date strictly after ${today} in YYYY-MM-DD format.
4. Skip irrelevant listicle/news pages unless they clearly describe a specific opportunity program with an eligible age range.
${params.existingTitles.length ? `\nAvoid repeating these existing titles:\n${params.existingTitles.join('\n')}` : ''}
${params.existingUrls.length ? `\nAvoid repeating these existing URLs:\n${params.existingUrls.join('\n')}` : ''}

LIVE WEB SEARCH RESULTS:
${formattedSnippets}`;

  const interaction = await ai.interactions.create({
    model: MODEL,
    input: prompt,
    system_instruction:
      'You are Exelsa Opportunity Extractor. Extract structured JSON opportunities for high school students ages 14–17 strictly from the provided Tavily search results. Copy officialUrl verbatim from the supplied URLs only. Never invent URLs.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SCOUT_EXTRACTION_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim() || '{}';
  const parsed = extractJsonBlock(rawText, today);
  const verified = filterOpportunitiesByVerifiedUrls(
    parsed.opportunities,
    tavilyResults,
    today
  );

  const sources: GroundedSource[] = tavilyResults.map((r) => ({
    url: r.url,
    title: r.title,
  }));

  const combinedSuggestions = Array.from(
    new Set([...parsed.searchSuggestions, ...fallbackSuggestions])
  ).slice(0, 6);

  return {
    opportunities: verified.opportunities,
    sources,
    searchSuggestions: combinedSuggestions,
    foundCount: verified.opportunities.length,
    filteredOutExpired: parsed.filteredOutExpired + verified.filteredOutExpired,
    filteredOutUnverified: verified.filteredOutUnverified,
    searchProvider: 'tavily',
    searchedAt: new Date().toISOString(),
    filters: params.filters,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: MODEL,
    hasGeminiKey: isConfiguredSecret(process.env.GEMINI_API_KEY),
    hasTavilyKey: isConfiguredSecret(process.env.TAVILY_API_KEY),
  });
});

app.post('/api/scout/chat', async (req, res) => {
  try {
    const ai = getGeminiClient();
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1500) : '';
    if (!message) {
      res.status(400).json({ error: 'Please enter a message for the AI Scout.' });
      return;
    }

    const profile = req.body?.profile && typeof req.body.profile === 'object' ? req.body.profile : {};
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const today = new Date().toISOString().slice(0, 10);

    const historyText = history
      .filter((h: any) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
      .map((h: any) => `${h.role === 'user' ? 'Student' : 'Exelsa Scout'}: ${h.content.slice(0, 500)}`)
      .join('\n');

    const systemInstruction = `You are Exelsa AI Scout, a warm, rigorous academic mentor and opportunity researcher for high school students ages 14–17.
Today's date is ${today}.
Always use Google Search grounding to verify real, active programs, internships, summer/winter programs, research cohorts, or volunteering opportunities and include accurate official URLs.

Student profile context:
- Age: ${Number(profile.age) || 15}
- Grade: ${typeof profile.grade === 'string' ? profile.grade.slice(0, 40) : 'High School'}
- Location: ${typeof profile.city === 'string' ? profile.city.slice(0, 40) : ''}, ${typeof profile.country === 'string' ? profile.country.slice(0, 40) : ''}
- Interests: ${Array.isArray(profile.interests) ? profile.interests.slice(0, 6).join(', ') : 'General'}
- Needs Financial Aid: ${profile.needsFinancialAid ? 'Yes' : 'Flexible'}

Format rules:
1. Write a concise, helpful Markdown answer tailored specifically to the student.
2. Whenever you recommend real opportunities/programs (up to 4), append a single fenced \`\`\`json code block at the very end containing an array of objects with exact keys: title, organization, category ("Summer Program" | "Winter Program" | "Internship" | "Research" | "Volunteering"), scope ("Local" | "National" | "International" | "Online"), location, deadline (YYYY-MM-DD, upcoming future date), minAge, maxAge, cost ("Free" | "Full Financial Aid" | "Paid"), costDetails, duration, summary, applyUrl, interests (array of short strings).
3. If the student is asking for essay brainstorming, eligibility check, or project ideas (not specific external programs), you may omit the JSON block and focus purely on sharp, actionable advice.`;

    const prompt = historyText
      ? `Recent conversation:\n${historyText}\n\nNew student request:\n${message}`
      : message;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction: systemInstruction,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const rawText = interaction.output_text?.trim() || 'I could not find a response right now. Please try rephrasing your question.';
    const { cleanText, opportunities } = extractJsonBlock(rawText);
    const sources = extractCitations(interaction);

    res.json({
      reply: cleanText,
      opportunities,
      sources,
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/scout/roadmap', async (req, res) => {
  try {
    const ai = getGeminiClient();
    const opp = req.body?.opportunity;
    const profile = req.body?.profile || {};
    if (!opp || typeof opp.title !== 'string') {
      res.status(400).json({ error: 'Opportunity details are required.' });
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const prompt = `Create a practical, motivating week-by-week application preparation roadmap for a ${Number(profile.age) || 15}-year-old high school student (${typeof profile.grade === 'string' ? profile.grade.slice(0, 30) : 'High School'}) applying to:
- Program: ${String(opp.title).slice(0, 120)}
- Organization: ${String(opp.organization || '').slice(0, 100)}
- Category: ${String(opp.category || '').slice(0, 40)}
- Deadline: ${String(opp.deadline || '').slice(0, 20)}
- Today's date: ${today}
- Cost/Aid: ${String(opp.cost || '').slice(0, 40)}
- Student needs financial aid: ${profile.needsFinancialAid ? 'Yes' : 'No'}
- Student interests: ${Array.isArray(profile.interests) ? profile.interests.slice(0, 5).join(', ') : 'General'}

Format cleanly in Markdown with concise weekly headings counting backward to the deadline, clear deliverables (essays, transcripts, recommendation letters, financial aid forms, and final review), and one standout tip.`;

    const interaction = await ai.interactions.create({
      model: MODEL,
      input: prompt,
      system_instruction: 'You are an expert high school academic counselor. Be concise, concrete, and realistic for teenagers balancing school exams.',
      store: false,
    });

    res.json({
      roadmap: interaction.output_text?.trim() || 'Could not generate roadmap.',
    });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/scout-opportunities', async (req, res) => {
  try {
    const location =
      typeof req.body?.location === 'string' ? req.body.location.trim().slice(0, 100) : '';
    const categoryRaw =
      typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : '';
    const ageNum = Number(req.body?.age);
    const age =
      Number.isFinite(ageNum) && ageNum >= 14 && ageNum <= 17 ? Math.round(ageNum) : null;
    const queryText =
      typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 400) : '';
    const existingTitles = Array.isArray(req.body?.existingTitles)
      ? req.body.existingTitles.slice(0, 50).map((t: unknown) => String(t).slice(0, 120))
      : [];
    const existingUrls = Array.isArray(req.body?.existingUrls)
      ? req.body.existingUrls.slice(0, 50).map((u: unknown) => String(u).slice(0, 200))
      : [];

    const result = await runTavilyGeminiScoutPipeline({
      filters: { location, category, age, query: queryText },
      existingTitles,
      existingUrls,
    });

    res.json(result);
  } catch (error) {
    const formatted = formatScoutError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/scout/daily', async (req, res) => {
  try {
    const existingTitles = Array.isArray(req.body?.existingTitles)
      ? req.body.existingTitles.slice(0, 50).map((t: unknown) => String(t).slice(0, 120))
      : [];
    const existingUrls = Array.isArray(req.body?.existingUrls)
      ? req.body.existingUrls.slice(0, 50).map((u: unknown) => String(u).slice(0, 200))
      : [];

    const result = await runTavilyGeminiScoutPipeline({
      filters: { location: 'India & Global', category: '', age: null, query: '' },
      existingTitles,
      existingUrls,
    });

    res.json(result);
  } catch (error) {
    const formatted = formatScoutError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Exelsa server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Exelsa server:', err);
  process.exit(1);
});
