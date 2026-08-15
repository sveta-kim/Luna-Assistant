# 루나 — 데스크톱 AI 동반자 (말풍선 + 음성 버전)

화면 구석에 캐릭터가 상주해요. 채팅창이 따로 열리지 않고, 캐릭터 머리 위로
**말풍선**이 떴다가 몇 초 뒤 자연스럽게 사라져요. 마이크 버튼으로 **음성 대화**도
가능하고, 캐릭터 응답은 **음성(TTS)**으로 읽어줘요. UI·음성 인식·음성 합성·AI
응답까지 전부 **한국어, English, 日本語, Español, Deutsch, Русский, Français**
7개 언어를 지원해요 (⚙ 설정 → 언어).

## 1. 설치 & 실행

개발 중 바로 확인하려면:

```bash
cd desktop-companion
npm install
npm start
```

기존에 이미 `npm install`을 하셨더라도, TTS/STT 기능들 때문에 `msedge-tts`,
`@google-cloud/text-to-speech`, `google-auth-library`, `vosk-koffi`, `adm-zip`
패키지가 추가로 필요해요. **`npm install`을 한 번 더 실행**해주세요.

화면 오른쪽 아래에 캐릭터가 뜹니다.

## 1-1. 매번 명령어 안 치고 쓰고 싶다면 — 설치형 .exe 만들기

터미널 없이 더블클릭만으로 쓰고 싶으시면, 진짜 설치 파일(.exe)을 만들 수 있어요:

```bash
npm install
npm run dist
```

빌드가 끝나면 `dist` 폴더 안에 `루나 Setup 0.1.0.exe` 같은 설치 파일이 생겨요.
그 파일을 실행하면:
- 시작 메뉴 / 바탕화면에 "루나" 바로가기가 생겨요.
- 그 다음부턴 **터미널 없이 바로가기만 더블클릭**하면 실행돼요.
- 설정 → "컴퓨터 켤 때 자동 실행"을 켜두면, 컴퓨터를 켤 때마다 자동으로 루나가
  떠 있어서 아예 실행조차 할 필요가 없어져요. (이 옵션은 개발 모드(`npm start`)가
  아니라 **설치된 .exe에서만** 정상 동작해요.)

`npm run pack`으로 설치 파일 없이 압축 풀린 실행 폴더만 빠르게 만들어볼 수도 있어요
(`dist/win-unpacked/루나.exe`) — 배포하지 않고 로컬에서만 빨리 테스트할 때 유용해요.

**참고**: `npm run dist`는 Windows에서 실행해야 Windows용 설치 파일이 만들어져요
(Mac/Linux에서 빌드하려면 별도 설정이 더 필요해요).


## 2. 사용법

- **캐릭터 클릭** — 말풍선이 없을 때 클릭하면 텍스트 입력창이 나와요.
- **🎤 마이크 / ⌨ 키보드 / 📜 대화 이력 / ⚙ 설정 버튼** — 평소엔 숨겨져 있고, 캐릭터
  근처에 마우스를 올리면 나타나요.
  - 🎤: 누르면 듣기 시작, 말이 끝나면 자동으로 인식된 텍스트를 보내요.
  - ⌨: 텍스트 입력창을 바로 띄워요.
  - 📜: 지금까지 나눈 대화를 스크롤해서 볼 수 있어요 (재실행해도 남아있어요 —
    최근 300개까지 저장). "전체 삭제"로 지울 수 있어요.
  - ⚙: 페르소나, API 키/로컬 모델, 목소리, 유휴 감지, 크기 등을 조절해요.
- 말풍선은 루나가 말하는 동안 계속 떠 있다가, **음성이 다 끝난 뒤 1초 후** 자연스럽게
  사라져요 (목소리를 꺼뒀다면 글자 수에 맞춰 자동으로 사라져요). 말풍선을 클릭하면
  바로 사라지고 읽던 음성도 멈춰요.
