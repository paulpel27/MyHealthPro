import type {
  AdvisorProviderId,
  AdvisorReport,
  CorrelationInsight,
  LanguageCode,
  PossibleCause,
  SymptomSummaryStat,
} from '../types/health';
import { getLanguageOption } from '../i18n';

export interface ProviderPreset {
  id: AdvisorProviderId;
  name: string;
  shortName: string;
  description: string;
  defaultBaseUrl: string;
  modelsEndpoint?: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresApiKey: boolean;
  keyPlaceholder: string;
  apiKeyUrl: string;
  apiStyle: 'openai-compatible' | 'anthropic' | 'google-rest';
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter (Multi-Model Gateway)',
    shortName: 'OpenRouter',
    description: 'Access 200+ models (Llama, Claude, GPT, Mistral, Gemini, free tiers) with one key.',
    defaultBaseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    modelsEndpoint: 'https://openrouter.ai/api/v1/models',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    suggestedModels: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-sonnet',
      'mistralai/mistral-small-3.1-24b-instruct',
      'deepseek/deepseek-chat',
    ],
    requiresApiKey: true,
    keyPlaceholder: 'sk-or-v1-...',
    apiKeyUrl: 'https://openrouter.ai/keys',
    apiStyle: 'openai-compatible',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    description: 'Direct HTTPS connection to OpenAI chat completion models.',
    defaultBaseUrl: 'https://api.openai.com/v1/chat/completions',
    modelsEndpoint: 'https://api.openai.com/v1/models',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'],
    requiresApiKey: true,
    keyPlaceholder: 'sk-proj-...',
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    apiStyle: 'openai-compatible',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    shortName: 'Anthropic',
    description: 'Direct browser connection to Claude Messages API.',
    defaultBaseUrl: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-3-5-haiku-latest',
    suggestedModels: ['claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest', 'claude-sonnet-4-20250514'],
    requiresApiKey: true,
    keyPlaceholder: 'sk-ant-...',
    apiKeyUrl: 'https://console.anthropic.com/settings/keys',
    apiStyle: 'anthropic',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    shortName: 'Mistral',
    description: 'European AI models via Mistral’s OpenAI-compatible API.',
    defaultBaseUrl: 'https://api.mistral.ai/v1/chat/completions',
    modelsEndpoint: 'https://api.mistral.ai/v1/models',
    defaultModel: 'mistral-small-latest',
    suggestedModels: ['mistral-small-latest', 'mistral-medium-latest', 'mistral-large-latest'],
    requiresApiKey: true,
    keyPlaceholder: 'Mistral API key',
    apiKeyUrl: 'https://console.mistral.ai/api-keys/',
    apiStyle: 'openai-compatible',
  },
  {
    id: 'groq',
    name: 'Groq Cloud',
    shortName: 'Groq',
    description: 'Ultra-low-latency inference for open-weight models.',
    defaultBaseUrl: 'https://api.groq.com/openai/v1/chat/completions',
    modelsEndpoint: 'https://api.groq.com/openai/v1/models',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768'],
    requiresApiKey: true,
    keyPlaceholder: 'gsk_...',
    apiKeyUrl: 'https://console.groq.com/keys',
    apiStyle: 'openai-compatible',
  },
  {
    id: 'google',
    name: 'Google Gemini (Own API Key)',
    shortName: 'Google Gemini',
    description: 'Direct REST call to generativelanguage.googleapis.com using your own API key.',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite'],
    requiresApiKey: true,
    keyPlaceholder: 'AIza...',
    apiKeyUrl: 'https://aistudio.google.com/apikey',
    apiStyle: 'google-rest',
  },
  {
    id: 'custom',
    name: 'Custom / Local Ollama (OpenAI-Compatible)',
    shortName: 'Custom / Local',
    description: 'Connect to Ollama, LM Studio, Together, DeepSeek, or any OpenAI-compatible endpoint.',
    defaultBaseUrl: 'http://localhost:11434/v1/chat/completions',
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'mistral', 'qwen2.5', 'gemma3'],
    requiresApiKey: false,
    keyPlaceholder: 'Optional API key (leave blank for local Ollama)',
    apiKeyUrl: 'https://ollama.com/download',
    apiStyle: 'openai-compatible',
  },
];

