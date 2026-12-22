import { getLang } from './languages.js';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const MYMEMORY_API = 'https://api.mymemory.translated.net/get';
const EXACT_TRANSLATIONS = {
  'main ghar ja raha hun': 'I am going home.',
  'main ghar ja raha hoon': 'I am going home.',
  'main bahar ja raha hun': 'I am going outside.',
  'main bahar ja raha hoon': 'I am going outside.',
  'mujhe nahi khaana': "I don't want to eat.",
  'mujhe nahi khana': "I don't want to eat.",
  'aap kaise ho': 'How are you?',
  'aap kaise hain': 'How are you?',
  'haan main galat': 'Yes, I am wrong.',
  'han main galat': 'Yes, I am wrong.',
};
const ROMAN_HINDI_WORDS = new Set([
  'main', 'ghar', 'bahar', 'ja', 'raha', 'rahi', 'hun', 'hoon', 'mujhe',
  'nahi', 'khaana', 'khana', 'aap', 'kaise', 'haan', 'han', 'galat', 'kya', 'hai', 'hain',
]);

function isRomanHindi(text) {
  const words = text.toLowerCase().split(/\s+/);
  return words.filter(word => ROMAN_HINDI_WORDS.has(word)).length >= 2;
}

async function translateWithFallback({ text, sourceLang, targetLang }) {
  const normalized = text.toLowerCase().trim().replace(/\s+/g, ' ');
  const detectedLang = sourceLang === 'auto' && isRomanHindi(normalized) ? 'hi' : sourceLang;
  const exactTranslation = targetLang === 'en' && EXACT_TRANSLATIONS[normalized];

  if (exactTranslation) {
    return {
      translated_text: exactTranslation,
      detected_language: detectedLang === 'auto' ? 'hi' : detectedLang,
      detected_language_name: getLang(detectedLang === 'auto' ? 'hi' : detectedLang).name,
      source_lang: sourceLang,
      target_lang: targetLang,
      character_count: text.length,
    };
  }

  const params = new URLSearchParams({
    q: text,
    langpair: `${detectedLang === 'auto' ? 'autodetect' : detectedLang}|${targetLang}`,
  });
  const response = await fetch(`${MYMEMORY_API}?${params}`);
  if (!response.ok) throw new Error('Fallback translation service is unavailable');

  const data = await response.json();
  const translatedText = data.responseData?.translatedText?.trim();
  if (data.responseStatus !== 200 || !translatedText) {
    throw new Error(data.responseDetails || 'Fallback translation failed');
  }

  const detectedLanguage = detectedLang === 'auto'
    ? (data.responseData.detectedLanguage || 'en')
    : detectedLang;

  return {
    translated_text: translatedText,
    detected_language: detectedLanguage,
    detected_language_name: getLang(detectedLanguage).name,
    source_lang: sourceLang,
    target_lang: targetLang,
    character_count: text.length,
  };
}

export async function translateText({ text, sourceLang, targetLang }) {
  try {
    const res = await fetch(`${API_BASE}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        source_lang: sourceLang,
        target_lang: targetLang,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || `Translation API returned ${res.status}`);
    }
    return await res.json();
  } catch (backendError) {
    try {
      return await translateWithFallback({ text, sourceLang, targetLang });
    } catch (fallbackError) {
      throw new Error(`Translation unavailable: ${fallbackError.message || backendError.message}`);
    }
  }
}

export async function detectLanguage(text) {
  const res = await fetch(`${API_BASE}/detect`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error('Detection failed');
  return res.json();
}