- 대화 이력/설정 창이나 입력창이 열려 있을 때 **Esc**를 누르면 바로 닫혀요.

## 3. 언어 설정 (다국어 지원)

⚙ 설정 맨 위의 "언어" 드롭다운 하나로 아래가 전부 한 번에 바뀌어요:

| 지원 언어 | UI | 음성 인식(STT) | 음성 합성(TTS) 기본 목소리 | AI 응답 언어 |
|---|---|---|---|---|
| 한국어 | ✅ | ✅ | Edge: SunHi / Google: Neural2-A | ✅ |
| English | ✅ | ✅ | Edge: Jenny / Google: Neural2-C | ✅ |
| 日本語 | ✅ | ✅ | Edge: Nanami / Google: Neural2-B | ✅ |
| Español | ✅ | ✅ | Edge: Elvira / Google: Neural2-A | ✅ |
| Deutsch | ✅ | ✅ | Edge: Katja / Google: Neural2-A | ✅ |
| Русский | ✅ | ✅ | Edge: Svetlana / Google: Wavenet-A | ✅ |
| Français | ✅ | ✅ | Edge: Denise / Google: Neural2-A | ✅ |

- 언어를 바꾸면 설정 화면이 그 자리에서 바로 그 언어로 바뀌어요 (저장하지 않고
  닫으면 원래 언어로 되돌아가요).
- 목소리(Edge/Google TTS)와 마이크 인식 언어도 자동으로 같이 바뀌어요 — 다만
  이미 직접 다른 목소리 이름을 입력해뒀다면 그 값은 그대로 유지돼요 (기본값일
  때만 자동으로 맞춰줘요).
- 로컬 STT(Vosk)는 **언어마다 별도 모델**을 처음 한 번 내려받아요 (38~50MB 정도,
  한국어만 예외로 약 83MB). 아래 6번 STT 섹션 참고하세요.
- AI가 대화하는 언어도 이 설정을 따라가요 — 페르소나(성격 설정) 문구 자체는
  번역되지 않고 그대로지만, 실제 대답은 선택한 언어로 나와요.

## 4. 목소리(TTS) 엔진 — 품질이 별로면 바꾸세요

⚙ 설정의 "목소리 엔진"에서 5개 중 고를 수 있어요:

| 엔진 | 품질 | 비용 | 설정 |
|---|---|---|---|
| **Microsoft Edge 음성** | 좋음 (Neural) | **완전 무료, 키 불필요** | 목소리 이름만 |
| 브라우저 기본 | 낮음 (OS 내장 음성 그대로) | 무료 | 별도 키 불필요 |
| ElevenLabs | 가장 자연스러움 | 무료 매달 1만자, 이후 유료 | API 키 + Voice ID |
| OpenAI TTS | 자연스러움 | 유료 | API 키 + 목소리 선택 |
| Google Cloud TTS | 좋음 | 무료 매달 100만자, 이후 유료 | API 키 + 목소리 이름 |

**기본값은 Microsoft Edge 음성이에요** — 가입도 API 키도 필요 없이 바로 꽤 자연스러운
목소리를 들을 수 있어요. 목소리 이름은 ⚙ 설정의 "언어"에 맞춰 자동으로 바뀌어요
(예: 한국어는 `ko-KR-SunHiNeural`, English는 `en-US-JennyNeural` 등 — 3번
"언어 설정" 표 참고). 직접 다른 이름을 입력해두면 그 값이 유지돼요.

목소리 속도와 음량도 설정에서 슬라이더로 조절할 수 있어요 (속도는 브라우저 기본
엔진에만 적용돼요).

⚠️ 다만 이건 Microsoft가 공식 제공하는 API가 아니라, Edge 브라우저의 "소리 내어 읽기"
기능이 쓰는 내부 엔드포인트를 가져다 쓰는 **비공식 방식**이에요(`msedge-tts` 패키지).
그래서:
- 언젠가 예고 없이 막힐 수 있어요.
- 상업적/대량 사용에는 적합하지 않아요 (개인 용도로 가볍게 쓰는 정도가 안전해요).
- 잘 안 되면 설정에서 다른 엔진(ElevenLabs 무료 플랜이나 Google Cloud TTS 무료
  티어)으로 바꿔주세요 — 둘 다 공식 API라 더 안정적이에요.