export function getProviderPreset(provider: AdvisorProviderId): ProviderPreset {
  return PROVIDER_PRESETS.find((p) => p.id === provider) ?? PROVIDER_PRESETS[0];
}

export function validateEndpointUrl(rawUrl: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'Endpoint URL is required.' };
  }
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]');
    if (!isHttps && !isLocalHttp) {
      return {
        valid: false,
        normalized: trimmed,
        error: 'Only HTTPS endpoints (or http://localhost for local models like Ollama) are permitted.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: trimmed, error: 'Invalid URL format.' };
  }
}

export interface AdvisorConnectionInput {
  provider: AdvisorProviderId;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const MEDICAL_SYSTEM_INSTRUCTION = [
  'You are MyHealthPro Personal Health Advisor, an informational medical symptom & trigger analysis assistant.',
  'Your role is strictly educational and advisory: never claim to diagnose a patient or prescribe medication.',
  'Analyze the user-provided symptom logs, local statistical trigger correlations, and free-text symptom descriptions to identify plausible medical or physiological causes worth discussing with a licensed physician.',
  'Be calm, clear, evidence-based, and structured. Always highlight red-flag symptoms requiring prompt care and provide thoughtful questions for a GP visit.',
  'Respond ONLY with valid raw JSON matching this exact structure (no extra markdown prose outside JSON):',
  '{',
  '  "summary": "2-3 sentence empathetic synthesis of the symptom and trigger patterns",',
  '  "possibleCauses": [',
  '    {',
  '      "name": "Condition or physiological mechanism",',
  '      "category": "Clinical category e.g. Neurological, Allergic, Gastrointestinal, Sleep/Lifestyle",',
  '      "matchStrength": "High" | "Moderate" | "Low",',
  '      "explanation": "2-3 sentence explanation linking reported symptoms and triggers",',
  '      "matchingSymptoms": ["Symptom A"],',
  '      "matchingTriggers": ["Trigger B"]',
  '    }',
  '  ],',
  '  "redFlags": ["Warning sign 1", "Warning sign 2", "Warning sign 3"],',
  '  "gpQuestions": ["Question 1 for doctor", "Question 2", "Question 3", "Question 4"],',
  '  "lifestyleNotes": ["Non-prescriptive tracking or lifestyle observation 1", "Observation 2"],',
  '  "disclaimer": "Personal informational advisor only. Always consult a qualified medical professional."',
  '}',
].join('\n');

function extractErrorMessage(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText);
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      (typeof parsed?.error === 'string' ? parsed.error : null);
    if (msg) return `HTTP ${status}: ${msg}`;
  } catch {
    // plain text body
  }
  if (status === 401 || status === 403) {
    return `HTTP ${status}: Authentication rejected. Verify your API key and account permissions.`;
  }
  if (status === 404) {
    return `HTTP 404: Model or endpoint not found. Check the model ID and endpoint URL.`;
  }
  if (status === 429) {
    return `HTTP 429: Provider rate limit or quota exceeded. Wait briefly or pick another model.`;
  }
  return `HTTP ${status}: ${bodyText.slice(0, 180) || 'Provider request failed.'}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s. Verify the endpoint URL and network connection.`
      );
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function callProviderRaw(
  conn: AdvisorConnectionInput,
  systemPrompt: string,
  userPrompt: string,
  mode: 'ping' | 'json' | 'prose'
): Promise<string> {
  const preset = getProviderPreset(conn.provider);
  const apiKey = conn.apiKey.trim();
  const model = conn.model.trim();
  const endpoint = (conn.baseUrl || preset.defaultBaseUrl).trim();
  const timeoutMs = mode === 'ping' ? 20000 : 90000;

  if (preset.requiresApiKey && !apiKey) {
    throw new Error(`Please enter an API key for ${preset.shortName}.`);
  }
  if (!model) {
    throw new Error('Please specify a model ID.');
  }

  const urlCheck = validateEndpointUrl(endpoint);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error ?? 'Invalid endpoint URL.');
  }

  // 1. Anthropic Claude Messages API
  if (preset.apiStyle === 'anthropic') {
    const res = await fetchWithTimeout(urlCheck.normalized, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: mode === 'json' ? 1800 : mode === 'prose' ? 900 : 32,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    }, timeoutMs);
    const text = await res.text();
    if (!res.ok) throw new Error(extractErrorMessage(res.status, text));
    const json = JSON.parse(text);
    const content = Array.isArray(json.content)
      ? json.content
          .filter((b: { type?: string }) => b?.type === 'text')
          .map((b: { text?: string }) => b.text ?? '')
          .join('')
      : '';
    return content.trim();
  }

  // 2. Google Gemini REST API (direct user key via x-goog-api-key header, never in URL)
  if (preset.apiStyle === 'google-rest') {
    const base = urlCheck.normalized.replace(/\/+$/, '');
    const url = base.includes(':generateContent')
      ? base
      : `${base}/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig:
          mode === 'json'
            ? { responseMimeType: 'application/json' }
            : mode === 'prose'
              ? { maxOutputTokens: 1000 }
              : { maxOutputTokens: 32 },
      }),
    }, timeoutMs);
    const text = await res.text();
    if (!res.ok) throw new Error(extractErrorMessage(res.status, text));
    const json = JSON.parse(text);
    const parts = json?.candidates?.[0]?.content?.parts;
    const output = Array.isArray(parts)
      ? parts.map((p: { text?: string }) => p.text ?? '').join('')
      : '';
    return output.trim();
  }

  // 3. OpenAI-Compatible APIs (OpenRouter, OpenAI, Mistral, Groq, Custom / Ollama)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  if (conn.provider === 'openrouter') {
    headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://info.pelsoft.org';
    headers['X-Title'] = 'MyHealthPro';
  }

  const baseBody: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  };
  if (mode === 'ping') {
    baseBody.max_tokens = 24;
  } else if (mode === 'json' && (conn.provider === 'openai' || conn.provider === 'mistral' || conn.provider === 'groq')) {
    baseBody.response_format = { type: 'json_object' };
  }

  const res = await fetchWithTimeout(urlCheck.normalized, {
    method: 'POST',
    headers,
    body: JSON.stringify(baseBody),
  }, timeoutMs);
  const text = await res.text();
  if (!res.ok) {
    // Graceful retry without response_format if a custom/gateway model rejects json_object mode
    if (mode === 'json' && baseBody.response_format && res.status === 400) {
      delete baseBody.response_format;
      const retry = await fetchWithTimeout(urlCheck.normalized, {
        method: 'POST',
        headers,
        body: JSON.stringify(baseBody),
      }, timeoutMs);
      const retryText = await retry.text();
      if (!retry.ok) throw new Error(extractErrorMessage(retry.status, retryText));
      const retryJson = JSON.parse(retryText);
      return String(retryJson?.choices?.[0]?.message?.content ?? '').trim();
    }
    throw new Error(extractErrorMessage(res.status, text));
  }

  const json = JSON.parse(text);
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part: { text?: string }) => part?.text ?? '')
      .join('')
      .trim();
  }
  return '';
}

function parseAdvisoryJson(raw: string): Omit<
  AdvisorReport,
  'id' | 'createdAt' | 'model' | 'provider' | 'timeframeLabel' | 'customDescription'
> {
  const cleaned = raw.trim();
  // Strip optional markdown code fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let candidate = fenceMatch ? fenceMatch[1].trim() : cleaned;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidate = candidate.slice(firstBrace, lastBrace + 1);
  }

  const parsed = JSON.parse(candidate);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Advisory response JSON must be an object.');
  }
  const sanitizeList = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8) : [];

  const causes: PossibleCause[] = Array.isArray(parsed.possibleCauses)
    ? parsed.possibleCauses
        .filter((c: unknown) => c && typeof (c as { name?: unknown }).name === 'string')
        .slice(0, 6)
        .map((c: Partial<PossibleCause>) => ({
          name: String(c.name ?? 'Unnamed Possibility').trim(),
          category: String(c.category ?? 'General').trim(),
          matchStrength:
            c.matchStrength === 'High' || c.matchStrength === 'Moderate' || c.matchStrength === 'Low'
              ? c.matchStrength
              : 'Moderate',
          explanation: String(c.explanation ?? '').trim(),
          matchingSymptoms: sanitizeList(c.matchingSymptoms),
          matchingTriggers: sanitizeList(c.matchingTriggers),
        }))
    : [];

  return {
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : 'Review the possible causes and questions below with a qualified medical professional.',
    possibleCauses: causes,
    redFlags: sanitizeList(parsed.redFlags),
    gpQuestions: sanitizeList(parsed.gpQuestions),
    lifestyleNotes: sanitizeList(parsed.lifestyleNotes),
    disclaimer:
      typeof parsed.disclaimer === 'string' && parsed.disclaimer.trim()
        ? parsed.disclaimer.trim()
        : 'Personal informational advisor only. Always consult a qualified medical professional.',
  };
}

export async function testAdvisorConnection(conn: AdvisorConnectionInput): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  try {
    const reply = await callProviderRaw(
      conn,
      'Respond concisely.',
      'Reply with the single word CONNECTED.',
      'ping'
    );
    const latencyMs = Date.now() - started;
    const preset = getProviderPreset(conn.provider);
    return {
      ok: true,
      latencyMs,
      message: `Verified live response from ${preset.shortName} (${conn.model.trim()})${reply ? ` · "${reply.slice(0, 32)}"` : ''}`,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const rawMsg = err instanceof Error ? err.message : 'Connection test failed.';
    const friendly =
      rawMsg.toLowerCase().includes('failed to fetch')
        ? 'Network or CORS error: verify internet access, endpoint URL, or browser CORS settings on the provider.'
        : rawMsg;
    return {
      ok: false,
      latencyMs,
      message: friendly,
    };
  }
}

export async function fetchAvailableModels(conn: AdvisorConnectionInput): Promise<string[]> {
  const preset = getProviderPreset(conn.provider);
  let modelsUrl = preset.modelsEndpoint;

  if (!modelsUrl && conn.provider === 'custom') {
    const base = conn.baseUrl.trim();
    if (base.includes('/chat/completions')) {
      modelsUrl = base.replace('/chat/completions', '/models');
    }
  }
  if (!modelsUrl) return preset.suggestedModels;

  const urlCheck = validateEndpointUrl(modelsUrl);
  if (!urlCheck.valid) return preset.suggestedModels;

  const headers: Record<string, string> = {};
  if (conn.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${conn.apiKey.trim()}`;
  }

  const res = await fetchWithTimeout(urlCheck.normalized, { method: 'GET', headers }, 20000);
  if (!res.ok) {
    throw new Error(`Could not load model list (HTTP ${res.status}). You can still type any model ID manually.`);
  }
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
  const ids = list
    .map((m: { id?: string; name?: string }) => m?.id || m?.name)
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0);

  return Array.from(new Set([...preset.suggestedModels, ...ids])).slice(0, 120);
}

