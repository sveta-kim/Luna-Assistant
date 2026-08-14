const MOOD_LABELS = {
  calm: '평온', happy: '기쁨', excited: '신남',
  thinking: '생각 중', sad: '속상', sleepy: '졸림', listening: '듣는 중',
};

// Filenames under assets/character/. Drop in your own art using these exact
// names (any size, PNG/SVG with transparent background recommended) and it
// swaps in automatically — no code changes needed.
const MOOD_IMAGES = {
  calm: '../assets/character/calm.png',
  happy: '../assets/character/happy.png',
  excited: '../assets/character/excited.png',
  thinking: '../assets/character/thinking.png',
  sad: '../assets/character/sad.png',
  sleepy: '../assets/character/sleepy.png',
  listening: '../assets/character/listening.png',
};
const TALKING_IMAGE = '../assets/character/talking.png';

const el = {
  app: document.getElementById('app'),
  character: document.getElementById('character'),
  characterImg: document.getElementById('characterImg'),
  bubble: document.getElementById('bubble'),
  bubbleText: document.getElementById('bubbleText'),
  historyBtn: document.getElementById('historyBtn'),
  historyModal: document.getElementById('historyModal'),
  historyList: document.getElementById('historyList'),
  clearHistoryBtn: document.getElementById('clearHistoryBtn'),
  closeHistoryBtn: document.getElementById('closeHistoryBtn'),
  liveTranscript: document.getElementById('liveTranscript'),
  inputRow: document.getElementById('inputRow'),
  textInput: document.getElementById('textInput'),
  micBtn: document.getElementById('micBtn'),
  keyboardBtn: document.getElementById('keyboardBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsModal: document.getElementById('settingsModal'),
  personaInput: document.getElementById('personaInput'),
  providerInput: document.getElementById('providerInput'),
  anthropicFields: document.getElementById('anthropicFields'),
  openaiFields: document.getElementById('openaiFields'),
  googleFields: document.getElementById('googleFields'),
  ollamaFields: document.getElementById('ollamaFields'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  anthropicModelInput: document.getElementById('anthropicModelInput'),
  openaiApiKeyInput: document.getElementById('openaiApiKeyInput'),
  openaiBaseUrlInput: document.getElementById('openaiBaseUrlInput'),
  openaiModelInput: document.getElementById('openaiModelInput'),
  googleApiKeyInput: document.getElementById('googleApiKeyInput'),
  googleModelInput: document.getElementById('googleModelInput'),
  ollamaUrlInput: document.getElementById('ollamaUrlInput'),
  ollamaModelInput: document.getElementById('ollamaModelInput'),
  voiceEnabledInput: document.getElementById('voiceEnabledInput'),
  ttsProviderInput: document.getElementById('ttsProviderInput'),
  ttsTestBtn: document.getElementById('ttsTestBtn'),
  ttsTestStatus: document.getElementById('ttsTestStatus'),
  edgeFields: document.getElementById('edgeFields'),
  edgeVoiceInput: document.getElementById('edgeVoiceInput'),
  elevenlabsFields: document.getElementById('elevenlabsFields'),
  elevenlabsApiKeyInput: document.getElementById('elevenlabsApiKeyInput'),
  elevenlabsVoiceIdInput: document.getElementById('elevenlabsVoiceIdInput'),
  openaiTtsFields: document.getElementById('openaiTtsFields'),
  openaiTtsApiKeyInput: document.getElementById('openaiTtsApiKeyInput'),
  openaiTtsVoiceInput: document.getElementById('openaiTtsVoiceInput'),
  googleTtsFields: document.getElementById('googleTtsFields'),
  googleTtsAuthModeInput: document.getElementById('googleTtsAuthModeInput'),
  googleTtsApiKeyGroup: document.getElementById('googleTtsApiKeyGroup'),
  googleTtsAdcGroup: document.getElementById('googleTtsAdcGroup'),
  googleServiceAccountPathInput: document.getElementById('googleServiceAccountPathInput'),
  pickServiceAccountBtn: document.getElementById('pickServiceAccountBtn'),
  adcDiagnoseBtn: document.getElementById('adcDiagnoseBtn'),
  adcDiagnoseResult: document.getElementById('adcDiagnoseResult'),
  googleTtsApiKeyInput: document.getElementById('googleTtsApiKeyInput'),
  googleTtsVoiceInput: document.getElementById('googleTtsVoiceInput'),
  voiceRateInput: document.getElementById('voiceRateInput'),
  voiceVolumeInput: document.getElementById('voiceVolumeInput'),
  voiceVolumeValueLabel: document.getElementById('voiceVolumeValueLabel'),
  sttEnabledInput: document.getElementById('sttEnabledInput'),
  characterScaleInput: document.getElementById('characterScaleInput'),
  sizeValueLabel: document.getElementById('sizeValueLabel'),
  idleMinutesInput: document.getElementById('idleMinutesInput'),
  teacherModeEnabledInput: document.getElementById('teacherModeEnabledInput'),
  teacherModeGroup: document.getElementById('teacherModeGroup'),
  teacherModeProactiveInput: document.getElementById('teacherModeProactiveInput'),
  teacherIntervalGroup: document.getElementById('teacherIntervalGroup'),
  teacherModeIntervalInput: document.getElementById('teacherModeIntervalInput'),
  autoStartInput: document.getElementById('autoStartInput'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
};

let history = [];
let settings = null;
let bubbleTimer = null;
let recognition = null;
let isRecording = false;
let koreanVoice = null;

// ---------------- click-through outside real UI, + manual window dragging ----------------
// The window itself covers a 300x260 rectangle, but most of it is visually
// empty/transparent. We keep it fully click-through by default and only
// "arm" it (capture the mouse) while the cursor is over something actually
// rendered — character, bubble, controls, input, or the settings modal —
// so the desktop/other windows underneath stay clickable everywhere else.
//
// Dragging the character is done manually (not via -webkit-app-region:drag)
// because that CSS-based OS drag doesn't work reliably while the window is
// being toggled in and out of click-through mode.
let mouseCaptured = false;
function setMouseCaptured(captured) {
  if (captured === mouseCaptured) return;
  mouseCaptured = captured;
  window.luna.setIgnoreMouse(!captured);
}

let isDragging = false;
let dragMoved = false;
let dragStartScreen = { x: 0, y: 0 };
let dragWinStart = { x: 0, y: 0 };

function updateHoverCapture(clientX, clientY) {
  const target = document.elementFromPoint(clientX, clientY);
  const isRealUI = !!target && target !== document.body && target !== document.documentElement;
  setMouseCaptured(isRealUI);
}

el.character.addEventListener('mousedown', async (e) => {
  if (e.button !== 0) return; // left button only
  e.preventDefault();
  isDragging = true;
  dragMoved = false;
  dragStartScreen = { x: e.screenX, y: e.screenY };
  setMouseCaptured(true);
  dragWinStart = await window.luna.getWindowPosition().then(([x, y]) => ({ x, y }));
});

document.addEventListener('mousemove', (e) => {
  if (isDragging) {
    const dx = e.screenX - dragStartScreen.x;
    const dy = e.screenY - dragStartScreen.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragMoved = true;
    window.luna.moveWindowTo(dragWinStart.x + dx, dragWinStart.y + dy);
    return;
  }
  updateHoverCapture(e.clientX, e.clientY);
});

document.addEventListener('mouseup', (e) => {
  if (isDragging) {
    isDragging = false;
    updateHoverCapture(e.clientX, e.clientY);
  }
});

document.addEventListener('mouseleave', () => setMouseCaptured(false));

// ---------------- mood / character art ----------------

let currentMoodImage = MOOD_IMAGES.calm;
let hasFallenBack = false;

// If a mood image is missing/broken, fall back to calm.png once instead of
// leaving a broken-image icon floating on the desktop.
el.characterImg.addEventListener('error', () => {
  if (hasFallenBack) return;
  hasFallenBack = true;
  el.characterImg.src = MOOD_IMAGES.calm;
});

function setMood(mood) {
  const safe = MOOD_LABELS[mood] ? mood : 'calm';
  hasFallenBack = false;
  const talking = el.character.classList.contains('talking');
  el.character.className = `mood-${safe}${talking ? ' talking' : ''}`;
  currentMoodImage = MOOD_IMAGES[safe];
  if (!talking) el.characterImg.src = currentMoodImage;
}

// ---------------- speech bubble ----------------

function showBubble(text, { autoHideMs } = {}) {
  clearTimeout(bubbleTimer);
  hideInputRow();
  hideLiveTranscript();
  el.bubbleText.textContent = text;
  el.bubble.classList.remove('hidden');
  // If autoHideMs is given (used when voice is on), it's just a generous
  // safety net in case speech never fires an end/error event at all — the
  // real close timing comes from scheduleBubbleHideAfterSpeech below, once
  // speech actually finishes. Previously this was capped at 10s regardless
  // of voice, which cut the bubble off mid-sentence on longer replies.
  const fallback = autoHideMs ?? Math.min(20000, Math.max(6000, text.length * 180));
  bubbleTimer = setTimeout(hideBubble, fallback);
}

function hideBubble() {
  el.bubble.classList.add('hidden');
  clearTimeout(bubbleTimer);
}

// Called once speech (cloud audio or browser TTS) actually finishes, so the
// bubble stays up for the full read instead of an estimated duration.
function scheduleBubbleHideAfterSpeech() {
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(hideBubble, 2000);
}

el.bubble.addEventListener('click', () => {
  hideBubble();
  window.speechSynthesis.cancel();
  if (currentAudio) currentAudio.pause();
  stopTalkingAnimation();
});

// ---------------- live transcript ----------------

function showLiveTranscript(text) {
  hideBubble();
  el.liveTranscript.textContent = text || '듣고 있어요…';
  el.liveTranscript.classList.remove('hidden');
}
function hideLiveTranscript() {
  el.liveTranscript.classList.add('hidden');
}

// ---------------- inline text input ----------------

function showInputRow() {
  hideBubble();
  el.inputRow.classList.remove('hidden');
  el.textInput.focus();
}
function hideInputRow() {
  el.inputRow.classList.add('hidden');
}

el.keyboardBtn.addEventListener('click', () => {
  if (el.inputRow.classList.contains('hidden')) showInputRow();
  else hideInputRow();
});

el.textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') hideInputRow();
});

el.inputRow.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = el.textInput.value.trim();
  if (!text) return;
  el.textInput.value = '';
  hideInputRow();
  await sendUserMessage(text);
});

