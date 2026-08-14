const { app, BrowserWindow, Tray, Menu, ipcMain, screen, powerMonitor, session, dialog, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { chatWithLLM } = require('./llmClient');
const { synthesizeSpeech, diagnoseAdc } = require('./ttsClient');

const SETTINGS_PATH = path.join(app.getPath('userData'), 'settings.json');
const DEFAULT_SETTINGS_PATH = path.join(__dirname, 'persona.default.json');
const HISTORY_PATH = path.join(app.getPath('userData'), 'history.json');
const HISTORY_LIMIT = 300; // keep the file small; oldest entries drop off

// Fixed size, generous enough to fit the character/bubble/controls even at
// the largest supported size setting (scaled visually via CSS transform, not
// by resizing this window — see --char-scale in styles.css). The window's
// bottom-right corner is what's anchored to the screen corner, so making
// this bigger doesn't shift where the character actually sits at scale 1.
const WINDOW_SIZE = { width: 560, height: 480 };

let win = null;
let tray = null;
let idleTimer = null;
let hasSentIdleNudgeSince = false;
let savePositionTimer = null;
let teacherTimer = null;
let lastTeacherNudgeAt = 0;

// ---------- settings persistence ----------
function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_PATH)) {
      const defaults = JSON.parse(fs.readFileSync(DEFAULT_SETTINGS_PATH, 'utf-8'));
      fs.writeFileSync(SETTINGS_PATH, JSON.stringify(defaults, null, 2));
      return defaults;
    }
    return JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'));
  } catch (err) {
    console.error('설정 로드 실패, 기본값 사용:', err);
    return JSON.parse(fs.readFileSync(DEFAULT_SETTINGS_PATH, 'utf-8'));
  }
}

function saveSettings(next) {
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(next, null, 2));
  applyAutoStart(next);
  return next;
}

// Only meaningfully supported on Windows/macOS; wrapped defensively so it's
// a no-op rather than a crash anywhere else (e.g. dev on Linux).
function applyAutoStart(settings) {
  try {
    app.setLoginItemSettings({
      openAtLogin: !!settings.autoStartOnLogin,
      path: process.execPath,
    });
  } catch (err) {
    console.error('자동 시작 설정 실패:', err);
  }
}

// ---------- conversation history persistence ----------
function loadHistory() {
  try {
    if (!fs.existsSync(HISTORY_PATH)) return [];
    return JSON.parse(fs.readFileSync(HISTORY_PATH, 'utf-8'));
  } catch (err) {
    console.error('대화 이력 로드 실패:', err);
    return [];
  }
}

function appendHistory(entries) {
  const current = loadHistory();
  const next = [...current, ...entries].slice(-HISTORY_LIMIT);
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(next, null, 2));
  return next;
}

function clearHistory() {
  fs.writeFileSync(HISTORY_PATH, JSON.stringify([], null, 2));
}

// ---------- window ----------
function computeInitialPosition(settings) {
  const { workArea } = screen.getPrimaryDisplay();
  const hasSaved = Number.isFinite(settings.windowX) && Number.isFinite(settings.windowY);

  if (hasSaved) {
    // Clamp to the current display in case resolution/monitor setup changed
    // since the last run, so the character can't end up off-screen.
    const x = Math.min(
      Math.max(settings.windowX, workArea.x),
      workArea.x + workArea.width - WINDOW_SIZE.width
    );
    const y = Math.min(
      Math.max(settings.windowY, workArea.y),
      workArea.y + workArea.height - WINDOW_SIZE.height
    );
    return { x, y };
  }

  return {
    x: workArea.x + workArea.width - WINDOW_SIZE.width - 24,
    y: workArea.y + workArea.height - WINDOW_SIZE.height - 24,
  };
}

function createWindow() {
  const settings = loadSettings();
  const { x, y } = computeInitialPosition(settings);

  win = new BrowserWindow({
    width: WINDOW_SIZE.width,
    height: WINDOW_SIZE.height,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    fullscreenable: false,
    icon: path.join(__dirname, 'build', 'icon-source.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  // Start fully click-through. The renderer hit-tests mouse position and
  // toggles this off only while hovering something actually visible
  // (character, bubble, controls, settings) — see mouse:setIgnore below.
  win.setIgnoreMouseEvents(true, { forward: true });

  win.on('move', () => {
    clearTimeout(savePositionTimer);
    savePositionTimer = setTimeout(() => {
      if (!win) return;
      const [wx, wy] = win.getPosition();
      const current = loadSettings();
      saveSettings({ ...current, windowX: wx, windowY: wy });
    }, 400);
  });
}

function createTray() {
  tray = new Tray(path.join(__dirname, 'assets', 'tray.png'));
  const menu = Menu.buildFromTemplate([
    { label: '루나 보이기/숨기기', click: () => (win.isVisible() ? win.hide() : win.show()) },
    { type: 'separator' },
    { label: '종료', click: () => app.quit() },
  ]);
  tray.setToolTip('Luna Desktop Companion');
  tray.setContextMenu(menu);
}

// ---------- microphone permission ----------
// Frameless always-on-top windows don't reliably surface Chromium's permission
// prompt UI, so we auto-approve mic access (needed for Web Speech STT).
function allowMicPermission() {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media');
  });
}

// ---------- idle detection ----------
function startIdleWatcher() {
  idleTimer = setInterval(() => {
    const settings = loadSettings();
    const thresholdSec = (settings.idleThresholdMinutes || 15) * 60;
    const idleSec = powerMonitor.getSystemIdleTime();

    if (idleSec >= thresholdSec && !hasSentIdleNudgeSince) {
      hasSentIdleNudgeSince = true;
      win.webContents.send('idle:trigger');
    }
    if (idleSec < 5) {
      hasSentIdleNudgeSince = false;
    }
  }, 15_000);
}

// ---------- teacher mode: screen capture ----------
// Downscale before sending to the LLM — screenshots don't need to be
// full-resolution for a model to read text/UI off them, and it keeps the
// base64 payload (and API cost) down.
const TEACHER_SCREENSHOT_MAX_DIM = 1280;

async function captureScreen() {
  const primary = screen.getPrimaryDisplay();
  const scaleFactor = primary.scaleFactor || 1;
  const trueWidth = Math.round(primary.size.width * scaleFactor);
  const trueHeight = Math.round(primary.size.height * scaleFactor);
  const shrink = Math.min(1, TEACHER_SCREENSHOT_MAX_DIM / Math.max(trueWidth, trueHeight));

  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: Math.round(trueWidth * shrink), height: Math.round(trueHeight * shrink) },
  });
  if (sources.length === 0) return null;
  const source = sources.find((s) => s.display_id === String(primary.id)) || sources[0];
  if (!source || source.thumbnail.isEmpty()) return null;

  return { base64: source.thumbnail.toJPEG(70).toString('base64'), mimeType: 'image/jpeg' };
}

