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
  languageInput: document.getElementById('languageInput'),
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
  sttProviderInput: document.getElementById('sttProviderInput'),
  sttOpenaiFields: document.getElementById('sttOpenaiFields'),
  sttOpenaiApiKeyInput: document.getElementById('sttOpenaiApiKeyInput'),
  sttBrowserFields: document.getElementById('sttBrowserFields'),
  speechGoogleApiKeyInput: document.getElementById('speechGoogleApiKeyInput'),
  sttLocalFields: document.getElementById('sttLocalFields'),
  localSttDownloadBtn: document.getElementById('localSttDownloadBtn'),
  localSttDownloadStatus: document.getElementById('localSttDownloadStatus'),
  micDeviceInput: document.getElementById('micDeviceInput'),
  micTestBtn: document.getElementById('micTestBtn'),
  micTestResult: document.getElementById('micTestResult'),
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
let ttsVoice = null;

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
  el.liveTranscript.textContent = text || t('live_listening');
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
    return new Date(ts).toLocaleString(getLanguageConfig(getLanguage()).dateLocale, {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return '';
  }
}

async function openHistoryPanel() {
  el.historyList.innerHTML = `<p class="history-empty">${t('history_loading')}</p>`;
  el.historyModal.classList.remove('hidden');
  const entries = await window.luna.getHistory();
  renderHistory(entries);
}

function renderHistory(entries) {
  el.historyList.innerHTML = '';
  if (!entries || entries.length === 0) {
    el.historyList.innerHTML = `<p class="history-empty">${t('history_empty')}</p>`;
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

function loadTtsVoice() {
  const voices = window.speechSynthesis.getVoices();
  const prefix = getLanguageConfig(getLanguage()).speechLocale.split('-')[0].toLowerCase();
  ttsVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) || null;
}
window.speechSynthesis.onvoiceschanged = loadTtsVoice;
loadTtsVoice();

function speak(text, { onEnd } = {}) {
  if (!settings.voiceEnabled) return;

  if (!settings.ttsProvider || settings.ttsProvider === 'browser') {
    speakWithBrowser(text, { onEnd });
    return;
  }

  window.luna.synthesizeSpeech(text).then((result) => {
    if (!result || result.error || !result.audioBase64) {
      console.warn('Cloud TTS failed, falling back to browser voice:', result && result.error);
      speakWithBrowser(text, { onEnd });
      return;
    }
    playAudioBase64(result.audioBase64, result.mimeType, { onEnd });
  });
}

function speakWithBrowser(text, { onEnd } = {}) {
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = getLanguageConfig(getLanguage()).speechLocale;
  if (ttsVoice) utter.voice = ttsVoice;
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
    const detail = audio.error ? `code ${audio.error.code}` : t('status_tts_unknown_error');
    console.error('Audio playback failed:', detail);
    if (onError) onError(detail);
    if (onEnd) onEnd();
  };
  audio.play().catch((err) => {
    console.error('Audio playback failed:', err);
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
// Two engines (settings.sttProvider):
//  - "browser": Chromium's built-in Web Speech API. Free, but its cloud
//    backend needs a Google API key baked into the Chromium build that stock
//    Electron doesn't ship — in a lot of environments this just fails with a
//    "network" error, which isn't a mic problem at all. It also always uses
//    the OS default input device; there's no API to pick another one.
//  - "openai": records via getUserMedia/MediaRecorder (so a specific mic can
//    be selected) and sends the clip to OpenAI's Whisper API for transcription.

function setupRecognition() {
  const SpeechRecognitionImpl = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognitionImpl) return null;

  const rec = new SpeechRecognitionImpl();
  rec.lang = getLanguageConfig(getLanguage()).speechLocale;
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
    if (event.error === 'not-allowed') {
      showBubble(t('msg_mic_not_allowed'));
    } else if (event.error === 'network') {
      showBubble(t('msg_stt_network_error'));
    } else {
      showBubble(t('msg_stt_generic_error'));
    }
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

// ---- OpenAI Whisper recording path ----
let mediaRecorder = null;
let mediaStream = null;
let recordedChunks = [];

async function startWhisperRecording() {
  const deviceId = settings.micDeviceId || undefined;
  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId ? { deviceId: { exact: deviceId } } : true,
  });
  recordedChunks = [];
  mediaRecorder = new MediaRecorder(mediaStream);
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };
  mediaRecorder.start();
  isRecording = true;
  el.micBtn.classList.add('recording');
  setMood('listening');
  showLiveTranscript(t('live_listening_tap_to_send'));
}