// ---------------- conversation history ----------------

function formatTimestamp(ts) {
  try {
    return new Date(ts).toLocaleString('ko-KR', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '';
  }
}

async function openHistoryPanel() {
  el.historyList.innerHTML = '<p class="history-empty">불러오는 중…</p>';
  el.historyModal.classList.remove('hidden');
  const entries = await window.luna.getHistory();
  renderHistory(entries);
}

function renderHistory(entries) {
  el.historyList.innerHTML = '';
  if (!entries || entries.length === 0) {
    el.historyList.innerHTML = '<p class="history-empty">아직 대화 이력이 없어요.</p>';
    return;
  }
  for (const entry of entries) {
    const div = document.createElement('div');
    div.className = `history-entry ${entry.role === 'user' ? 'user' : 'assistant'}`;
    const textSpan = document.createElement('span');
    textSpan.textContent = entry.content;
    div.appendChild(textSpan);
    if (entry.ts) {
      const time = document.createElement('span');
      time.className = 'history-timestamp';
      time.textContent = formatTimestamp(entry.ts);
      div.appendChild(time);
    }
    el.historyList.appendChild(div);
  }
  el.historyList.scrollTop = el.historyList.scrollHeight;
}

el.historyBtn.addEventListener('click', openHistoryPanel);
el.closeHistoryBtn.addEventListener('click', () => el.historyModal.classList.add('hidden'));
el.clearHistoryBtn.addEventListener('click', async () => {
  const cleared = await window.luna.clearHistory();
  renderHistory(cleared);
});

// ---------------- text-to-speech ----------------

function loadKoreanVoice() {
  const voices = window.speechSynthesis.getVoices();
  koreanVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ko')) || null;
}
window.speechSynthesis.onvoiceschanged = loadKoreanVoice;
loadKoreanVoice();

function speak(text, { onEnd } = {}) {
  if (!settings.voiceEnabled) return;

  if (!settings.ttsProvider || settings.ttsProvider === 'browser') {
    speakWithBrowser(text, { onEnd });
    return;
  }

  window.luna.synthesizeSpeech(text).then((result) => {
    if (!result || result.error || !result.audioBase64) {
      console.warn('클라우드 TTS 실패, 브라우저 음성으로 대체:', result && result.error);
      speakWithBrowser(text, { onEnd });
      return;
    }
    playAudioBase64(result.audioBase64, result.mimeType, { onEnd });
  });
}

function speakWithBrowser(text, { onEnd } = {}) {
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ko-KR';
  if (koreanVoice) utter.voice = koreanVoice;
  utter.rate = settings.voiceRate || 1.0;
  utter.volume = settings.voiceVolume ?? 1.0;
  utter.onstart = () => startTalkingAnimation();
  utter.onend = () => {
    stopTalkingAnimation();
    if (onEnd) onEnd();
  };
  utter.onerror = () => {
    stopTalkingAnimation();
    if (onEnd) onEnd();
  };
  window.speechSynthesis.speak(utter);
}

let currentAudio = null;
function playAudioBase64(base64, mimeType, { onError, onPlay, onEnd } = {}) {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  const audio = new Audio(`data:${mimeType || 'audio/mpeg'};base64,${base64}`);
  audio.volume = settings.voiceVolume ?? 1.0;
  currentAudio = audio;
  audio.onplay = () => {
    startTalkingAnimation();
    if (onPlay) onPlay();
  };
  audio.onended = () => {
    stopTalkingAnimation();
    if (onEnd) onEnd();
  };
  audio.onerror = () => {
    stopTalkingAnimation();
    const detail = audio.error ? `code ${audio.error.code}` : '알 수 없는 오류';
    console.error('오디오 재생 실패:', detail);
    if (onError) onError(detail);
    if (onEnd) onEnd();
  };
  audio.play().catch((err) => {
    console.error('오디오 재생 실패:', err);
    stopTalkingAnimation();
    if (onError) onError(err.message);
    if (onEnd) onEnd();
  });
}

let talkInterval = null;
let talkImageBroken = false;

function startTalkingAnimation() {
  el.character.classList.add('talking');
  if (talkImageBroken) return; // no talking.png available — bounce animation alone still plays via CSS
  let mouthOpen = false;
  clearInterval(talkInterval);
  talkInterval = setInterval(() => {
    mouthOpen = !mouthOpen;
    el.characterImg.src = mouthOpen ? TALKING_IMAGE : currentMoodImage;
  }, 260);
}

function stopTalkingAnimation() {
  el.character.classList.remove('talking');
  clearInterval(talkInterval);
  el.characterImg.src = currentMoodImage;
}

// Detect once whether talking.png exists at all, so we don't spam onerror
// fallbacks to calm.png (which would fight with the mood image) every frame.
(function probeTalkingImage() {
  const probe = new Image();
  probe.onerror = () => { talkImageBroken = true; };
  probe.src = TALKING_IMAGE;
})();

// ---------------- speech-to-text ----------------

function setupRecognition() {
  const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognitionImpl) return null;

  const rec = new SpeechRecognitionImpl();
  rec.lang = 'ko-KR';
  rec.continuous = false;
  rec.interimResults = true;

  rec.onstart = () => {
    isRecording = true;
    el.micBtn.classList.add('recording');
    setMood('listening');
    showLiveTranscript('');
  };

  rec.onresult = (event) => {
    let transcript = '';
    for (let i = 0; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    showLiveTranscript(transcript);
    if (event.results[event.results.length - 1].isFinal) {
      rec.stop();
      hideLiveTranscript();
      if (transcript.trim()) sendUserMessage(transcript.trim());
    }
  };

  rec.onerror = (event) => {
    stopRecordingUI();
    showBubble(
      event.error === 'not-allowed'
        ? '마이크 권한이 막혀 있나봐. 시스템 설정에서 허용해줄래?'
        : '음성이 잘 안 들렸어. 다시 말해줄래? (텍스트로도 말할 수 있어)'
    );
  };

  rec.onend = () => {
    stopRecordingUI();
  };

  return rec;
}

function stopRecordingUI() {
  isRecording = false;
  el.micBtn.classList.remove('recording');
  hideLiveTranscript();
  setMood('calm');
}

el.micBtn.addEventListener('click', () => {
  if (!settings.sttEnabled) {
    showBubble('설정에서 음성 인식이 꺼져 있어. ⚙에서 켜줄 수 있어!');
    return;
  }
  if (!recognition) recognition = setupRecognition();
  if (!recognition) {
    showBubble('이 환경에서는 음성 인식이 지원되지 않아. 텍스트로 말해줄래?');
    return;
  }
  if (isRecording) {
    recognition.stop();
  } else {
    try {
      recognition.start();
    } catch {
      /* already started — ignore */
    }
  }
});

// ---------------- chat flow ----------------

async function sendUserMessage(text) {
  history.push({ role: 'user', content: text });
  setMood('thinking');
  showBubble('…');
  const screenshot = settings.teacherModeEnabled ? await window.luna.captureScreen() : null;
  const result = await window.luna.sendChat(history, false, { screenshot });
  history.push({ role: 'assistant', content: result.text });
  window.luna.appendHistory([
    { role: 'user', content: text, ts: Date.now() },
    { role: 'assistant', content: result.text, ts: Date.now() },
  ]);
  setMood(result.emotion);
  showBubble(result.text, { autoHideMs: settings.voiceEnabled ? 60000 : undefined });
  speak(result.text, { onEnd: scheduleBubbleHideAfterSpeech });
}

window.luna.onIdleTrigger(async () => {
  setMood('thinking');
  const result = await window.luna.sendChat(history, true);
  history.push({ role: 'assistant', content: result.text });
  window.luna.appendHistory([{ role: 'assistant', content: result.text, ts: Date.now() }]);
  setMood(result.emotion);
  showBubble(result.text, { autoHideMs: settings.voiceEnabled ? 60000 : undefined });
  speak(result.text, { onEnd: scheduleBubbleHideAfterSpeech });
});

// Fired by main.js on an interval while 선생님 모드 + "스스로 말 걸기" are both
// on. Re-checks the settings here too, in case they were switched off between
// when main.js scheduled this and now.
window.luna.onTeacherTrigger(async () => {
  if (!settings.teacherModeEnabled || !settings.teacherModeProactive) return;
  const screenshot = await window.luna.captureScreen();
  if (!screenshot) return; // capture failed — stay quiet rather than comment on nothing
  setMood('thinking');
  const result = await window.luna.sendChat(history, false, { isTeacherNudge: true, screenshot });
  history.push({ role: 'assistant', content: result.text });
  window.luna.appendHistory([{ role: 'assistant', content: result.text, ts: Date.now() }]);
  setMood(result.emotion);
  showBubble(result.text, { autoHideMs: settings.voiceEnabled ? 60000 : undefined });
  speak(result.text, { onEnd: scheduleBubbleHideAfterSpeech });
});

// ---------------- settings modal ----------------

function fillSettingsForm() {
  el.personaInput.value = settings.systemPrompt || '';
  el.providerInput.value = settings.provider || 'anthropic';
  el.apiKeyInput.value = settings.anthropicApiKey || '';
  el.anthropicModelInput.value = settings.anthropicModel || 'claude-sonnet-4-6';
  el.openaiApiKeyInput.value = settings.openaiApiKey || '';
  el.openaiBaseUrlInput.value = settings.openaiBaseUrl || 'https://api.openai.com/v1';
  el.openaiModelInput.value = settings.openaiModel || 'gpt-4o-mini';
  el.googleApiKeyInput.value = settings.googleApiKey || '';
  el.googleModelInput.value = settings.googleModel || 'gemini-1.5-flash';
  el.ollamaUrlInput.value = settings.ollamaBaseUrl || 'http://localhost:11434';
  el.ollamaModelInput.value = settings.ollamaModel || 'llama3.1';
  el.voiceEnabledInput.checked = settings.voiceEnabled !== false;
  el.ttsProviderInput.value = settings.ttsProvider || 'edge';
  el.edgeVoiceInput.value = settings.edgeVoice || 'ko-KR-SunHiNeural';
  el.elevenlabsApiKeyInput.value = settings.elevenlabsApiKey || '';
  el.elevenlabsVoiceIdInput.value = settings.elevenlabsVoiceId || '';
  el.openaiTtsApiKeyInput.value = settings.openaiTtsApiKey || '';
  el.openaiTtsVoiceInput.value = settings.openaiTtsVoice || 'alloy';
  el.googleTtsApiKeyInput.value = settings.googleTtsApiKey || '';
  el.googleTtsAuthModeInput.value = settings.googleTtsAuthMode || 'apikey';
  el.googleServiceAccountPathInput.value = settings.googleServiceAccountKeyPath || '';
  el.googleTtsVoiceInput.value = settings.googleTtsVoice || 'ko-KR-Neural2-A';
  el.voiceRateInput.value = settings.voiceRate || 1.0;
  el.voiceVolumeInput.value = settings.voiceVolume ?? 1.0;
  updateVolumeLabel();
  el.sttEnabledInput.checked = settings.sttEnabled !== false;
  el.characterScaleInput.value = settings.characterScale || 1.0;
  updateSizeLabel();
  el.idleMinutesInput.value = settings.idleThresholdMinutes || 15;
  el.teacherModeEnabledInput.checked = settings.teacherModeEnabled === true;
  el.teacherModeProactiveInput.checked = settings.teacherModeProactive === true;
  el.teacherModeIntervalInput.value = settings.teacherModeIntervalMinutes || 5;
  el.autoStartInput.checked = settings.autoStartOnLogin === true;
  toggleProviderFields();
  toggleTtsProviderFields();
  toggleGoogleTtsAuthFields();
  toggleTeacherModeFields();
}

function toggleTeacherModeFields() {
  el.teacherModeGroup.classList.toggle('hidden', !el.teacherModeEnabledInput.checked);
  el.teacherIntervalGroup.classList.toggle('hidden', !el.teacherModeProactiveInput.checked);
}
el.teacherModeEnabledInput.addEventListener('change', toggleTeacherModeFields);
el.teacherModeProactiveInput.addEventListener('change', toggleTeacherModeFields);

function toggleGoogleTtsAuthFields() {
  const isAdc = el.googleTtsAuthModeInput.value === 'adc';
  el.googleTtsApiKeyGroup.classList.toggle('hidden', isAdc);
  el.googleTtsAdcGroup.classList.toggle('hidden', !isAdc);
}
el.googleTtsAuthModeInput.addEventListener('change', toggleGoogleTtsAuthFields);

el.pickServiceAccountBtn.addEventListener('click', async () => {
  const filePath = await window.luna.pickJsonFile();
  if (filePath) el.googleServiceAccountPathInput.value = filePath;
});

el.adcDiagnoseBtn.addEventListener('click', async () => {
  el.adcDiagnoseResult.textContent = '확인 중…';
  const keyPath = el.googleServiceAccountPathInput.value.trim();
  const result = await window.luna.diagnoseAdc(keyPath);

  if (!result.ok) {
    el.adcDiagnoseResult.textContent =
      `❌ 인증 정보를 못 찾았어요: ${result.error}` +
      (result.envVar ? ` (GOOGLE_APPLICATION_CREDENTIALS=${result.envVar})` : ' (환경변수도 없음)');
    return;
  }

  const kind =
    result.credentialType === 'JWT'
      ? '서비스 계정 키 파일'
      : result.credentialType === 'UserRefreshClient'
        ? 'gcloud auth application-default login 사용자 인증'
        : result.credentialType;

  el.adcDiagnoseResult.textContent =
    `✅ 인증 방식: ${kind} / 프로젝트: ${result.projectId}` +
    (result.quotaProjectId ? ` / 할당량 프로젝트: ${result.quotaProjectId}` : '');
});

function updateRangeFill(rangeInput) {
  const min = Number(rangeInput.min) || 0;
  const max = Number(rangeInput.max) || 100;
  const percent = ((Number(rangeInput.value) - min) / (max - min)) * 100;
  rangeInput.style.setProperty('--range-fill', `${percent}%`);
}

function updateSizeLabel() {
  el.sizeValueLabel.textContent = `${Math.round(Number(el.characterScaleInput.value) * 100)}%`;
  updateRangeFill(el.characterScaleInput);
}

function updateVolumeLabel() {
  el.voiceVolumeValueLabel.textContent = `${Math.round(Number(el.voiceVolumeInput.value) * 100)}%`;
  updateRangeFill(el.voiceVolumeInput);
}
el.voiceVolumeInput.addEventListener('input', updateVolumeLabel);

function applyCharacterScale(scale) {
  document.documentElement.style.setProperty('--char-scale', scale || 1);
}

// Live preview while dragging the slider — not saved until "저장"
el.characterScaleInput.addEventListener('input', () => {
  updateSizeLabel();
  applyCharacterScale(el.characterScaleInput.value);
});

function toggleProviderFields() {
  const provider = el.providerInput.value;
  el.anthropicFields.classList.toggle('hidden', provider !== 'anthropic');
  el.openaiFields.classList.toggle('hidden', provider !== 'openai');
  el.googleFields.classList.toggle('hidden', provider !== 'google');
  el.ollamaFields.classList.toggle('hidden', provider !== 'ollama');
}
el.providerInput.addEventListener('change', toggleProviderFields);

function toggleTtsProviderFields() {
  const provider = el.ttsProviderInput.value;
  el.edgeFields.classList.toggle('hidden', provider !== 'edge');
  el.elevenlabsFields.classList.toggle('hidden', provider !== 'elevenlabs');
  el.openaiTtsFields.classList.toggle('hidden', provider !== 'openai');
  el.googleTtsFields.classList.toggle('hidden', provider !== 'google');
  el.ttsTestStatus.textContent = '';
}
el.ttsProviderInput.addEventListener('change', toggleTtsProviderFields);

function collectFormSettings() {
  return {
    ...settings,
    systemPrompt: el.personaInput.value.trim(),
    provider: el.providerInput.value,
    anthropicApiKey: el.apiKeyInput.value.trim(),
    anthropicModel: el.anthropicModelInput.value.trim(),
    openaiApiKey: el.openaiApiKeyInput.value.trim(),
    openaiBaseUrl: el.openaiBaseUrlInput.value.trim(),
    openaiModel: el.openaiModelInput.value.trim(),
    googleApiKey: el.googleApiKeyInput.value.trim(),
    googleModel: el.googleModelInput.value.trim(),
    ollamaBaseUrl: el.ollamaUrlInput.value.trim(),
    ollamaModel: el.ollamaModelInput.value.trim(),
    voiceEnabled: el.voiceEnabledInput.checked,
    ttsProvider: el.ttsProviderInput.value,
    edgeVoice: el.edgeVoiceInput.value.trim(),
    elevenlabsApiKey: el.elevenlabsApiKeyInput.value.trim(),
    elevenlabsVoiceId: el.elevenlabsVoiceIdInput.value.trim(),
    openaiTtsApiKey: el.openaiTtsApiKeyInput.value.trim(),
    openaiTtsVoice: el.openaiTtsVoiceInput.value,
    googleTtsApiKey: el.googleTtsApiKeyInput.value.trim(),
    googleTtsAuthMode: el.googleTtsAuthModeInput.value,
    googleServiceAccountKeyPath: el.googleServiceAccountPathInput.value.trim(),
    googleTtsVoice: el.googleTtsVoiceInput.value.trim(),
    voiceRate: Number(el.voiceRateInput.value) || 1.0,
    voiceVolume: Number(el.voiceVolumeInput.value),
    sttEnabled: el.sttEnabledInput.checked,
    characterScale: Number(el.characterScaleInput.value) || 1.0,
    idleThresholdMinutes: Number(el.idleMinutesInput.value) || 15,
    teacherModeEnabled: el.teacherModeEnabledInput.checked,
    teacherModeProactive: el.teacherModeProactiveInput.checked,
    teacherModeIntervalMinutes: Number(el.teacherModeIntervalInput.value) || 5,
    autoStartOnLogin: el.autoStartInput.checked,
  };
}

el.settingsBtn.addEventListener('click', () => {
  fillSettingsForm();
  el.settingsModal.classList.remove('hidden');
});
el.closeSettingsBtn.addEventListener('click', () => {
  applyCharacterScale(settings.characterScale || 1.0); // discard unsaved size preview
  el.settingsModal.classList.add('hidden');
});

el.saveSettingsBtn.addEventListener('click', async () => {
  const next = collectFormSettings();
  settings = await window.luna.setSettings(next);
  applyCharacterScale(settings.characterScale);
  el.settingsModal.classList.add('hidden');
});

// Tests the values currently typed into the form (even unsaved), so you can
// tell immediately whether a voice engine actually works before committing
// to it. Shows the real error message on failure instead of failing silently.
el.ttsTestBtn.addEventListener('click', async () => {
  const formSettings = collectFormSettings();
  if (!formSettings.voiceEnabled) {
    el.ttsTestStatus.textContent = '먼저 "루나 목소리로 대답 읽어주기"를 켜주세요.';
    return;
  }
  el.ttsTestStatus.textContent = '테스트 중…';
  el.ttsTestBtn.disabled = true;

  const sampleText = '안녕, 나는 루나야. 목소리 테스트 중이야.';

  if (formSettings.ttsProvider === 'browser') {
    el.ttsTestStatus.textContent = '브라우저 음성으로 재생할게요.';
    speakWithBrowser(sampleText);
    el.ttsTestBtn.disabled = false;
    return;
  }

  const result = await window.luna.testTts(sampleText, formSettings);
  el.ttsTestBtn.disabled = false;

  if (!result || result.error) {
    el.ttsTestStatus.textContent = `❌ 실패: ${result?.error || '알 수 없는 오류'}`;
    console.error('TTS 테스트 실패 상세:', result?.error);
    return;
  }
  el.ttsTestStatus.textContent = '✅ 응답 받음, 재생 시도 중…';
  playAudioBase64(result.audioBase64, result.mimeType, {
    onPlay: () => {
      el.ttsTestStatus.textContent = '✅ 재생 중 — 소리가 들리나요?';
    },
    onError: (detail) => {
      el.ttsTestStatus.textContent = `❌ 소리 데이터는 받았지만 재생 실패: ${detail} (스피커/볼륨/출력 장치를 확인해보세요)`;
    },
  });
});

// clicking the character re-shows the last bubble if it faded, otherwise opens input
el.character.addEventListener('click', () => {
  if (dragMoved) {
    dragMoved = false; // this click was the tail end of a drag — don't treat it as a tap
    return;
  }
  if (!el.bubble.classList.contains('hidden')) return;
  showInputRow();
});

// ---------------- init ----------------

(async function init() {
  settings = await window.luna.getSettings();
  setMood('calm');
  applyCharacterScale(settings.characterScale || 1.0);

  if (!settings.anthropicApiKey && settings.provider === 'anthropic') {
    showBubble('안녕! 나는 아직 API 키가 없어서 말을 못 해. ⚙에서 설정해줄래?');
  } else {
    showBubble('안녕! 나는 루나야. 마이크나 키보드 버튼으로 말 걸어줘.');
  }
})();
