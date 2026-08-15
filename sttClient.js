// Cloud speech-to-text. Only OpenAI Whisper for now — it's here mainly as a
// fallback for the browser's built-in Web Speech API (webkitSpeechRecognition
// in renderer.js), which needs a Google API key baked into the Chromium build
// to reach its cloud backend. Stock Electron doesn't ship one, so that path
// fails with a "network" error in a lot of environments — not a broken mic.
// This also lets the renderer pick a specific input device (it records via
// getUserMedia/MediaRecorder and sends the clip here), which the Web Speech
// API has no way to do at all.

async function transcribeWithOpenAI({ audioBase64, mimeType, settings, language }) {
  const apiKey = settings.sttOpenaiApiKey || settings.openaiApiKey;
  if (!apiKey) {
    throw new Error(
      'No OpenAI API key set. Enter one in the STT section of settings, or reuse the OpenAI key already entered for chat.'
    );
  }
  const buffer = Buffer.from(audioBase64, 'base64');
  const blob = new Blob([buffer], { type: mimeType || 'audio/webm' });
  const form = new FormData();
  form.append('file', blob, 'speech.webm');
  form.append('model', 'whisper-1');
  form.append('language', language || 'ko');

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Whisper STT error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return (data.text || '').trim();
}

async function transcribeAudio({ audioBase64, mimeType, settings, language }) {
  return transcribeWithOpenAI({ audioBase64, mimeType, settings, language });
}

module.exports = { transcribeAudio };
