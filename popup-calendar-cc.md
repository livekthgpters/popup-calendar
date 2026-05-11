# Popup Calendar Plugin — 개발 계획

> Obsidian용 팝업 캘린더 플러그인. 단축키로 캘린더를 열고, 키보드로 날짜를 선택해 일간 노트(Daily Note)를 열 수 있다. 모바일에서는 오른쪽 하단 햄버거 메뉴에서 동일 기능을 제공한다.

---

## 1. 개요 (Overview)

### 핵심 기능
- **데스크톱**: 단축키(예: `Cmd+Shift+D`) → 캘린더 팝업 → 키보드 탐색 → `Enter`(현재 창) / `Cmd+Enter`(새 창)로 일간 노트 열기.
- **모바일**: 오른쪽 하단 햄버거 메뉴 → "Calendar" 항목 → 동일한 캘린더 팝업 → 탭으로 날짜 선택 → 일간 노트 열기.
- 옵시디언 **Daily Notes 코어 플러그인** 또는 **Periodic Notes** 설정(템플릿/폴더/포맷)을 그대로 따르기.

### 비목표 (Non-goals)
- 주간/월간/연간 노트 처리(향후 확장 여지로만 남김).
- 캘린더에 이벤트/일정 표시(파일 존재 여부 dot 표시만 1차 범위).
- 외부 캘린더(Google/iCal) 연동.

---

## 2. 요구사항 (Requirements)

### 2.1 데스크톱
| ID | 요구사항 |
|----|---------|
| D1 | 사용자 정의 가능한 단축키로 캘린더 모달 오픈 (`addCommand` + 기본 핫키 제안) |
| D2 | 모달 오픈 시 오늘 날짜에 포커스 |
| D3 | 화살표 키로 일 단위 이동 (←→↑↓) |
| D4 | `PageUp`/`PageDown`으로 월 단위 이동, `Shift+PageUp/PageDown`으로 연 단위 이동 |
| D5 | `Home`/`End`로 주의 시작/끝 |
| D6 | `T` 키로 오늘로 점프 |
| D7 | `Enter` → 선택 날짜의 일간 노트를 현재 leaf에서 열기 (없으면 템플릿 적용해 생성) |
| D8 | `Cmd+Enter`(macOS) / `Ctrl+Enter`(Win/Linux) → 새 leaf(split)에서 열기 |
| D9 | `Cmd+Shift+Enter` → 새 윈도우에서 열기 (선택사항) |
| D10 | `Esc` → 모달 닫기 |
| D11 | 마우스 클릭/더블클릭으로도 동일 동작 가능 |
| D12 | 노트가 존재하는 날짜는 시각적 마커(dot) 표시 |

### 2.2 모바일
| ID | 요구사항 |
|----|---------|
| M1 | 오른쪽 하단 햄버거(side menu) 안에 "Calendar" 메뉴 항목 노출 |
| M2 | 항목 탭 시 캘린더 모달 오픈 |
| M3 | 날짜 탭 → 현재 leaf에서 일간 노트 열기 |
| M4 | 날짜 롱프레스 → 액션 시트("현재 창에서 열기" / "새 탭에서 열기") |
| M5 | 스와이프(←/→)로 월 이동 |

### 2.3 공통
| ID | 요구사항 |
|----|---------|
| C1 | 일간 노트 폴더/포맷/템플릿은 **Daily Notes** 또는 **Periodic Notes** 설정을 자동 참조 |
| C2 | 한국어/영어 UI(i18n) 1차는 한국어만, 추후 확장 가능 구조 |
| C3 | 라이트/다크 테마 대응 (Obsidian CSS 변수 사용) |
| C4 | 첫 요일(일/월 시작) 설정 (기본: Daily Notes 설정 따름, 없으면 월요일) |

---

## 3. 아키텍처 (Architecture)

```
┌─────────────────────────────────────────────┐
│  main.ts (PopupCalendarPlugin)              │
│  - onload(): command 등록, 리본 아이콘 등록    │
│  - 설정 탭 등록                              │
└──────────────┬──────────────────────────────┘
               │ open()
               ▼
┌─────────────────────────────────────────────┐
│  CalendarModal (extends Modal)              │
│  - 모달 lifecycle                            │
│  - 키 핸들러 바인딩 (keydown)                 │
└──────────────┬──────────────────────────────┘
               │ renders
               ▼
┌─────────────────────────────────────────────┐
│  CalendarView                               │
│  - 월간 그리드 렌더 (HTMLElement)             │
│  - 포커스 상태/하이라이트 관리                 │
│  - 일간 노트 존재 여부 표시                   │
└──────────────┬──────────────────────────────┘
               │ select(date, opts)
               ▼
┌─────────────────────────────────────────────┐
│  dailyNotes.ts                              │
│  - getDailyNote(date) / createDailyNote()   │
│  - openInLeaf(file, mode)                   │
│  - obsidian-daily-notes-interface 래핑      │
└─────────────────────────────────────────────┘
```