새로 추가된 기능이라 **`npm install`을 다시 한번 실행**해야 `msedge-tts` 패키지가
설치돼요.

더 확실한 무료 옵션을 원하시면:
- **ElevenLabs**: https://elevenlabs.io 가입 → API 키 발급 → Voice Library에서
  마음에 드는 목소리 선택 후 Voice ID 복사해서 설정에 붙여넣기. (매달 1만자 무료)
- **Google Cloud TTS**: Google Cloud Console에서 Text-to-Speech API 활성화 후
  키 발급. 목소리 이름은 언어에 맞는 Neural2 계열을 추천해요 (예: `ko-KR-Neural2-A`,
  `en-US-Neural2-C` 등 — 언어를 바꾸면 기본값이 자동으로 맞춰져요). (매달 100만자
  무료, 가입 시 카드 등록은 필요하지만 무료 한도 내에선 과금되지 않아요)

  **조직 정책상 API 키가 막혀 있고 ADC만 허용된다면**: 설정에서 "인증 방식"을
  "서비스 계정 (ADC)"로 바꾸세요.
  1. GCP 콘솔 → IAM 및 관리자 → 서비스 계정에서 새 서비스 계정을 만들고
     "Cloud Text-to-Speech User" 역할을 부여하세요.
  2. 그 서비스 계정에서 키(JSON)를 새로 만들어 다운로드하세요.
  3. 설정의 "찾아보기" 버튼으로 그 JSON 파일을 선택하세요.
  4. 파일을 지정하지 않으면 시스템의 `GOOGLE_APPLICATION_CREDENTIALS` 환경변수나
     `gcloud auth application-default login`으로 로그인된 기본 인증을 그대로 써요
     (이미 그렇게 설정되어 있다면 파일 선택 없이도 바로 동작해요).

  내부적으로 공식 `@google-cloud/text-to-speech` 클라이언트 라이브러리를 써서
  Google이 권장하는 방식 그대로 인증해요.

  ### 파일을 안 넣었는데 자동으로 안 잡힌다면

  "🔍 ADC 상태 확인" 버튼을 눌러보세요 — Google 인증 라이브러리가 실제로 어디를
  찾고 있고 뭘 찾았는지(또는 못 찾았는지) 그대로 보여줘요. 자주 있는 원인들:

  - **`gcloud auth login`과 `gcloud auth application-default login`은 서로 다른
    거예요.** 전자는 `gcloud` 명령어 도구 자체의 로그인이고, ADC 파일은 후자로만
    만들어져요. `gcloud auth application-default login`을 실행했는지 확인하세요.
  - **환경변수는 그 환경변수를 설정한 바로 그 터미널/셸에서 앱을 켰을 때만
    적용돼요.** 다른 터미널 창이나 바탕화면 아이콘으로 앱을 켜면 안 보여요.
    시스템 환경변수로 영구 등록했다면 터미널을 새로 열거나 재부팅 후 다시
    시도해보세요.
  - **할당량 프로젝트(quota project)가 없으면** 인증은 성공해도 실제 API 호출이
    막힐 수 있어요. `gcloud auth application-default set-quota-project 프로젝트ID`
    로 지정해주세요.
  - 사용 중인 프로젝트에서 **Text-to-Speech API 자체가 활성화되어 있는지**,
    사용 중인 계정에 **"Cloud Text-to-Speech User" 권한**이 있는지도 확인하세요.

- **OpenAI TTS**: 기존에 입력한 Anthropic 키와 별개로, OpenAI API 키가 따로 필요해요.

