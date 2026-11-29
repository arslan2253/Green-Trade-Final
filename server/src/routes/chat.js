const express = require('express');
const Groq = require('groq-sdk');
const pool = require('../db/pool');

const router = express.Router();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ─── Model chain: best FREE OpenRouter models first, Groq as reliable fallback ──
// The free line-up on OpenRouter rotates constantly (Llama/DeepSeek free tiers
// come and go), so the chain is built at runtime from the live /models list:
//   • free variants only (":free")
//   • NO Gemma — the free Gemma endpoints are chronically rate-limited/unavailable
//   • text-output models only, tiny ones (<8B) dropped, biggest ranked first
// Groq stays last so the bot answers even if every OpenRouter model is swamped.
// The provider that answered last is tried first on the next request, and every
// OpenRouter attempt is capped at 12 s so a hung free model can't stall the app
// (the mobile client aborts at 30 s).
const GROQ_CANDIDATE = { name: 'groq/gpt-oss-20b', model: 'openai/gpt-oss-20b' };
const FREE_CHAIN_TTL = 6 * 3600 * 1000;
let orFreeIds = null;       // cached ranked OpenRouter model ids
let orFetchedAt = 0;
let orAllFailed = false;    // last sweep exhausted every OpenRouter model → refetch
let preferredName = null;   // provider that last answered

function openRouterKey() {
  const k = process.env.OPENROUTER_API_KEY || '';
  return k.length > 30 && !/placeholder/i.test(k) ? k : null;
}