function stopWhisperRecording() {
  return new Promise((resolve) => {
    mediaRecorder.onstop = () => {
      mediaStream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' }));
    };
    mediaRecorder.stop();
  });
}

async function blobToBase64(blob) {
  const buffer = await blob.arrayBuffer();
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function handleWhisperMicClick() {
  if (isRecording) {
    stopRecordingUI();
    setMood('thinking');
    showBubble('…');
    try {
      const blob = await stopWhisperRecording();
      const base64 = await blobToBase64(blob);
      const result = await window.luna.transcribeAudio(base64, blob.type, getLanguageConfig(getLanguage()).whisperCode);
      if (result && result.error) {
        showBubble(t('msg_stt_failed', { error: result.error }));
        setMood('sad');
        return;
      }
      const text = (result && result.text) || '';
      if (text.trim()) {
        sendUserMessage(text.trim());
      } else {
        showBubble(t('msg_nothing_heard'));
        setMood('calm');
      }
    } catch (err) {
      console.error('Whisper STT failed:', err);
      showBubble(t('msg_stt_error_generic'));
      setMood('sad');
    }
    return;
  }

  try {
    await startWhisperRecording();
  } catch (err) {
    console.error('Failed to open microphone:', err);
    showBubble(t('msg_mic_open_failed'));
  }
}

// ---- Local Vosk recording path ----
// Records raw PCM directly via the Web Audio API instead of MediaRecorder —
// Vosk needs 16-bit PCM, and going through webm/opus (like the Whisper path
// above) would mean transcoding it back out again, which would need
// bundling ffmpeg. Capturing PCM straight from the mic sidesteps that.
let pcmAudioCtx = null;
let pcmSource = null;
let pcmProcessor = null;
let pcmSilentGain = null;
let pcmStream = null;
let pcmChunks = [];

// True only while the local-STT flow is actively transcribing (which may
// include a first-time model download) — used to decide whether to reflect
// download progress in the live-transcript bubble as well as the settings
// panel's status line.
let localModelDownloading = false;

window.luna.onLocalSttProgress(({ receivedBytes, totalBytes }) => {
  const mb = (n) => Math.round(n / 1024 / 1024);
  const text = totalBytes
    ? t('model_download_progress', { percent: Math.round((receivedBytes / totalBytes) * 100), received: mb(receivedBytes), total: mb(totalBytes) })
    : t('model_downloading');
  if (el.localSttDownloadStatus) el.localSttDownloadStatus.textContent = text;
  if (localModelDownloading) showLiveTranscript(text);
});

async function startPcmRecording() {
  const deviceId = settings.micDeviceId || undefined;
  pcmStream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId ? { deviceId: { exact: deviceId } } : true,
  });
  pcmAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  // Chromium can hand back a context in "suspended" state even from inside a
  // click handler — if so, onaudioprocess never fires at all and every
  // recording comes out as zero captured samples (which is exactly "아무
  // 말도 안 들렸어" for every attempt, not just quiet/unclear speech).
  if (pcmAudioCtx.state === 'suspended') await pcmAudioCtx.resume();
  pcmSource = pcmAudioCtx.createMediaStreamSource(pcmStream);
  pcmProcessor = pcmAudioCtx.createScriptProcessor(4096, 1, 1);
  pcmChunks = [];
  pcmProcessor.onaudioprocess = (e) => {
    const input = e.inputBuffer.getChannelData(0);
    const pcm16 = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    pcmChunks.push(pcm16);
  };
  // ScriptProcessorNode only fires onaudioprocess while it's wired into a
  // graph that reaches the destination — route through a silent gain node
  // so the mic doesn't also get played back out loud (echo/feedback).
  pcmSilentGain = pcmAudioCtx.createGain();
  pcmSilentGain.gain.value = 0;
  pcmSource.connect(pcmProcessor);
  pcmProcessor.connect(pcmSilentGain);
  pcmSilentGain.connect(pcmAudioCtx.destination);

  isRecording = true;
  el.micBtn.classList.add('recording');
  setMood('listening');
  showLiveTranscript(t('live_listening_tap_to_send'));
}

