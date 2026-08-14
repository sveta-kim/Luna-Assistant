const VALID_EMOTIONS = ['happy', 'calm', 'thinking', 'excited', 'sad', 'sleepy'];

function buildSystemPrompt(persona, hasScreenshot) {
  const teacherNote = hasScreenshot
    ? `

--- 선생님 모드 ---
이번 메시지에는 사용자의 현재 화면 스크린샷이 함께 첨부되어 있어. 사용자가 화면 속
내용에 대한 설명을 요청하면 친절하고 알기 쉽게 설명해주고, 화면에서 눈에 띄는 오타나
오류, 실수가 있으면 다정하게 바로잡아줘. 화면과 무관한 이야기면 평소처럼 자연스럽게
답해.`
    : '';

  return `${persona}${teacherNote}

--- 응답 형식 규칙 ---
반드시 아래 JSON 형식 "하나만" 응답해. 그 외의 텍스트(설명, 마크다운 코드블록 등)는 절대 포함하지 마.
{"text": "실제로 사용자에게 보여줄 대사", "emotion": "happy|calm|thinking|excited|sad|sleepy 중 하나"}

emotion은 지금 네 대사의 감정 상태를 가장 잘 나타내는 값으로 골라.`;
}

// Attaches a screenshot to only the last message (the current turn) so
// history entries from earlier turns stay plain text — otherwise every
// re-send of the conversation would re-upload every past screenshot too.
function attachImage(messages, screenshot, buildContent) {
  if (!screenshot || messages.length === 0) return messages;
  const last = messages[messages.length - 1];
  return [...messages.slice(0, -1), { ...last, content: buildContent(last.content, screenshot) }];
}

function parsedToResult(parsed, fallbackText) {
  const emotion = VALID_EMOTIONS.includes(parsed.emotion) ? parsed.emotion : 'calm';
  return { text: String(parsed.text ?? fallbackText), emotion };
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
  return { text: withoutJsonTail || cleaned, emotion: 'calm' };
}

async function callAnthropic({ settings, systemPrompt, messages, screenshot }) {
  if (!settings.anthropicApiKey) {
    throw new Error('Anthropic API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
  const finalMessages = attachImage(messages, screenshot, (text, s) => [
    { type: 'image', source: { type: 'base64', media_type: s.mimeType, data: s.base64 } },
    { type: 'text', text: text || '(화면을 보고 편하게 이야기해줘)' },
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
    throw new Error(`Anthropic API 오류 (${res.status}): ${errText}`);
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
    throw new Error('API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
  const finalMessages = attachImage(messages, screenshot, (text, s) => [
    { type: 'text', text: text || '(화면을 보고 편하게 이야기해줘)' },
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
    throw new Error(`API 오류 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callGoogle({ settings, systemPrompt, messages, screenshot }) {
  if (!settings.googleApiKey) {
    throw new Error('Google API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
  const model = settings.googleModel || 'gemini-1.5-flash';
  const contents = messages.map((m, idx) => {
    const role = m.role === 'assistant' ? 'model' : 'user';
    if (idx === messages.length - 1 && screenshot) {
      return {
        role,
        parts: [
          { inlineData: { mimeType: screenshot.mimeType, data: screenshot.base64 } },
          { text: m.content || '(화면을 보고 편하게 이야기해줘)' },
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
    throw new Error(`Google API 오류 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('');
}

async function callOllama({ settings, systemPrompt, messages, screenshot }) {
  const baseUrl = settings.ollamaBaseUrl || 'http://localhost:11434';
  const finalMessages = messages.map((m, idx) =>
    idx === messages.length - 1 && screenshot
      ? { role: m.role, content: m.content || '(화면을 보고 편하게 이야기해줘)', images: [screenshot.base64] }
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
    throw new Error(`Ollama 오류 (${res.status}): ${errText}. Ollama가 실행 중인지 확인해주세요.`);
  }
  const data = await res.json();
  return data.message?.content || '';
}

async function chatWithLLM({ settings, history, isIdleNudge, isTeacherNudge, screenshot }) {
  const systemPrompt = buildSystemPrompt(settings.systemPrompt, !!screenshot);

  // Anthropic/Ollama chat APIs both expect alternating user/assistant turns without extra fields.
  const messages = history.map((m) => ({ role: m.role, content: m.content }));

  if (isIdleNudge) {
    messages.push({
      role: 'user',
      content:
        '[system: 사용자가 한동안 컴퓨터 앞에서 아무 활동도 하지 않고 있어요. 캐릭터로서 자연스럽게 먼저 말을 걸어주세요. 부담스럽지 않게 짧고 다정하게.]',
    });
  } else if (isTeacherNudge) {
    messages.push({
      role: 'user',
      content:
        '[system: 지금 사용자의 화면을 함께 보고 있어요. 화면에 있는 내용을 자연스럽게 참고해서 짧게 코멘트해주세요. 눈에 띄는 실수나 틀린 부분이 있으면 다정하게 짚어주고, 딱히 없으면 지금 하고 있는 일에 대해 가볍게 반응하거나 응원해주세요. 너무 길게 말하지 마세요.]',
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
