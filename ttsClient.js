// Cloud text-to-speech providers. All return { audioBase64, mimeType } so the
// renderer can just play them via an <audio> element — no browser TTS voice
// quality limitations.

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

// Mirrors LANGUAGES in src/i18n.js (a browser global script, not requireable
// here) — used as fallbacks when settings.edgeVoice/googleTtsVoice are empty,
// and to derive Google TTS's required languageCode from the chosen voice.
const VOICE_DEFAULTS = {
  ko: { edge: 'ko-KR-SunHiNeural', googleLanguageCode: 'ko-KR', googleVoice: 'ko-KR-Neural2-A' },
  en: { edge: 'en-US-JennyNeural', googleLanguageCode: 'en-US', googleVoice: 'en-US-Neural2-C' },
  ja: { edge: 'ja-JP-NanamiNeural', googleLanguageCode: 'ja-JP', googleVoice: 'ja-JP-Neural2-B' },
  es: { edge: 'es-ES-ElviraNeural', googleLanguageCode: 'es-ES', googleVoice: 'es-ES-Neural2-A' },
  de: { edge: 'de-DE-KatjaNeural', googleLanguageCode: 'de-DE', googleVoice: 'de-DE-Neural2-A' },
  ru: { edge: 'ru-RU-SvetlanaNeural', googleLanguageCode: 'ru-RU', googleVoice: 'ru-RU-Wavenet-A' },
  fr: { edge: 'fr-FR-DeniseNeural', googleLanguageCode: 'fr-FR', googleVoice: 'fr-FR-Neural2-A' },
};

function voiceDefaultsFor(language) {
  return VOICE_DEFAULTS[language] || VOICE_DEFAULTS.ko;
}

// Google TTS voice names always start with their required languageCode
// (e.g. "es-ES-Neural2-A"), so it can be derived straight from the voice
// name itself — more reliable than trusting settings.language to still
// match if the user typed in a custom voice for a different locale.
function languageCodeFromVoiceName(voiceName, fallbackLanguage) {
  const match = /^([a-z]{2}-[A-Z]{2})-/.exec(voiceName || '');
  return match ? match[1] : voiceDefaultsFor(fallbackLanguage).googleLanguageCode;
}

function escapeForSsml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Free, no API key required — uses the same neural voices as Microsoft
// Edge's built-in "Read aloud" feature. This is an unofficial/reverse
// engineered endpoint (via the msedge-tts package), not an official
// Microsoft API, so it could stop working without notice.
async function callEdgeTTS({ text, settings }) {
  const voice = settings.edgeVoice || voiceDefaultsFor(settings.language).edge;
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(escapeForSsml(text));

  return new Promise((resolve, reject) => {
    const chunks = [];
    audioStream.on('data', (chunk) => chunks.push(chunk));
    audioStream.on('close', () => {
      tts.close();
      resolve({ audioBase64: Buffer.concat(chunks).toString('base64'), mimeType: 'audio/mpeg' });
    });
    audioStream.on('error', (err) => {
      tts.close();
      reject(err);
    });
  });
}