### 핵심 클래스
- `PopupCalendarPlugin extends Plugin` — 진입점.
- `CalendarModal extends Modal` — 모달 컨테이너 + 키바인딩.
- `CalendarView` — 캘린더 UI 컴포넌트 (모달과 분리해 모바일 sheet에서 재사용 가능).
- `PopupCalendarSettingTab extends PluginSettingTab` — 설정 UI.

---

## 4. 기술 스택 (Tech Stack)

- **언어**: TypeScript
- **번들러**: esbuild (Obsidian 샘플 플러그인 표준)
- **의존성**:
  - `obsidian` (peer)
  - `obsidian-daily-notes-interface` — Daily Notes/Periodic Notes 설정 조회 및 노트 생성 헬퍼
  - `moment` — Obsidian이 글로벌로 노출하는 모듈 재사용 (별도 설치 X)
- **개발 도구**: `eslint`, `prettier`, `@types/node`, `tslib`

---

## 5. 파일 구조 (File Structure)

```
calendar-plugin/
├── manifest.json
├── package.json
├── tsconfig.json
├── esbuild.config.mjs
├── styles.css
├── versions.json
├── src/
│   ├── main.ts                # 플러그인 진입점
│   ├── CalendarModal.ts       # 모달 + 키 핸들링
│   ├── CalendarView.ts        # 캘린더 그리드 컴포넌트
│   ├── dailyNotes.ts          # 일간 노트 조회/생성/오픈
│   ├── settings.ts            # 설정 모델 & 설정 탭
│   ├── i18n.ts                # 문자열 리소스
│   └── types.ts               # 공용 타입
└── README.md
```

---

## 6. 구현 단계 (Implementation Plan)

### Phase 0 — 프로젝트 셋업 (0.5d)
1. Obsidian Sample Plugin 템플릿 클론 후 메타데이터 교체.
   - `manifest.json`: `id: popup-calendar`, `name: Popup Calendar`, `minAppVersion`, `isDesktopOnly: false`.
2. `obsidian-daily-notes-interface` 추가.
3. esbuild watch / hot-reload 동작 확인 (테스트 볼트에 심볼릭 링크).

### Phase 1 — 캘린더 UI (1d)
1. `CalendarView` 클래스 작성: month grid (요일 헤더 + 6주 × 7일).
2. CSS 변수 기반 스타일 (`styles.css`, `var(--text-normal)` 등).
3. 포커스 셀, 오늘 셀, 이전/다음 달 셀, dot 마커 스타일.
4. 월 이동 버튼(◀ ▶) + 월/연 라벨.

### Phase 2 — 모달 + 키바인딩 (1d)
1. `CalendarModal` 구현, `onOpen()`에서 `CalendarView` 마운트.
2. `keydown` 핸들러:
   - 화살표/PageUp/Down/Home/End/T → 포커스 이동.
   - `Enter` → `openDailyNote(date, 'current')`.
   - `Cmd/Ctrl+Enter` → `openDailyNote(date, 'split')`.
   - `Cmd+Shift+Enter` → `openDailyNote(date, 'window')`.
   - `Esc` → `close()`.
3. 모달 안에서 옵시디언 글로벌 핫키가 새지 않게 `evt.preventDefault()` / `evt.stopPropagation()`.

### Phase 3 — 일간 노트 연동 (0.5d)
1. `obsidian-daily-notes-interface`로 모든 daily note 인덱스 조회.
2. `getOrCreateDailyNote(date)` 구현 — 기존 노트 있으면 반환, 없으면 템플릿 적용해 생성.
3. `openInLeaf(file, mode)`:
   - `current` → `workspace.getLeaf(false).openFile(file)`
   - `split` → `workspace.getLeaf('split').openFile(file)` 또는 `'tab'`
   - `window` → `workspace.getLeaf('window').openFile(file)`
4. 노트 존재 여부 캐싱 → 캘린더 dot 표시.

### Phase 4 — 커맨드 & 리본 (0.5d)
1. `this.addCommand({ id: 'open-popup-calendar', name: '캘린더 열기', callback: () => new CalendarModal(...).open() })`
2. **모바일 햄버거 메뉴 진입점**:
   - `this.addRibbonIcon('calendar', 'Calendar', () => modal.open())`
   - 모바일에서는 ribbon icon이 우측 하단 햄버거(메뉴 시트) 안에 자동 노출됨.