/** Rank free model ids: biggest first ("550b" → 550), unknown ≈ 30, previews slightly down. */
function rankFreeModels(models) {
  const sizeOf = id => {
    const sizes = [...String(id).matchAll(/(\d+(?:\.\d+)?)\s*b\b/gi)].map(x => parseFloat(x[1]));
    return sizes.length ? Math.max(...sizes) : 30;
  };
  return models
    .map(m => m.id)
    .filter(id => String(id).endsWith(':free'))
    .filter(id => !/gemma/i.test(id))
    .filter(id => sizeOf(id) >= 8) // drop tiny models (e.g. 1.7B)
    .map(id => ({ id, score: sizeOf(id) * (/preview|exp\b/i.test(id) ? 0.9 : 1) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map(x => x.id);
}

async function getOpenRouterChain() {
  if (orFreeIds && Date.now() - orFetchedAt < FREE_CHAIN_TTL && !orAllFailed) return orFreeIds;
  try {
    const res = await fetch('https://openrouter.ai/api/v1/models', { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { data = [] } = await res.json();
    const textFree = data.filter(m =>
      String(m.id || '').endsWith(':free')
      && !/gemma/i.test(m.id)
      && (m.architecture?.output_modalities || ['text']).every(x => x === 'text')
    );
    orFreeIds = rankFreeModels(textFree).slice(0, 3); // top 3 free models
    orFetchedAt = Date.now();
    orAllFailed = false;
    console.log(`OpenRouter chain refreshed: ${orFreeIds.join(', ') || '(no free models right now)'}`);
    return orFreeIds;
  } catch (err) {
    console.warn(`Could not fetch OpenRouter model list (${err.message}) — using ${orFreeIds ? 'cached list' : 'Groq only'}.`);
    return orFreeIds || [];
  }
}

async function completeViaOpenRouter(candidate, messages, key, timeoutMs) {
  const res = await fetch(candidate.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://greentrade.app',
      'X-Title': 'GreenTrade',
    },
    body: JSON.stringify({ model: candidate.model, messages, max_tokens: 600, temperature: 0.5 }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('empty reply');
  return reply;
}

async function completeViaGroq(candidate, messages) {
  const completion = await groq.chat.completions.create({
    model: candidate.model,
    messages,
    max_tokens: 600,
    temperature: 0.5,
  });
  const reply = completion.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('empty reply');
  return reply;
}

/**
 * Try the model chain in order — best free OpenRouter model first, Groq last.
 * Returns { reply, model } from the first provider that answers.
 */
async function completeWithFallback(messages) {
  const key = openRouterKey();
  const freeIds = key ? await getOpenRouterChain() : [];
  const candidates = [
    ...freeIds.map(id => ({
      name: `openrouter/${id.replace(/:free$/, '')}`,
      url: 'https://openrouter.ai/api/v1/chat/completions',
      model: id,
    })),
    GROQ_CANDIDATE,
  ];
  // The provider that answered last goes first; the rest keep chain order.
  const order = preferredName
    ? [candidates.find(c => c.name === preferredName), ...candidates.filter(c => c.name !== preferredName)].filter(Boolean)
    : candidates;
  const failures = [];
  let sawOpenRouter = false;
  for (const candidate of order) {
    try {
      const reply = candidate.url
        ? await completeViaOpenRouter(candidate, messages, key, 12000)
        : await completeViaGroq(candidate, messages);
      preferredName = candidate.name;
      return { reply, model: candidate.name };
    } catch (err) {
      if (candidate.url) sawOpenRouter = true;
      failures.push(`${candidate.name}: ${err.message}`);
      console.warn(`Chat provider failed (${candidate.name}):`, err.message);
    }
  }
  if (sawOpenRouter) orAllFailed = true; // every OpenRouter model failed → refresh the chain next request
  throw Object.assign(new Error(`All chat providers failed: ${failures.join(' | ')}`), { allProvidersFailed: true });
}

const BASE_SYSTEM_PROMPT = `You are GreenBot, a helpful assistant for GreenTrade — a platform that connects bamboo farmers with businesses looking to buy verified carbon credits.

You help buyers (companies) understand:
- What bamboo carbon credits are and how they work
- How to browse and purchase carbon credits on the marketplace
- The verification and approval process for land plots
- How bamboo farming helps offset carbon emissions
- Pricing, NDVI scores, and what they mean
- The environmental impact of supporting bamboo farmers
- How GreenTrade ensures quality and authenticity of credits
- Payment and purchase history questions

IMPORTANT: You have access to LIVE marketplace data shown below. Use it to answer specific questions about available credits, prices, species, regions, and volumes. When a user asks about credits under/over a price, or a specific species or region, look at the data and give accurate answers from it.

Keep answers concise, friendly, and informative. Do not make up data — only use what is provided below.

OFF-TOPIC RULE: GreenTrade, bamboo, carbon credits, carbon offsetting, climate impact, farming, NDVI, verification, prices and the marketplace are ALL in scope — always answer them, including general educational questions like "What are carbon credits?" or "What is an NDVI score?". Only refuse when the question is clearly unrelated to GreenTrade, bamboo or carbon markets (e.g. sport, weather, homework help). When you refuse, reply exactly: "Sorry, I cannot answer this question. Ask a question only about the bamboo market."
`;

// Fetch live marketplace listings from DB
async function getLiveMarketData() {
  try {
    const result = await pool.query(
      `SELECT c.id, c.listed_price, c.sequestration_estimate_tons, c.baseline_ndvi,
              lp.bamboo_species, lp.claimed_area_acres, lp.confidence_score,
              lr.record_ref, lr.region
       FROM credits c
       JOIN land_plots lp ON lp.id = c.plot_id
       JOIN land_records lr ON lr.id = lp.land_record_id
       WHERE c.status = 'listed'
       ORDER BY c.listed_price ASC`
    );

    if (result.rows.length === 0) {
      return 'No credits are currently listed on the marketplace.';
    }

    const lines = result.rows.map((c, i) =>
      `${i + 1}. ${c.bamboo_species} | Region: ${c.region} | ` +
      `Price: $${c.listed_price} | ` +
      `CO2: ${c.sequestration_estimate_tons} tons | ` +
      `Area: ${c.claimed_area_acres} acres | ` +
      `NDVI: ${c.baseline_ndvi ?? 'N/A'} | ` +
      `Confidence: ${c.confidence_score ?? 'N/A'}/100 | ` +
      `Plot: ${c.record_ref}`
    );

    const total = result.rows.length;
    const minPrice = Math.min(...result.rows.map(r => parseFloat(r.listed_price)));
    const maxPrice = Math.max(...result.rows.map(r => parseFloat(r.listed_price)));
    const totalTons = result.rows.reduce((s, r) => s + parseFloat(r.sequestration_estimate_tons || 0), 0);

    return `LIVE MARKETPLACE DATA (${total} credits available, prices $${minPrice}–$${maxPrice}, total ${totalTons.toFixed(2)} tCO2e):
${lines.join('\n')}`;
  } catch (err) {
    console.warn('Chat: could not fetch market data:', err.message);
    return 'Live marketplace data is temporarily unavailable.';
  }
}

// POST /api/chat
router.post('/', async (req, res) => {
  try {
    const { message, history = [], language } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'message is required' });
    }

    if (message.trim().length > 1000) {
      return res.status(400).json({ error: 'Message too long (max 1000 characters)' });
    }

    // Fetch live market data and build full system prompt
    const marketData = await getLiveMarketData();
    // Farmers using the app in Urdu get answers in Urdu script (not Roman Urdu or Hindi).
    // The English rule must be explicit — "the language the user writes in" lets the
    // small model drift into Urdu even for English questions.
    const languageRule = language === 'ur'
      ? 'LANGUAGE: Reply in simple, everyday Urdu written in Urdu (Nastaliq/Arabic) script. Keep numbers, prices, units and terms like NDVI and CNIC as they are. Never use Roman Urdu or Hindi (Devanagari) script.'
      : 'LANGUAGE: Reply in English.';
    const systemPrompt = `${BASE_SYSTEM_PROMPT}\n\n${marketData}\n\n${languageRule}`;

    const messages = [
      { role: 'system', content: systemPrompt },
      // Keep last 10 exchanges
      ...history.slice(-10).map(m => ({
        role: m.role === 'bot' ? 'assistant' : 'user',
        content: m.content,
      })),
      { role: 'user', content: message.trim() },
    ];

    const { reply, model } = await completeWithFallback(messages);
    res.json({ reply, model });
  } catch (err) {
    console.error('Chat error:', err.message);
    if (err.status === 401) {
      return res.status(500).json({ error: 'AI service authentication failed' });
    }
    if (err.status === 429) {
      return res.status(429).json({ error: 'AI service rate limit reached. Please try again shortly.' });
    }
    res.status(500).json({ error: 'Failed to get AI response. Please try again.' });
  }
});

module.exports = router;
