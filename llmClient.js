const VALID_EMOTIONS = ['happy', 'calm', 'thinking', 'excited', 'sad', 'sleepy'];

// English name to drop into the "respond in ..." instruction below — kept
// separate from src/i18n.js's native-script LANGUAGES.name (used for the UI
// language picker), since an instruction to an LLM is clearer in English
// regardless of which language it's asking for.
const LANGUAGE_NAMES = {
  ko: 'Korean', en: 'English', ja: 'Japanese', es: 'Spanish', de: 'German', ru: 'Russian', fr: 'French',
};

// All of the meta-instructions below (format contract, teacher-mode note,
// idle/teacher nudge prompts) are deliberately written in English regardless
// of the user's chosen language — they're never shown to the user, and
// keeping them in one language avoids maintaining seven near-duplicate
// instruction sets. Only the persona text and the model's actual reply are
// in the user's language.
function buildSystemPrompt(persona, hasScreenshot, language) {
  const languageName = LANGUAGE_NAMES[language] || LANGUAGE_NAMES.ko;

  const teacherNote = hasScreenshot
    ? `

--- Teacher mode ---
A screenshot of the user's current screen is attached to this message. If the
user asks for an explanation of something on screen, explain it kindly and
clearly. If there's a noticeable typo, error, or mistake visible, gently
point it out. If their message has nothing to do with the screen, just
respond naturally as usual.`
    : '';

  return `${persona}${teacherNote}

--- Response language ---
Always respond in ${languageName}, regardless of what language the persona
description above happens to be written in.

--- Response format rules ---
Respond with ONLY the following JSON format, nothing else — no explanations, no markdown code fences.
{"text": "the actual line to show the user, in ${languageName}", "emotion": "one of happy|calm|thinking|excited|sad|sleepy"}

Pick whichever emotion best matches the mood of your line right now. Do not
put literal curly braces or field names like {emotion} inside the "text"
value — that placeholder notation is only for this instruction, never for
your actual reply. Do not use emoji in "text" either — the character's mood
is already conveyed through "emotion" and the art it picks, so emoji in the
text would be redundant.`;
}

// Attaches a screenshot to only the last message (the current turn) so
// history entries from earlier turns stay plain text — otherwise every
// re-send of the conversation would re-upload every past screenshot too.
function attachImage(messages, screenshot, buildContent) {
  if (!screenshot || messages.length === 0) return messages;
  const last = messages[messages.length - 1];
  return [...messages.slice(0, -1), { ...last, content: buildContent(last.content, screenshot) }];
}

// Belt-and-suspenders on top of the system prompt telling the model not to
// do either of these — prompt compliance isn't 100% reliable, and both have
// shown up in practice: a stray "{emotion}"-style fragment echoed into the
// "text" value itself (not just around the outer JSON envelope, which the
// rest of safeParseModelJson already handles), and emoji despite being told
// the mood is already conveyed by the "emotion" field.
function stripStrayArtifacts(text) {
  return text
    .replace(/\{[^{}]*\}/g, '')
    .replace(/\p{Extended_Pictographic}️?/gu, '')
    // Collapse leftover double-spacing from removed content, but don't touch
    // single spaces around punctuation — French uses a space before
    // !/?/:/; as correct typography, not an artifact to clean up.
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function parsedToResult(parsed, fallbackText) {
  const emotion = VALID_EMOTIONS.includes(parsed.emotion) ? parsed.emotion : 'calm';
  return { text: stripStrayArtifacts(String(parsed.text ?? fallbackText)), emotion };
}

function safeParseModelJson(raw) {
  // Models sometimes wrap JSON in code fences or add stray whitespace — strip defensively.
  const cleaned = raw.replace(/```json|```/g, '').trim();

  // Fast path: the model followed instructions and replied with JSON only.
  try {
    return parsedToResult(JSON.parse(cleaned), cleaned);
  } catch {
    // fall through
  }

  // Some models echo the spoken line first and then append the JSON object
  // anyway, despite being told to respond with JSON only — pull just the
  // object out and parse that, instead of showing/reading the raw mix of
  // sentence + literal braces to the user. If that object turns out to be
  // missing "text" too (e.g. the model only tacked on {"emotion":"..."}),
  // fall back to the sentence with the JSON blob stripped out — not the
  // whole raw string, which would still have the leftover braces in it.
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const withoutJson = cleaned.replace(match[0], '').trim();
      return parsedToResult(JSON.parse(match[0]), withoutJson || cleaned);
    } catch {
      // fall through
    }
  }

  // Model didn't follow the JSON contract at all — at least strip any
  // dangling JSON-looking tail so the shown/spoken text stays clean.
  const withoutJsonTail = cleaned.replace(/\{[\s\S]*\}/, '').trim();
  return { text: stripStrayArtifacts(withoutJsonTail || cleaned), emotion: 'calm' };
}