function stopPcmRecording() {
  pcmProcessor.disconnect();
  pcmSource.disconnect();
  pcmSilentGain.disconnect();
  pcmStream.getTracks().forEach((t) => t.stop());
  const sampleRate = pcmAudioCtx.sampleRate;
  pcmAudioCtx.close();

  const totalLength = pcmChunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Int16Array(totalLength);
  let offset = 0;
  for (const chunk of pcmChunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  let binary = '';
  const bytes = new Uint8Array(merged.buffer);
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const durationSec = sampleRate ? totalLength / sampleRate : 0;
  console.log(`[local STT] captured audio: ${totalLength} samples @ ${sampleRate}Hz (${durationSec.toFixed(2)}s)`);
  return { base64: btoa(binary), sampleRate, durationSec };
}

async function handleLocalSttMicClick() {
  if (isRecording) {
    stopRecordingUI();
    const { base64, sampleRate, durationSec } = stopPcmRecording();
    if (durationSec < 0.3) {
      // Zero (or near-zero) captured samples means the capture pipeline
      // itself never ran — not that speech was too quiet/unclear to
      // recognize. Distinguishing this saves a round trip to the model.
      showBubble(t('msg_no_sound_captured'));
      setMood('sad');
      return;
    }
    setMood('thinking');
    showLiveTranscript(t('live_processing'));
    localModelDownloading = true;
    try {
      const result = await window.luna.transcribeAudioLocal(base64, sampleRate, getLanguage());
      const text = (result && result.text) || '';
      if (result && result.error) {
        showBubble(t('msg_local_stt_failed', { error: result.error }));
        setMood('sad');
      } else if (text.trim()) {
        sendUserMessage(text.trim());
      } else {
        showBubble(t('msg_nothing_heard'));
        setMood('calm');
      }
    } catch (err) {
      console.error('Local STT failed:', err);
      showBubble(t('msg_stt_error_generic'));
      setMood('sad');
    } finally {
      localModelDownloading = false;
    }
    return;
  }

  try {
    await startPcmRecording();
  } catch (err) {
    console.error('Failed to open microphone:', err);
    showBubble(t('msg_mic_open_failed'));
  }
}

el.micBtn.addEventListener('click', () => {
  if (!settings.sttEnabled) {
    showBubble(t('msg_stt_disabled'));
    return;
  }

  if (settings.sttProvider === 'openai') {
    handleWhisperMicClick();
    return;
  }
  if (settings.sttProvider === 'local') {
    handleLocalSttMicClick();
    return;
  }

  if (!recognition) recognition = setupRecognition();
  if (!recognition) {
    showBubble(t('msg_stt_not_supported'));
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
  el.languageInput.value = settings.language || 'ko';
  updateEdgeVoiceOptions();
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
  el.edgeVoiceInput.value = settings.edgeVoice || getLanguageConfig(settings.language || 'ko').edgeVoices.female;
  el.elevenlabsApiKeyInput.value = settings.elevenlabsApiKey || '';
  el.elevenlabsVoiceIdInput.value = settings.elevenlabsVoiceId || '';
  el.openaiTtsApiKeyInput.value = settings.openaiTtsApiKey || '';
  el.openaiTtsVoiceInput.value = settings.openaiTtsVoice || 'alloy';
  el.googleTtsApiKeyInput.value = settings.googleTtsApiKey || '';
  el.googleTtsAuthModeInput.value = settings.googleTtsAuthMode || 'apikey';
  el.googleServiceAccountPathInput.value = settings.googleServiceAccountKeyPath || '';
  el.googleTtsVoiceInput.value = settings.googleTtsVoice || getLanguageConfig(settings.language || 'ko').googleTts.voice;
  el.voiceRateInput.value = settings.voiceRate || 1.0;
  el.voiceVolumeInput.value = settings.voiceVolume ?? 1.0;
  updateVolumeLabel();
  el.sttEnabledInput.checked = settings.sttEnabled !== false;
  el.sttProviderInput.value = settings.sttProvider || 'browser';
  el.sttOpenaiApiKeyInput.value = settings.sttOpenaiApiKey || '';
  el.speechGoogleApiKeyInput.value = settings.speechGoogleApiKey || '';
  el.localSttDownloadStatus.textContent = '';
  toggleSttProviderFields();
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

// Populates the Edge-voice autocomplete list with this language's known
// voices, since the old hardcoded Korean-only options wouldn't make sense
// once other languages are selected.
function updateEdgeVoiceOptions() {
  const cfg = getLanguageConfig(el.languageInput.value);
  const datalist = document.getElementById('edgeVoiceOptions');
  datalist.innerHTML = '';
  [['female', cfg.edgeVoices.female], ['male', cfg.edgeVoices.male]].forEach(([, voice]) => {
    const opt = document.createElement('option');
    opt.value = voice;
    datalist.appendChild(opt);
  });
}

// If the voice/model fields still hold another language's *default* value
// (meaning the user hasn't customized them), swap in the new language's
// defaults so switching languages doesn't silently keep speaking/listening
// in the old one. Leaves anything the user typed themselves alone.
function isKnownDefault(value, pick) {
  return Object.values(LANGUAGES).some((cfg) => pick(cfg) === value);
}
el.languageInput.addEventListener('change', () => {
  const lang = el.languageInput.value;
  const cfg = getLanguageConfig(lang);
  if (isKnownDefault(el.edgeVoiceInput.value.trim(), (c) => c.edgeVoices.female) ||
      isKnownDefault(el.edgeVoiceInput.value.trim(), (c) => c.edgeVoices.male)) {
    el.edgeVoiceInput.value = cfg.edgeVoices.female;
  }
  if (isKnownDefault(el.googleTtsVoiceInput.value.trim(), (c) => c.googleTts.voice)) {
    el.googleTtsVoiceInput.value = cfg.googleTts.voice;
  }
  updateEdgeVoiceOptions();
  setLanguage(lang); // live preview — reverted on close if not saved
});

el.pickServiceAccountBtn.addEventListener('click', async () => {
  const filePath = await window.luna.pickJsonFile();
  if (filePath) el.googleServiceAccountPathInput.value = filePath;
});

el.adcDiagnoseBtn.addEventListener('click', async () => {
  el.adcDiagnoseResult.textContent = t('status_checking');
  const keyPath = el.googleServiceAccountPathInput.value.trim();
  const result = await window.luna.diagnoseAdc(keyPath);

  if (!result.ok) {
    el.adcDiagnoseResult.textContent = t('status_adc_not_found', {
      error: result.error,
      envVarSuffix: result.envVar ? t('adc_env_var_suffix', { envVar: result.envVar }) : t('adc_no_env_var'),
    });
    return;
  }

  const kind =
    result.credentialType === 'JWT'
      ? t('adc_type_jwt')
      : result.credentialType === 'UserRefreshClient'
        ? t('adc_type_user_refresh')
        : result.credentialType;

  el.adcDiagnoseResult.textContent = t('status_adc_ok', {
    kind,
    projectId: result.projectId,
    quotaSuffix: result.quotaProjectId ? t('adc_quota_suffix', { quotaProjectId: result.quotaProjectId }) : '',
  });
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

function toggleSttProviderFields() {
  const provider = el.sttProviderInput.value;
  el.sttOpenaiFields.classList.toggle('hidden', provider !== 'openai');
  el.sttBrowserFields.classList.toggle('hidden', provider !== 'browser');
  el.sttLocalFields.classList.toggle('hidden', provider !== 'local');
}
el.sttProviderInput.addEventListener('change', toggleSttProviderFields);

el.localSttDownloadBtn.addEventListener('click', async () => {
  el.localSttDownloadStatus.textContent = t('status_checking');
  el.localSttDownloadBtn.disabled = true;
  const result = await window.luna.ensureLocalSttModel(el.languageInput.value);
  el.localSttDownloadBtn.disabled = false;
  el.localSttDownloadStatus.textContent =
    result && result.error ? t('status_failed', { error: result.error }) : t('status_local_model_ready');
});

// Device labels are only populated once a getUserMedia grant has actually
// happened in this session (not just once main.js's permission handler is
// set to auto-allow) — so this opens+immediately-closes the mic once to
// unlock them before listing.
async function loadMicDevices() {
  try {
    const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    tempStream.getTracks().forEach((t) => t.stop());
  } catch {
    // no mic, or permission denied — list will just show the default option
  }

  let mics = [];
  try {
    mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput');
  } catch {
    mics = [];
  }

  el.micDeviceInput.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = t('default_mic_device');
  el.micDeviceInput.appendChild(defaultOpt);
  mics.forEach((d, i) => {
    const opt = document.createElement('option');
    opt.value = d.deviceId;
    opt.textContent = d.label || t('default_mic_label', { n: i + 1 });
    el.micDeviceInput.appendChild(opt);
  });
  el.micDeviceInput.value = settings.micDeviceId || '';
}

// Distinguishes "the app never actually got mic access" from "it got mic
// access fine, but the browser's built-in speech-recognition backend is
// still failing" — main.js already auto-approves the in-app permission
// prompt (see allowMicPermission there), so a NotAllowedError here almost
// always means the OS-level privacy toggle is what's actually blocking it.
el.micTestBtn.addEventListener('click', async () => {
  el.micTestResult.textContent = t('status_checking');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const track = stream.getAudioTracks()[0];
    el.micTestResult.textContent = t('status_mic_allowed', { device: track ? track.label || t('unnamed_device') : t('unnamed_device') });
    stream.getTracks().forEach((t) => t.stop());
    loadMicDevices(); // labels may now be available for the first time
  } catch (err) {
    if (err.name === 'NotAllowedError') {
      el.micTestResult.textContent = t('status_mic_denied');
    } else if (err.name === 'NotFoundError') {
      el.micTestResult.textContent = t('status_mic_not_found');
    } else {
      el.micTestResult.textContent = t('status_mic_open_failed', { name: err.name, message: err.message });
    }
  }
});

function collectFormSettings() {
  return {
    ...settings,
    language: el.languageInput.value,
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
    sttProvider: el.sttProviderInput.value,
    sttOpenaiApiKey: el.sttOpenaiApiKeyInput.value.trim(),
    speechGoogleApiKey: el.speechGoogleApiKeyInput.value.trim(),
    micDeviceId: el.micDeviceInput.value,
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
  loadMicDevices();
  el.settingsModal.classList.remove('hidden');
});
function closeSettingsModal() {
  applyCharacterScale(settings.characterScale || 1.0); // discard unsaved size preview
  setLanguage(settings.language || 'ko'); // discard unsaved language preview
  el.settingsModal.classList.add('hidden');
}
el.closeSettingsBtn.addEventListener('click', closeSettingsModal);

// Esc closes whichever toolbar-triggered panel is open — settings/history
// modal first since either can visually sit on top of the input row.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!el.settingsModal.classList.contains('hidden')) {
    closeSettingsModal();
  } else if (!el.historyModal.classList.contains('hidden')) {
    el.historyModal.classList.add('hidden');
  } else if (!el.inputRow.classList.contains('hidden')) {
    hideInputRow();
  }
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
    el.ttsTestStatus.textContent = t('msg_tts_test_enable_first');
    return;
  }
  el.ttsTestStatus.textContent = t('status_testing');
  el.ttsTestBtn.disabled = true;

  const sampleText = t('sample_tts_text');

  if (formSettings.ttsProvider === 'browser') {
    el.ttsTestStatus.textContent = t('status_tts_browser');
    speakWithBrowser(sampleText);
    el.ttsTestBtn.disabled = false;
    return;
  }

  const result = await window.luna.testTts(sampleText, formSettings);
  el.ttsTestBtn.disabled = false;

  if (!result || result.error) {
    el.ttsTestStatus.textContent = t('status_failed', { error: result?.error || t('status_tts_unknown_error') });
    console.error('TTS test failed:', result?.error);
    return;
  }
  el.ttsTestStatus.textContent = t('status_tts_success_playing');
  playAudioBase64(result.audioBase64, result.mimeType, {
    onPlay: () => {
      el.ttsTestStatus.textContent = t('status_tts_playing');
    },
    onError: (detail) => {
      el.ttsTestStatus.textContent = t('status_tts_play_failed', { detail });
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
  setLanguage(settings.language || 'ko');
  loadTtsVoice(); // voice list may already be available; re-picks for the loaded language
  setMood('calm');
  applyCharacterScale(settings.characterScale || 1.0);

  if (!settings.anthropicApiKey && settings.provider === 'anthropic') {
    showBubble(t('msg_welcome_no_key'));
  } else {
    showBubble(t('msg_welcome'));
  }
})();
