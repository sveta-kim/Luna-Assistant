const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('luna', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (next) => ipcRenderer.invoke('settings:set', next),
  sendChat: (history, isIdleNudge = false, extra = {}) =>
    ipcRenderer.invoke('chat:send', { history, isIdleNudge, ...extra }),
  onIdleTrigger: (callback) => ipcRenderer.on('idle:trigger', callback),
  captureScreen: () => ipcRenderer.invoke('screen:capture'),
  onTeacherTrigger: (callback) => ipcRenderer.on('teacher:trigger', callback),
  setIgnoreMouse: (ignore) => ipcRenderer.send('mouse:setIgnore', ignore),
  getWindowPosition: () => ipcRenderer.invoke('window:getPosition'),
  moveWindowTo: (x, y) => ipcRenderer.send('window:setPosition', { x, y }),
  synthesizeSpeech: (text) => ipcRenderer.invoke('tts:synthesize', text),
  transcribeAudio: (audioBase64, mimeType, language) =>
    ipcRenderer.invoke('stt:transcribe', { audioBase64, mimeType, language }),
  transcribeAudioLocal: (pcmBase64, sampleRate, language) =>
    ipcRenderer.invoke('stt:transcribeLocal', { pcmBase64, sampleRate, language }),
  ensureLocalSttModel: (language) => ipcRenderer.invoke('stt:ensureLocalModel', language),
  onLocalSttProgress: (callback) => ipcRenderer.on('stt:localModelProgress', callback),
  testTts: (text, overrideSettings) => ipcRenderer.invoke('tts:test', { text, overrideSettings }),
  pickJsonFile: () => ipcRenderer.invoke('dialog:pickJsonFile'),
  diagnoseAdc: (keyPath) => ipcRenderer.invoke('tts:diagnoseAdc', keyPath),
  getHistory: () => ipcRenderer.invoke('history:get'),
  appendHistory: (entries) => ipcRenderer.invoke('history:append', entries),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
});