async function callAnthropic({ settings, systemPrompt, messages, screenshot }) {
  if (!settings.anthropicApiKey) {
    throw new Error('No Anthropic API key set. Enter one in the settings panel.');
  }
  const finalMessages = attachImage(messages, screenshot, (text, s) => [
    { type: 'image', source: { type: 'base64', media_type: s.mimeType, data: s.base64 } },
    { type: 'text', text: text || '(feel free to comment on what you see on screen)' },
  ]);
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': settings.anthropicApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: settings.anthropicModel || 'claude-sonnet-4-6',
      max_tokens: 500,
      system: systemPrompt,
      messages: finalMessages,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const textBlock = (data.content || []).find((b) => b.type === 'text');
  return textBlock ? textBlock.text : '';
}

// Works with OpenAI itself, and any OpenAI-compatible endpoint (OpenRouter,
// Groq, Together, DeepSeek, Perplexity, Mistral, a local llama.cpp server,
// etc.) — just point openaiBaseUrl at that provider's API root.
async function callOpenAICompatible({ settings, systemPrompt, messages, screenshot }) {
  if (!settings.openaiApiKey) {
    throw new Error('No API key set. Enter one in the settings panel.');
  }
  const finalMessages = attachImage(messages, screenshot, (text, s) => [
    { type: 'text', text: text || '(feel free to comment on what you see on screen)' },
    { type: 'image_url', image_url: { url: `data:${s.mimeType};base64,${s.base64}` } },
  ]);
  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, ...finalMessages],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callGoogle({ settings, systemPrompt, messages, screenshot }) {
  if (!settings.googleApiKey) {
    throw new Error('No Google API key set. Enter one in the settings panel.');
  }
  const model = settings.googleModel || 'gemini-1.5-flash';
  const contents = messages.map((m, idx) => {
    const role = m.role === 'assistant' ? 'model' : 'user';
    if (idx === messages.length - 1 && screenshot) {
      return {
        role,
        parts: [
          { inlineData: { mimeType: screenshot.mimeType, data: screenshot.base64 } },
          { text: m.content || '(feel free to comment on what you see on screen)' },
        ],
      };
    }
    return { role, parts: [{ text: m.content }] };
  });
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${settings.googleApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google API error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('');
}

async function callOllama({ settings, systemPrompt, messages, screenshot }) {
  const baseUrl = settings.ollamaBaseUrl || 'http://localhost:11434';
  const finalMessages = messages.map((m, idx) =>
    idx === messages.length - 1 && screenshot
      ? { role: m.role, content: m.content || '(feel free to comment on what you see on screen)', images: [screenshot.base64] }
      : m
  );
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.ollamaModel || 'llama3.1',
      stream: false,
      messages: [{ role: 'system', content: systemPrompt }, ...finalMessages],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama error (${res.status}): ${errText}. Check that Ollama is running.`);
  }
  const data = await res.json();
  return data.message?.content || '';
}

async function chatWithLLM({ settings, history, isIdleNudge, isTeacherNudge, screenshot }) {
  const systemPrompt = buildSystemPrompt(settings.systemPrompt, !!screenshot, settings.language);

  // Anthropic/Ollama chat APIs both expect alternating user/assistant turns without extra fields.
  const messages = history.map((m) => ({ role: m.role, content: m.content }));

  if (isIdleNudge) {
    messages.push({
      role: 'user',
      content:
        '[system: The user has been away from the computer for a while. As the character, reach out first, naturally. Keep it short, warm, and not intrusive.]',
    });
  } else if (isTeacherNudge) {
    messages.push({
      role: 'user',
      content:
        '[system: You are currently looking at the user\'s screen together with them. Comment briefly and naturally on what\'s visible. If there\'s a noticeable mistake or error, point it out kindly; otherwise react lightly to what they\'re doing or offer some encouragement. Keep it short.]',
    });
  }

  const rawText = await callProvider(settings.provider, { settings, systemPrompt, messages, screenshot });

  return safeParseModelJson(rawText);
}

function callProvider(provider, args) {
  switch (provider) {
    case 'ollama':
      return callOllama(args);
    case 'openai':
      return callOpenAICompatible(args);
    case 'google':
      return callGoogle(args);
    case 'anthropic':
    default:
      return callAnthropic(args);
  }
}

module.exports = { chatWithLLM };
