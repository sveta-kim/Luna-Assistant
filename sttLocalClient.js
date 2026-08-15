// Fully offline speech-to-text via Vosk (through vosk-koffi, a Koffi-based
// binding that ships prebuilt native libraries — unlike the original `vosk`
// npm package, which needs node-gyp + a C++ toolchain to build its ffi-napi
// dependency and fails outright on a machine without Visual Studio).
//
// This exists because Chromium's built-in webkitSpeechRecognition needs a
// Google API key baked into the browser build that stock Electron doesn't
// ship, so it fails with "network" errors in most environments. Running
// recognition entirely on-device sidesteps that limitation altogether — no
// cloud service, no API key, no per-request cost, and it keeps working
// offline once the model's been downloaded once.

const path = require('path');
const fs = require('fs');
const https = require('https');

// Mirrors the `voskModel` entries in src/i18n.js's LANGUAGES table (kept as a
// separate copy here since that file is a plain browser global script, not
// something this main-process module can require()).
const VOSK_MODELS = {
  ko: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-ko-0.22.zip', dirName: 'vosk-model-small-ko-0.22' },
  en: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip', dirName: 'vosk-model-small-en-us-0.15' },
  ja: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-ja-0.22.zip', dirName: 'vosk-model-small-ja-0.22' },
  es: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip', dirName: 'vosk-model-small-es-0.42' },
  de: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-de-0.15.zip', dirName: 'vosk-model-small-de-0.15' },
  ru: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-ru-0.22.zip', dirName: 'vosk-model-small-ru-0.22' },
  fr: { url: 'https://alphacephei.com/vosk/models/vosk-model-small-fr-0.22.zip', dirName: 'vosk-model-small-fr-0.22' },
};

function getVoskModelConfig(language) {
  return VOSK_MODELS[language] || VOSK_MODELS.ko;
}

function getModelsRoot(userDataPath) {
  return path.join(userDataPath, 'stt-models');
}

function getModelPath(userDataPath, language) {
  return path.join(getModelsRoot(userDataPath), getVoskModelConfig(language).dirName);
}

// Vosk model directories always contain a "conf" subfolder — a reasonable
// signal that a previous download+extract actually completed, rather than
// just checking the top folder exists (which it would mid-extraction too).
function isModelReady(userDataPath, language) {
  return fs.existsSync(path.join(getModelPath(userDataPath, language), 'conf'));
}

function downloadFile(url, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    const request = (currentUrl, redirectsLeft) => {
      https
        .get(currentUrl, (res) => {
          if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
            res.resume();
            if (redirectsLeft <= 0) {
              reject(new Error('Too many redirects.'));
              return;
            }
            request(res.headers.location, redirectsLeft - 1);
            return;
          }
          if (res.statusCode !== 200) {
            res.resume();
            reject(new Error(`Model download failed (HTTP ${res.statusCode})`));
            return;
          }

          const totalBytes = Number(res.headers['content-length']) || 0;
          let receivedBytes = 0;
          const file = fs.createWriteStream(destPath);
          res.on('data', (chunk) => {
            receivedBytes += chunk.length;
            if (onProgress) onProgress({ receivedBytes, totalBytes });
          });
          res.pipe(file);
          file.on('finish', () => file.close(() => resolve()));
          file.on('error', (err) => {
            fs.unlink(destPath, () => {});
            reject(err);
          });
        })
        .on('error', reject);
    };
    request(url, 5);
  });
}

async function ensureModel(userDataPath, language, onProgress) {
  if (isModelReady(userDataPath, language)) return getModelPath(userDataPath, language);

  const modelCfg = getVoskModelConfig(language);
  const modelsRoot = getModelsRoot(userDataPath);
  fs.mkdirSync(modelsRoot, { recursive: true });
  const zipPath = path.join(modelsRoot, `${modelCfg.dirName}.zip`);

  try {
    await downloadFile(modelCfg.url, zipPath, onProgress);

    const AdmZip = require('adm-zip');
    new AdmZip(zipPath).extractAllTo(modelsRoot, true);
  } finally {
    fs.rm(zipPath, { force: true }, () => {});
  }

  if (!isModelReady(userDataPath, language)) {
    throw new Error('Extracted the model, but the expected folder structure wasn’t found.');
  }
  return getModelPath(userDataPath, language);
}

// The model is ~85MB — load it once and keep it around rather than
// reloading on every single utterance.
let cachedModel = null;
let cachedModelPath = null;

function getModel(modelPath) {
  if (cachedModel && cachedModelPath === modelPath) return cachedModel;
  const { Model, setLogLevel } = require('vosk-koffi');
  setLogLevel(-1); // silence Kaldi's own console spam
  if (cachedModel) cachedModel.free();
  cachedModel = new Model(modelPath);
  cachedModelPath = modelPath;
  return cachedModel;
}

async function transcribePcm({ pcmBase64, sampleRate, userDataPath, language, onProgress }) {
  const { Recognizer } = require('vosk-koffi');
  const modelPath = await ensureModel(userDataPath, language, onProgress);
  const model = getModel(modelPath);

  const rec = new Recognizer({ model, sampleRate: sampleRate || 16000 });
  try {
    // Feeding the entire multi-second buffer to acceptWaveform() in one call
    // silently produces an empty result — the underlying Kaldi decoder
    // expects audio fed incrementally, the way a real streaming caller
    // would. Chunking it (even though we already have the whole recording
    // in hand) is what actually gets it to decode.
    const buffer = Buffer.from(pcmBase64, 'base64');
    const CHUNK_BYTES = 4000;
    for (let offset = 0; offset < buffer.length; offset += CHUNK_BYTES) {
      rec.acceptWaveform(buffer.subarray(offset, offset + CHUNK_BYTES));
    }
    // vosk-koffi's .d.ts claims finalResult() returns { alternatives: [...] },
    // but at runtime (without calling setMaxAlternatives()) it's actually
    // just { text: "..." } — the plain shape vosk_recognizer_final_result()
    // returns. Reading .alternatives here silently returned undefined and
    // masked working recognition as "heard nothing" every time.
    const result = rec.finalResult();
    return (result && result.text) || '';
  } finally {
    rec.free();
  }
}

module.exports = { transcribePcm, ensureModel, isModelReady };
