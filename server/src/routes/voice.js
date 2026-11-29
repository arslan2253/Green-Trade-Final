const express = require('express');
const Groq = require('groq-sdk');
const { toFile } = require('groq-sdk');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Speech-to-text for farmers who'd rather speak than type (Urdu or English).
// Uses Whisper large-v3 on Groq — the same GROQ_API_KEY as the chatbot.

const MODEL = 'whisper-large-v3';
const MAX_AUDIO_BYTES = 6 * 1024 * 1024; // ~6 MB ≈ several minutes of AAC; the app caps recordings at 60 s
const EXT = {
  'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a', 'audio/mp4': 'm4a', 'audio/aac': 'm4a',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/webm': 'webm', 'audio/3gpp': '3gp',
};

// A short prompt in the target script steers Whisper toward Urdu (Nastaliq/Arabic
// script) rather than Hindi (Devanagari) for the same speech, and teaches it the
// app's vocabulary.
const PROMPTS = {
  ur: 'یہ گفتگو اردو میں ہے۔ بانس، کاربن کریڈٹ، زمین، کسان، شناختی کارڈ، تصدیق۔',
  en: 'GreenTrade, bamboo, carbon credits, CNIC, NDVI, plot, verification.',
};

function keyConfigured() {
  const k = process.env.GROQ_API_KEY || '';
  return k.length > 20 && !/placeholder/i.test(k);
}

// POST /api/voice/transcribe
// Body: { base64: string, mimeType: string, language?: 'ur' | 'en' }
// Returns: { text, language }
router.post('/transcribe', requireAuth, async (req, res) => {
  const { base64, mimeType, language } = req.body || {};
  if (!keyConfigured()) {
    return res.status(503).json({ error: "Voice input isn't set up on the server yet." });
  }
  if (!base64 || !mimeType || !EXT[mimeType]) {
    return res.status(400).json({ error: 'Send a recording as base64 with an audio mimeType (m4a, mp3, wav, webm or 3gp).' });
  }
  const lang = language === 'ur' ? 'ur' : 'en';

  let buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch {
    return res.status(400).json({ error: 'The recording could not be read.' });
  }
  if (buffer.length < 1000) return res.status(400).json({ error: 'The recording was too short. Hold the button and speak.' });
  if (buffer.length > MAX_AUDIO_BYTES) return res.status(413).json({ error: 'The recording is too long. Keep it under a minute.' });

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const file = await toFile(buffer, `voice.${EXT[mimeType]}`, { type: mimeType });
    const result = await groq.audio.transcriptions.create({
      file,
      model: MODEL,
      language: lang,
      prompt: PROMPTS[lang],
      response_format: 'json',
      temperature: 0,
    });
    const text = String(result?.text || '').trim();
    if (!text) return res.status(422).json({ error: "We couldn't hear any words. Try again a little closer to the phone." });
    res.json({ text, language: lang });
  } catch (err) {
    console.error('Voice transcription error:', err?.status || '', err?.message);
    const status = err?.status === 429 ? 429 : 502;
    res.status(status).json({
      error: status === 429 ? 'Voice input is busy right now. Please try again in a minute.' : 'Voice input failed. Please try again or type instead.',
    });
  }
});

module.exports = router;