async function callElevenLabs({ text, settings }) {
  if (!settings.elevenlabsApiKey) {
    throw new Error('No ElevenLabs API key set. Enter one in settings.');
  }
  const voiceId = settings.elevenlabsVoiceId || '21m00Tcm4TlvDq8ikWAM'; // "Rachel" — multilingual default
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': settings.elevenlabsApiKey,
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`ElevenLabs error (${res.status}): ${errText}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return { audioBase64: buffer.toString('base64'), mimeType: 'audio/mpeg' };
}

async function callOpenAITTS({ text, settings }) {
  if (!settings.openaiTtsApiKey) {
    throw new Error('No OpenAI API key set. Enter one in settings.');
  }
  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.openaiTtsApiKey}`,
    },
    body: JSON.stringify({
      model: settings.openaiTtsModel || 'gpt-4o-mini-tts',
      voice: settings.openaiTtsVoice || 'alloy',
      input: text,
      response_format: 'mp3',
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI TTS error (${res.status}): ${errText}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return { audioBase64: buffer.toString('base64'), mimeType: 'audio/mpeg' };
}

// ---- Google Cloud TTS: two auth modes ----
// 'apikey'  — simple REST call with ?key=..., works when the GCP org allows API keys.
// 'adc'     — Application Default Credentials via a service-account JSON key
//             file (or GOOGLE_APPLICATION_CREDENTIALS / `gcloud auth
//             application-default login` if no file is given). Needed when
//             the org's policy disables API-key auth for the TTS API.

let cachedAdcClient = null;
let cachedAdcKeyPath;

function getAdcClient(keyFilePath) {
  const { TextToSpeechClient } = require('@google-cloud/text-to-speech');
  if (cachedAdcClient && cachedAdcKeyPath === keyFilePath) return cachedAdcClient;
  cachedAdcClient = new TextToSpeechClient(keyFilePath ? { keyFilename: keyFilePath } : {});
  cachedAdcKeyPath = keyFilePath;
  return cachedAdcClient;
}

async function callGoogleTTSWithAdc({ text, settings }) {
  let client;
  try {
    client = getAdcClient(settings.googleServiceAccountKeyPath || undefined);
  } catch (err) {
    throw new Error(
      `Failed to initialize the Google TTS client: ${err.message}. Have you re-run npm install?`
    );
  }
  const voiceName = settings.googleTtsVoice || voiceDefaultsFor(settings.language).googleVoice;
  try {
    const [response] = await client.synthesizeSpeech({
      input: { text },
      voice: { languageCode: languageCodeFromVoiceName(voiceName, settings.language), name: voiceName },
      audioConfig: { audioEncoding: 'MP3' },
    });
    const buffer = Buffer.isBuffer(response.audioContent)
      ? response.audioContent
      : Buffer.from(response.audioContent);
    return { audioBase64: buffer.toString('base64'), mimeType: 'audio/mpeg' };
  } catch (err) {
    throw new Error(
      `Google TTS (ADC) error: ${err.message} — check that the service account key file path is ` +
        `correct, or that GOOGLE_APPLICATION_CREDENTIALS or gcloud auth application-default login ` +
        `is set up.`
    );
  }
}

async function callGoogleTTSWithApiKey({ text, settings }) {
  if (!settings.googleTtsApiKey) {
    throw new Error('No Google TTS API key set. Enter one in settings.');
  }
  const voiceName = settings.googleTtsVoice || voiceDefaultsFor(settings.language).googleVoice;
  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${settings.googleTtsApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: {
          languageCode: languageCodeFromVoiceName(voiceName, settings.language),
          name: voiceName,
        },
        audioConfig: { audioEncoding: 'MP3' },
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google TTS error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return { audioBase64: data.audioContent, mimeType: 'audio/mpeg' };
}

async function callGoogleTTS({ text, settings }) {
  return settings.googleTtsAuthMode === 'adc'
    ? callGoogleTTSWithAdc({ text, settings })
    : callGoogleTTSWithApiKey({ text, settings });
}

// Diagnoses ADC discovery directly, so the settings panel can show exactly
// what Google's auth library finds (or doesn't) instead of leaving it a
// mystery. Same discovery order Google's client libraries use:
//   1. keyFilename passed in (our "서비스 계정 키 파일" field), else
//   2. GOOGLE_APPLICATION_CREDENTIALS env var, else
//   3. `gcloud auth application-default login` file, else
//   4. attached service account (metadata server — not applicable on desktop)
async function diagnoseAdc({ googleServiceAccountKeyPath }) {
  const { GoogleAuth } = require('google-auth-library');
  const auth = new GoogleAuth({
    keyFilename: googleServiceAccountKeyPath || undefined,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });

  const envVar = process.env.GOOGLE_APPLICATION_CREDENTIALS || null;

  let client;
  try {
    client = await auth.getClient();
  } catch (err) {
    return {
      ok: false,
      envVar,
      error: err.message,
    };
  }

  const projectId = await auth.getProjectId().catch((err) => `(check failed: ${err.message})`);
  const credentialType = client.constructor.name; // e.g. JWT (service account) / UserRefreshClient (gcloud login)
  const quotaProjectId = client.quotaProjectId || client._cachedProjectId || null;

  return { ok: true, envVar, projectId, credentialType, quotaProjectId };
}

async function synthesizeSpeech({ text, settings }) {
  switch (settings.ttsProvider) {
    case 'edge':
      return callEdgeTTS({ text, settings });
    case 'elevenlabs':
      return callElevenLabs({ text, settings });
    case 'openai':
      return callOpenAITTS({ text, settings });
    case 'google':
      return callGoogleTTS({ text, settings });
    case 'browser':
    default:
      return null; // signals the renderer to use window.speechSynthesis instead
  }
}

module.exports = { synthesizeSpeech, diagnoseAdc };