3. 기본 핫키 권고 (사용자가 Hotkeys 설정에서 변경 가능).

### Phase 5 — 모바일 UX 다듬기 (0.5d)
1. 터치 타깃 크기(>= 40px) 확보.
2. 스와이프 제스처(`touchstart`/`touchend`)로 월 이동.
3. 롱프레스 → 액션 시트(`Menu` API).
4. `isMobile` 분기 → 키바인딩 힌트 숨김.

### Phase 6 — 설정 (0.5d)
- 첫 요일(일/월).
- Enter/Cmd+Enter 동작 모드 사용자 정의(예: split vs tab).
- dot 표시 on/off.
- Periodic Notes 우선 vs Daily Notes 코어 우선.

### Phase 7 — 테스트 & 마무리 (0.5d)
1. 데스크톱(Mac/Win) + 모바일(iOS/Android)에서 수동 테스트.
2. 엣지 케이스: 일간 노트 비활성, 템플릿 미설정, 미래/과거 100년, DST/타임존.
3. README 작성, 스크린샷/GIF.
4. `manifest.json` 버전 태깅, `versions.json` 업데이트, GitHub Release.

**총 소요(추정): 약 4.5일**

---

## 7. 핵심 Obsidian API

| 용도 | API |
|------|-----|
| 모달 | `Modal` 클래스 (`onOpen`, `onClose`) |
| 커맨드 등록 | `Plugin.addCommand({ id, name, hotkeys?, callback })` |
| 리본/모바일 메뉴 | `Plugin.addRibbonIcon(icon, title, cb)` |
| 설정 탭 | `PluginSettingTab` |
| 노트 열기 | `app.workspace.getLeaf(newLeaf)` + `leaf.openFile(file)` |
| 새 윈도우 | `app.workspace.getLeaf('window')` |
| 컨텍스트 메뉴 | `Menu` 클래스 |
| 플랫폼 분기 | `Platform.isMobile`, `Platform.isMacOS` |
| 날짜 처리 | `window.moment` (Obsidian 글로벌) |
| Daily Notes 연동 | `obsidian-daily-notes-interface`의 `getAllDailyNotes`, `getDailyNote`, `createDailyNote` |

---

## 8. 엣지 케이스 & 위험요소

- **Daily Notes 코어 플러그인 비활성** → 폴백 안내 + 기본 폴더/포맷으로 생성 옵션.
- **Periodic Notes 플러그인 사용자** → 해당 API 우선 사용.
- **템플릿 없는 경우** → 빈 노트 생성.
- **모바일 키보드 단축키 부재** → 키바인딩 힌트 숨김, 탭/롱프레스 UX 강화.
- **모달 안에서 옵시디언 글로벌 핫키 충돌** → `evt.stopPropagation()` + scope 사용.
- **타임존/DST**: 모든 날짜 비교는 `moment().startOf('day')` 기준.
- **첫 요일 설정 차이**: Obsidian 코어 설정 `(this.app as any).vault.getConfig('weekStart')` 참고.

---

## 9. 테스트 체크리스트

- [ ] 단축키로 모달 열림
- [ ] 화살표/PageUp/Down/Home/End/T 동작
- [ ] Enter → 현재 leaf에서 열림
- [ ] Cmd+Enter → 새 leaf에서 열림
- [ ] 존재하지 않는 날짜 → 템플릿으로 새 노트 생성
- [ ] dot 마커 정확성 (일간 노트 폴더 변경 시 갱신)
- [ ] 모바일 햄버거 메뉴에 "Calendar" 항목 존재
- [ ] 모바일에서 모달이 화면에 잘리지 않음
- [ ] 다크/라이트 테마 모두 가독성 OK
- [ ] 첫 요일 설정 반영

---

## 10. 릴리스

1. GitHub repo 생성 (`popup-calendar`).
2. Release에 `main.js`, `manifest.json`, `styles.css` 첨부.
3. (선택) Obsidian Community Plugin 등록 PR — `obsidianmd/obsidian-releases` 저장소에 항목 추가.
4. README에 GIF 데모, 설치 방법, 단축키 기본값, 설정 옵션 명시.

---

## 11. 향후 확장 아이디어

- 주간/월간/연간 노트 탭 추가.
- 캘린더에서 노트 미리보기 (hover preview).
- 색상 태그 / 노트 종류별 마커.
- 외부 캘린더(ICS) 읽어오기.
- 검색바 + 자연어 입력("내일", "지난주 금요일").
