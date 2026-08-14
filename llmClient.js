const VALID_EMOTIONS = ['happy', 'calm', 'thinking', 'excited', 'sad', 'sleepy'];

function buildSystemPrompt(persona) {
  return `${persona}

--- 응답 형식 규칙 ---
반드시 아래 JSON 형식 "하나만" 응답해. 그 외의 텍스트(설명, 마크다운 코드블록 등)는 절대 포함하지 마.
{"text": "실제로 사용자에게 보여줄 대사", "emotion": "happy|calm|thinking|excited|sad|sleepy 중 하나"}

emotion은 지금 네 대사의 감정 상태를 가장 잘 나타내는 값으로 골라.`;
}

function safeParseModelJson(raw) {
  // Models sometimes wrap JSON in code fences or add stray whitespace — strip defensively.
  const cleaned = raw.replace(/```json|```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    const emotion = VALID_EMOTIONS.includes(parsed.emotion) ? parsed.emotion : 'calm';
    return { text: String(parsed.text ?? cleaned), emotion };
  } catch {
    // Model didn't follow the JSON contract — fall back to showing raw text calmly.
    return { text: cleaned, emotion: 'calm' };
  }
}

async function callAnthropic({ settings, systemPrompt, messages }) {
  if (!settings.anthropicApiKey) {
    throw new Error('Anthropic API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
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
      messages,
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
async function callOpenAICompatible({ settings, systemPrompt, messages }) {
  if (!settings.openaiApiKey) {
    throw new Error('API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
  const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.openaiApiKey}`,
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API 오류 (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

async function callGoogle({ settings, systemPrompt, messages }) {
  if (!settings.googleApiKey) {
    throw new Error('Google API 키가 설정되지 않았어요. 설정 패널에서 입력해주세요.');
  }
  const model = settings.googleModel || 'gemini-1.5-flash';
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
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

async function callOllama({ settings, systemPrompt, messages }) {
  const baseUrl = settings.ollamaBaseUrl || 'http://localhost:11434';
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.ollamaModel || 'llama3.1',
      stream: false,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Ollama 오류 (${res.status}): ${errText}. Ollama가 실행 중인지 확인해주세요.`);
  }
  const data = await res.json();
  return data.message?.content || '';
}

async function chatWithLLM({ settings, history, isIdleNudge }) {
  const systemPrompt = buildSystemPrompt(settings.systemPrompt);

  // Anthropic/Ollama chat APIs both expect alternating user/assistant turns without extra fields.
  const messages = history.map((m) => ({ role: m.role, content: m.content }));

  if (isIdleNudge) {
    messages.push({
      role: 'user',
      content:
        '[system: 사용자가 한동안 컴퓨터 앞에서 아무 활동도 하지 않고 있어요. 캐릭터로서 자연스럽게 먼저 말을 걸어주세요. 부담스럽지 않게 짧고 다정하게.]',
    });
  }

  const rawText = await callProvider(settings.provider, { settings, systemPrompt, messages });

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