// ---------- teacher mode: proactive nudge ----------
// Mirrors startIdleWatcher's polling shape, but fires the opposite condition:
// only while the user is actively at the keyboard (idle nudges are for when
// they've stepped away). Settings are re-read every tick so toggling the
// feature off in the settings panel takes effect without a restart.
function startTeacherWatcher() {
  teacherTimer = setInterval(() => {
    const settings = loadSettings();
    if (!settings.teacherModeEnabled || !settings.teacherModeProactive) return;

    const intervalMs = (settings.teacherModeIntervalMinutes || 5) * 60_000;
    if (Date.now() - lastTeacherNudgeAt < intervalMs) return;

    const idleSec = powerMonitor.getSystemIdleTime();
    if (idleSec >= 60) return; // nothing to comment on if the user isn't at the screen

    lastTeacherNudgeAt = Date.now();
    win.webContents.send('teacher:trigger');
  }, 15_000);
}

// ---------- IPC ----------
ipcMain.handle('settings:get', () => loadSettings());
ipcMain.handle('settings:set', (_evt, next) => saveSettings(next));

ipcMain.handle('history:get', () => loadHistory());
ipcMain.handle('history:append', (_evt, entries) => appendHistory(entries));
ipcMain.handle('history:clear', () => {
  clearHistory();
  return [];
});

ipcMain.on('mouse:setIgnore', (_evt, ignore) => {
  if (win) win.setIgnoreMouseEvents(ignore, { forward: true });
});

// Manual JS-driven window dragging (see renderer.js). We don't rely on
// -webkit-app-region: drag here because it conflicts with the click-through
// setIgnoreMouseEvents toggling above — the OS never gets a chance to see
// the drag start while the window is in click-through mode.
ipcMain.handle('window:getPosition', () => (win ? win.getPosition() : [0, 0]));
ipcMain.on('window:setPosition', (_evt, { x, y }) => {
  if (win) win.setPosition(Math.round(x), Math.round(y));
});

ipcMain.handle('screen:capture', async () => {
  try {
    return await captureScreen();
  } catch (err) {
    console.error('화면 캡처 실패:', err);
    return null;
  }
});

ipcMain.handle('chat:send', async (_evt, { history, isIdleNudge, isTeacherNudge, screenshot }) => {
  const settings = loadSettings();
  try {
    const result = await chatWithLLM({ settings, history, isIdleNudge, isTeacherNudge, screenshot });
    return result; // { text, emotion }
  } catch (err) {
    console.error('LLM 호출 실패:', err);
    return {
      text: '지금은 생각 회로가 좀 꼬였나봐요... 설정에서 API 키/모델을 확인해줄래요?',
      emotion: 'sad',
      error: String(err && err.message ? err.message : err),
    };
  }
});

ipcMain.handle('tts:synthesize', async (_evt, text) => {
  const settings = loadSettings();
  try {
    return await synthesizeSpeech({ text, settings }); // null => renderer should use browser TTS
  } catch (err) {
    console.error('TTS 호출 실패:', err);
    return { error: String(err && err.message ? err.message : err) };
  }
});

// Used by the "🔊 테스트" button in settings — tests the values currently
// typed in the form, even if the user hasn't hit 저장 yet.
ipcMain.handle('tts:test', async (_evt, { text, overrideSettings }) => {
  const settings = { ...loadSettings(), ...overrideSettings };
  try {
    const result = await synthesizeSpeech({ text, settings });
    return result || { error: '이 값으로는 브라우저 기본 음성이 사용돼요 (클라우드 호출이 필요없는 설정).' };
  } catch (err) {
    console.error('TTS 테스트 실패:', err);
    return { error: String(err && err.message ? err.message : err) };
  }
});

ipcMain.handle('dialog:pickJsonFile', async () => {
  const result = await dialog.showOpenDialog(win, {
    title: '서비스 계정 키 파일 선택',
    properties: ['openFile'],
    filters: [{ name: 'JSON 키 파일', extensions: ['json'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('tts:diagnoseAdc', async (_evt, googleServiceAccountKeyPath) => {
  try {
    return await diagnoseAdc({ googleServiceAccountKeyPath });
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
});

app.whenReady().then(() => {
  allowMicPermission();
  createWindow();
  createTray();
  startIdleWatcher();
  startTeacherWatcher();
  applyAutoStart(loadSettings());
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