내부적으로 이 호출은 전부 **메인 프로세스**(`ttsClient.js`)에서 이뤄지기 때문에
렌더러의 CSP 제한과 무관하게 바로 동작해요. 클라우드 TTS 호출이 실패하면(키가
없거나 오류가 나면) 자동으로 브라우저 기본 음성으로 조용히 대체돼요.

## 5. OS 음성 (브라우저 기본 TTS) 안내

브라우저 기본을 계속 쓰신다면 `window.speechSynthesis`(Chromium 내장)를 사용해서
별도 API 키 없이 동작해요. 다만 **운영체제에 선택한 언어의 음성이 설치되어 있어야**
해요.

- **Windows 10/11**: 설정 → 시간 및 언어 → 음성 → 해당 언어 음성 추가(언어팩 설치)
  필요.
- 이 경로로는 품질 개선에 한계가 있어요 — 자연스러운 목소리가 필요하면 위의
  클라우드 TTS 엔진으로 바꾸는 걸 추천해요.

## 6. 음성 인식 (STT) 안내

⚙ 설정의 "음성 인식(STT) 엔진"에서 3개 중 고를 수 있어요:

| 엔진 | 안정성 | 비용 | 마이크 장치 선택 |
|---|---|---|---|
| 브라우저 기본 | 낮음 (환경에 따라 자주 실패) | 무료 | 불가 (항상 시스템 기본 마이크) |
| **로컬 오프라인 모델 (Vosk)** | 높음, 완전 오프라인 | **완전 무료** | 가능 |
| OpenAI Whisper API | 매우 높음 | 유료 | 가능 |

**추천: 로컬 오프라인 모델**이에요. 브라우저 내장 음성인식(`webkitSpeechRecognition`)은
Chromium이 음성 인식 서버에 접속할 때 필요한 구글 전용 API 키가 일반 Electron 빌드에는
없어서, 마이크나 권한 문제가 아니라 **거의 항상 `network` 에러로 실패**해요 — 이건
Electron의 구조적인 한계예요.

### 로컬 오프라인 모델 (Vosk) — 기본 추천

- 완전히 컴퓨터 안에서 인식돼요. 인터넷도, API 키도, 사용료도 필요 없어요.
- 처음 마이크를 쓸 때(또는 설정에서 "📦 모델 지금 받기" 버튼으로 미리) **선택한
  언어의 모델**을 자동으로 내려받아요 (언어마다 별도 모델 — 한국어는
  `vosk-model-small-ko-0.22` 약 83MB, 나머지 언어는 38~50MB 정도). 다운로드
  진행률이 화면에 표시돼요. 모델은 `%APPDATA%/luna-desktop-companion/stt-models`에
  저장되고, 그 뒤로는 계속 오프라인으로 동작해요. 언어를 바꾸면 그 언어의 모델을
  새로 받아요 (이미 받은 언어는 다시 받지 않아요).
- 내부적으로 `vosk-koffi`(프리빌트 바이너리 기반이라 Visual Studio 같은 C++ 빌드
  도구 없이도 설치돼요)를 써요.
- 클라우드 엔진보다 인식 정확도가 조금 떨어질 수 있어요 (특히 짧은 인사말 등).

### OpenAI Whisper API

- 가장 정확하지만 유료예요. OpenAI API 키가 필요해요 (비워두면 대화용으로 이미
  입력한 OpenAI 키를 그대로 써요).

### 마이크 장치 선택

로컬 모델과 Whisper API 엔진에서는 ⚙ 설정의 "마이크 장치" 드롭다운으로 특정
마이크를 지정할 수 있어요. 브라우저 기본 엔진은 표준 Web Speech API 자체의 제약으로
항상 시스템 기본 마이크만 써요.

### 마이크가 아예 반응이 없다면

⚙ 설정 → STT 섹션의 "🎤 마이크 권한 테스트" 버튼을 눌러보세요.
- ✅가 뜨면 마이크 권한은 문제없는 거예요 (이 앱은 Electron 세션에서 마이크 권한을
  자동으로 허용해요 — 앱 안에서 따로 "허용" 버튼을 누를 일이 없어요).