export interface AdvisorPersonContext {
  id: string;
  name: string;
  birthdate?: string;
  ageYears?: number | null;
  gender?: string;
  notes?: string;
}

function formatPersonPromptBlock(person?: AdvisorPersonContext | null): string {
  if (!person) return '';
  const parts = [
    `Name: ${person.name}`,
    person.birthdate ? `Birthdate: ${person.birthdate}` : null,
    typeof person.ageYears === 'number' ? `Age: ${person.ageYears} years` : null,
    person.gender ? `Gender: ${person.gender}` : null,
    person.notes?.trim() ? `Personal / Medical Notes: ${person.notes.trim()}` : null,
  ].filter(Boolean);
  return parts.length > 0 ? `Selected Person Profile:\n${parts.join('\n')}` : '';
}

export async function analyzeSymptomsWithProvider(params: {
  connection: AdvisorConnectionInput;
  language?: LanguageCode;
  person?: AdvisorPersonContext | null;
  timeframeLabel: string;
  customDescription: string;
  symptomSummaries: SymptomSummaryStat[];
  correlations: CorrelationInsight[];
  reliefEffectiveness?: Array<{ label: string; uses: number; helpedRate: number; summaryText: string }>;
  latestMeasurements?: string[];
  officialDiagnoses?: string[];
  medicationUsage?: string[];
  vaccinations?: string[];
  careVisits?: string[];
  exercises?: string[];
  recentEntries: Array<{
    date: string;
    symptoms: string[];
    triggers: string[];
    reliefs?: string[];
    sleepHours: number | null;
    stressLevel: number | null;
    notes?: string;
  }>;
}): Promise<AdvisorReport> {
  const {
    connection,
    language = 'en',
    person,
    timeframeLabel,
    customDescription,
    symptomSummaries,
    correlations,
    reliefEffectiveness = [],
    latestMeasurements = [],
    officialDiagnoses = [],
    medicationUsage = [],
    vaccinations = [],
    careVisits = [],
    exercises = [],
    recentEntries,
  } = params;
  const preset = getProviderPreset(connection.provider);
  const langMeta = getLanguageOption(language);

  const systemPrompt = `${MEDICAL_SYSTEM_INSTRUCTION}\n\nIMPORTANT LANGUAGE REQUIREMENT: Write ALL human-readable text values inside the JSON (summary, possibleCauses[].name, category, explanation, matchingSymptoms, matchingTriggers, redFlags, gpQuestions, lifestyleNotes, disclaimer) strictly in ${langMeta.englishName} (${langMeta.nativeName}). Keep all JSON property keys in English and keep "matchStrength" strictly as one of "High", "Moderate", or "Low".`;

  const personBlock = formatPersonPromptBlock(person);

  const userPrompt = [
    personBlock,
    officialDiagnoses.length > 0
      ? `Official Medical Diagnoses (GP & Specialists):\n${officialDiagnoses.slice(0, 20).join('\n')}`
      : '',
    medicationUsage.length > 0
      ? `Registered Medicine Usage (Active & Past):\n${medicationUsage.slice(0, 20).join('\n')}`
      : '',
    vaccinations.length > 0
      ? `Registered Vaccinations:\n${vaccinations.slice(0, 25).join('\n')}`
      : '',
    careVisits.length > 0
      ? `Recent Dental Care & Physiotherapy Treatments:\n${careVisits.slice(0, 20).join('\n')}`
      : '',
    exercises.length > 0
      ? `Recent Daily Exercise Sessions:\n${exercises.slice(0, 25).join('\n')}`
      : '',
    `Timeframe: ${timeframeLabel}`,
    customDescription
      ? `User's Additional Description:\n${customDescription}`
      : 'User Additional Description: None provided.',
    `Recorded Symptom Frequencies:\n${
      symptomSummaries.length > 0 ? JSON.stringify(symptomSummaries.slice(0, 20), null, 2) : 'None recorded yet.'
    }`,
    `Locally Computed Trigger Correlations:\n${
      correlations.length > 0
        ? JSON.stringify(
            correlations.slice(0, 12).map((c) => ({
              summary: c.summaryText,
              conditionalRate: c.conditionalRate,
              baselineRate: c.baselineRate,
              lift: c.lift,
              lagType: c.lagType,
            })),
            null,
            2
          )
        : 'Not enough consecutive days yet for statistical correlation.'
    }`,
    `Medication & Relief Effectiveness Recorded:\n${
      reliefEffectiveness.length > 0
        ? JSON.stringify(reliefEffectiveness.slice(0, 10), null, 2)
        : 'No relief or medication outcomes recorded yet.'
    }`,
    latestMeasurements.length > 0
      ? `Recent Vitals & Lab Measurements:\n${latestMeasurements.slice(0, 15).join('\n')}`
      : '',
    `Recent Daily Check-In Snapshots:\n${
      recentEntries.length > 0 ? JSON.stringify(recentEntries.slice(0, 20), null, 2) : 'None.'
    }`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const rawOutput = await callProviderRaw(connection, systemPrompt, userPrompt, 'json');
  if (!rawOutput) {
    throw new Error('The selected model returned an empty response. Please try again or pick another model.');
  }

  let structured;
  try {
    structured = parseAdvisoryJson(rawOutput);
  } catch {
    throw new Error(
      'The selected model did not return valid structured JSON. Try a stronger instruction-following model or run again.'
    );
  }

  return {
    id: `report_${Date.now()}`,
    personId: person?.id,
    createdAt: Date.now(),
    provider: preset.shortName,
    model: connection.model.trim(),
    timeframeLabel,
    customDescription,
    ...structured,
    followUps: [],
  };
}

export async function askAdvisorFollowUp(params: {
  connection: AdvisorConnectionInput;
  language?: LanguageCode;
  person?: AdvisorPersonContext | null;
  officialDiagnoses?: string[];
  medicationUsage?: string[];
  report: AdvisorReport;
  question: string;
}): Promise<{ answer: string; provider: string; model: string }> {
  const {
    connection,
    language = 'en',
    person,
    officialDiagnoses = [],
    medicationUsage = [],
    report,
    question,
  } = params;
  const preset = getProviderPreset(connection.provider);
  const langMeta = getLanguageOption(language);

  const followUpSystem = [
    'You are MyHealthPro Personal Health Advisor answering a follow-up question about an earlier symptom analysis.',
    'Stay strictly educational and non-diagnostic: never prescribe medications or give definitive diagnoses.',
    'Give a clear, concise, practical response (2–4 short paragraphs or concise bullet points in plain text) that helps the user prepare for a doctor visit.',
    'Remind them to seek urgent medical care if red-flag symptoms appear.',
    `IMPORTANT: Write your entire response strictly in ${langMeta.englishName} (${langMeta.nativeName}).`,
  ].join(' ');

  const priorTurns = (report.followUps ?? [])
    .slice(-4)
    .map((f) => `Q: ${f.question}\nA: ${f.answer}`)
    .join('\n\n');

  const personBlock = formatPersonPromptBlock(person);

  const prompt = [
    personBlock,
    officialDiagnoses.length > 0
      ? `Official Medical Diagnoses (GP & Specialists):\n${officialDiagnoses.slice(0, 20).join('\n')}`
      : '',
    medicationUsage.length > 0
      ? `Registered Medicine Usage (Active & Past):\n${medicationUsage.slice(0, 20).join('\n')}`
      : '',
    `Original Advisory Summary (${report.timeframeLabel}):\n${report.summary}`,
    `Possible Causes Mentioned:\n${report.possibleCauses
      .map((c) => `- ${c.name} (${c.matchStrength}): ${c.explanation}`)
      .join('\n')}`,
    priorTurns ? `Previous Follow-Up Q&A:\n${priorTurns}` : '',
    `New Follow-Up Question:\n${question.trim()}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const answer = await callProviderRaw(connection, followUpSystem, prompt, 'prose');
  return {
    answer: answer || 'No answer returned by the model. Please try again.',
    provider: preset.shortName,
    model: connection.model.trim(),
  };
}