- ❌ `NotAllowedError`가 뜨면 Windows 설정 → 개인정보 및 보안 → 마이크에서 이
  앱(데스크톱 앱)의 마이크 접근이 허용되어 있는지 확인해주세요.

### (실험적) 브라우저 기본 엔진에 구글 API 키 넣어보기

브라우저 기본 STT가 실패하는 근본 원인(구글 전용 API 키 부재)을 우회해보는 비공식
방법이에요. ⚙ 설정 → STT 엔진을 "브라우저 기본"으로 두면 구글 API 키 입력란이
나와요. Google Cloud Console에서 발급받은 일반 API 키를 넣고 **앱을 완전히
재시작**하면 될 수도 있어요. 다만 공식적으로 지원되는 방법이 아니라서 안 될 수도
있고, 언제든 막힐 수 있어요 — 안 되면 위의 로컬 모델이나 Whisper API를 쓰세요.

## 7. 선생님 모드 — 화면을 보고 설명해주기

⚙ 설정에서 **"👩‍🏫 선생님 모드"**를 켜면, 말을 걸 때마다 루나가 그 순간의 화면을
같이 캡처해서 함께 봐요. 화면 속 내용에 대해 설명을 요청하면 설명해주고, 눈에 띄는
실수나 오류가 있으면 다정하게 짚어줘요.

- **스스로도 화면을 보고 먼저 말 걸기** 하위 옵션을 켜면, 사용자가 자리에 있을 때
  (유휴 상태가 아닐 때) 몇 분 간격(설정 가능, 기본 5분)으로 알아서 화면을 보고 짧게
  코멘트해요. 이 옵션을 끄면 사용자가 먼저 말을 걸 때만 화면을 참고해요.
- 화면 캡처는 매 요청마다 지금 설정된 LLM 제공자에게 이미지로 전송돼요 —
  **비전(이미지) 인식을 지원하는 모델**이 필요해요 (Claude, GPT-4o, Gemini 등).
  로컬 Ollama 모델은 대부분 이미지를 지원하지 않아요.
- 전송 용량을 줄이려고 화면은 최대 1280px로 축소해서 보내요.

## 8. 캐릭터 이미지 바꾸기

캐릭터는 순수 이미지 기반이에요. `assets/character/` 폴더 안의 파일을 **같은
이름으로 덮어쓰기만 하면** 코드 수정 없이 바로 적용돼요. 지금은 색깔 원 + 글자로
된 자리표시자 이미지가 들어있어요.

| 파일명 | 언제 보이나요 |
|---|---|
| `calm.png` | 평온할 때 (기본 상태) |
| `happy.png` | 기쁠 때 |
| `excited.png` | 신났을 때 |
| `thinking.png` | 생각 중일 때 (응답 기다리는 동안) |
| `sad.png` | 속상할 때 |
| `sleepy.png` | 졸릴 때 |
| `listening.png` | 마이크로 듣고 있을 때 |
| `talking.png` | (선택) 말하는 동안 입 벌린 프레임 — `calm.png` 등과 0.26초 간격으로 번갈아 보여줘서 간단한 입 움직임 효과를 내요. 없어도 캐릭터가 살짝 통통 튀는 효과는 그대로 남아요. |

**권장 사양**: PNG 또는 SVG, 정사각형에 가까운 비율, 배경 투명. 세로가 좀 더 긴
편(가로 96px : 세로 108px 비율)이 자연스러워요. 파일이 깨져 있거나 없으면
자동으로 `calm.png`로 대체돼서 화면이 깨지지 않아요.

몸 색과 별개로, 캐릭터 뒤에 감정 색이 은은하게 빛나는 "글로우" 효과는 이미지와
무관하게 계속 남아있어요 (`src/styles.css`의 `.char-glow`) — 원하시면 이 부분도
끄거나 색을 조정할 수 있어요.

## 9. API 키 / 로컬 모델 설정

⚙ 설정 패널에서 4가지 중 골라요:

- **Claude API**: Anthropic API 키 입력 (https://console.anthropic.com)
- **OpenAI 호환 API**: OpenAI뿐 아니라 **OpenRouter, Groq, Together, DeepSeek,
  Perplexity, Mistral** 등 대부분의 서비스가 이 형식(OpenAI Chat Completions
  호환)을 지원해요. 각 서비스의 Base URL과 API 키만 바꿔 끼우면 돼요. 예:
  - OpenAI: `https://api.openai.com/v1`
  - OpenRouter: `https://openrouter.ai/api/v1`
  - Groq: `https://api.groq.com/openai/v1`
- **Google Gemini**: Google AI Studio에서 발급한 API 키 입력
- **로컬 모델(Ollama)**: [Ollama](https://ollama.com) 설치 후 `ollama pull llama3.1` 등으로
  모델을 받고, 주소/모델명 입력

설정은 `%APPDATA%/luna-desktop-companion/settings.json`(Windows 기준)에 저장돼요.
API 키가 평문 저장되니 공용 PC에서는 주의하세요.

### 목록에 없는 서비스나 자체 서버를 쓰고 싶다면

보안을 위해 `src/index.html`에 요청 가능한 도메인을 미리 허용 목록(CSP)으로
막아뒀어요. "OpenAI 호환 API"에서 목록에 없는 도메인(예: 사내 서버, 다른
클라우드 제공자)을 Base URL로 넣으면 요청이 막힐 수 있어요. 이럴 땐
`src/index.html` 상단의 아래 줄에 그 도메인을 추가해주세요:

```html
<meta http-equiv="Content-Security-Policy" content="... connect-src https://api.anthropic.com https://api.openai.com ... 여기에추가할도메인 ...">
```


## 파일 구조

```
main.js             Electron 메인 — 투명/항상위 창, 트레이, 마이크 권한 자동 허용, 화면 캡처,
                     유휴/선생님 모드 타이머, IPC, 창 위치 저장, DevTools 처리
preload.js            렌더러 IPC 브리지
llmClient.js          Anthropic / OpenAI 호환 / Google Gemini / Ollama 호출 + 감정 JSON 파싱 +
                     선생님 모드용 화면 이미지 첨부
ttsClient.js           Microsoft Edge(무료) / ElevenLabs / OpenAI TTS / Google Cloud TTS 음성 합성
sttClient.js           OpenAI Whisper API 음성 인식
sttLocalClient.js      Vosk 기반 완전 오프라인 음성 인식 (언어별 모델 자동 다운로드)
persona.default.json  최초 실행 시 복사되는 기본 설정 (음성/제공자/STT/선생님 모드 옵션 포함)
src/index.html         캐릭터 + 말풍선 + 입력창 + 컨트롤 + 설정 모달 + 대화 이력 모달
src/styles.css         디자인 토큰, 무드별 글로우 색, 말풍선/입력창/모달 스타일
src/i18n.js            7개 언어 UI 문자열 + 언어별 STT/TTS 설정 테이블, t()/적용 헬퍼
src/renderer.js         말풍선 표시, STT/TTS, 화면 캡처 전송, 무드→이미지 매핑, 드래그, 유휴 트리거
assets/character/       캐릭터 무드별 이미지 (여기 파일만 바꾸면 캐릭터 교체됨)
assets/tray.png         트레이 아이콘
build/icon.ico           설치 파일(.exe)의 아이콘
```

## 다음 단계 (아직 미구현)

- MCP 서버 연동으로 캐릭터가 연결된 앱(노션, 슬랙 등)을 직접 다루게 하기
- 컴퓨터 사용(Computer Use) 에이전트 붙여서 화면을 보고 직접 조작하게 하기
- 캐릭터별 커스텀 일러스트/스프라이트로 교체 (지금은 순수 CSS 블롭)
