# Popup Calendar Daily Note Plugin 계획

## 목표

Obsidian에서 단축키 또는 모바일 메뉴를 통해 작은 캘린더 팝업을 열고, 키보드로 날짜를 선택한 뒤 해당 날짜의 Daily note를 여는 플러그인을 만든다.

핵심 동작은 다음과 같다.

- 데스크톱: 등록된 명령어와 단축키로 캘린더 팝업을 연다.
- 캘린더 팝업: 방향키로 날짜를 이동하고, 월 단위 이동도 키보드로 지원한다.
- `Enter`: 선택한 날짜의 Daily note를 현재 탭에서 연다.
- `Mod+Enter`: 선택한 날짜의 Daily note를 새 창 또는 새 leaf에서 연다. macOS에서는 `Cmd+Enter`, Windows/Linux에서는 `Ctrl+Enter`로 동작한다.
- 모바일: 오른쪽 하단 메뉴에서 실행할 수 있도록 모바일 전용 `calendar` 명령을 추가하고, 동일한 캘린더 팝업을 연다.

## 문서 확인 메모

Obsidian 개발자 문서는 `ctx7`로 확인했다.

- `this.addCommand(...)`로 명령어와 기본 단축키를 등록할 수 있다.
- `Command.mobileOnly`를 사용하면 모바일 전용 명령을 만들 수 있다.
- `Modal`, `SuggestModal`, `FuzzySuggestModal` 기반으로 팝업 UI를 만들 수 있다.
- `this.addRibbonIcon(...)`으로 리본 액션을 추가할 수 있다.
- `app.workspace.getLeaf(...)`와 `WorkspaceLeaf.openFile(...)`로 파일을 현재 탭, 새 탭, split, popout window 등에 열 수 있다.

## 플러그인 구조

초기 구현은 Obsidian sample plugin 구조를 따른다.

```text
calendar-plugin/
  manifest.json
  package.json
  tsconfig.json
  esbuild.config.mjs
  versions.json
  src/
    main.ts
    calendar-modal.ts
    daily-note.ts
    settings.ts
    date-utils.ts
  styles.css
```

각 파일의 역할은 다음과 같다.

- `src/main.ts`: 플러그인 진입점, 명령어 등록, 모바일/데스크톱 진입점 등록, 설정 로드.
- `src/calendar-modal.ts`: 캘린더 팝업 UI, 포커스 관리, 키보드 이벤트 처리.
- `src/daily-note.ts`: 날짜를 Daily note 경로로 변환하고, 파일이 없으면 생성한 뒤 여는 로직.
- `src/settings.ts`: Daily note 폴더, 파일명 포맷, 새 창 열기 방식 등 설정.
- `src/date-utils.ts`: 날짜 계산, 월 이동, 주 시작 요일, 포맷 유틸.
- `styles.css`: 캘린더 그리드, 선택 상태, 오늘 표시, 모바일 레이아웃.

## 설정 정책

Obsidian의 Core Daily notes 설정을 직접 읽는 것은 내부 API 의존이 생길 수 있으므로, 1차 버전에서는 플러그인 자체 설정을 둔다.

기본값은 Obsidian Daily notes 기본값에 가깝게 둔다.

- Daily note folder: 빈 값이면 vault root
- Date format: `YYYY-MM-DD`
- Template file: 선택 사항
- Week starts on: `locale`, `sunday`, `monday`
- Open with `Mod+Enter`: `window`, `split`, `tab` 중 선택
- Create missing daily note: 기본 `true`

추후 개선으로 Core Daily notes 플러그인의 설정을 감지해 가져오는 옵션을 추가할 수 있다. 단, 내부 플러그인 API 변경 가능성이 있으므로 명시적 fallback이 필요하다.

## 명령어와 진입점

`main.ts`에서 다음 명령을 등록한다.

```ts
this.addCommand({
  id: 'open-popup-calendar',
  name: 'Open popup calendar',
  hotkeys: [{ modifiers: ['Mod'], key: 'd' }],
  callback: () => this.openCalendarModal(),
});

this.addCommand({
  id: 'open-popup-calendar-mobile',
  name: 'Calendar',
  mobileOnly: true,
  callback: () => this.openCalendarModal(),
});
```

주의할 점:

- 기본 단축키는 충돌 가능성이 있으므로 초기값을 보수적으로 선택하거나 비워 둘 수 있다.
- 사용자는 Obsidian 설정에서 원하는 단축키를 직접 지정할 수 있어야 한다.
- 모바일의 오른쪽 하단 햄버거 메뉴는 Obsidian이 명령어를 노출하는 방식에 따라 달라질 수 있으므로, 모바일 전용 command 이름을 짧게 `Calendar`로 등록한다.
- 모바일 메뉴 노출이 기기나 Obsidian 버전에 따라 제한되면 `addRibbonIcon('calendar-days', 'Calendar', ...)`를 fallback 진입점으로 제공한다.

## 캘린더 모달 UX

`Modal`을 상속한 `CalendarModal`을 만든다.

상태:

- `visibleMonth`: 현재 표시 중인 월
- `selectedDate`: 키보드로 선택된 날짜
- `today`: 오늘 날짜
- `settings`: 폴더, 날짜 포맷, 주 시작 요일

키보드 동작:

- `ArrowLeft`: 하루 전
- `ArrowRight`: 하루 후
- `ArrowUp`: 7일 전
- `ArrowDown`: 7일 후
- `PageUp`: 이전 달
- `PageDown`: 다음 달
- `Home`: 표시 중인 주의 첫날
- `End`: 표시 중인 주의 마지막 날
- `Enter`: 현재 탭에서 Daily note 열기
- `Mod+Enter`: 설정에 따라 새 창, split, 또는 새 탭에서 Daily note 열기
- `Escape`: 닫기

렌더링:

- 7열 캘린더 그리드로 구성한다.
- 오늘, 선택 날짜, 현재 월이 아닌 날짜를 시각적으로 구분한다.
- 날짜 버튼에는 `aria-selected`, `aria-current="date"`를 부여한다.
- 모달이 열리면 선택 날짜 버튼에 포커스를 둔다.
- 모바일에서는 터치 가능한 크기를 확보하고, 팝업 폭을 화면에 맞춘다.

## Daily note 열기 로직

`daily-note.ts`의 주요 함수는 다음과 같이 설계한다.

```ts
async function openDailyNote(app: App, date: Date, mode: OpenMode, settings: PluginSettings): Promise<void>
```

처리 순서:

1. 설정의 날짜 포맷으로 파일명을 만든다.
2. 설정의 Daily note 폴더와 결합해 vault path를 만든다.
3. `app.vault.getAbstractFileByPath(path)`로 기존 파일을 찾는다.
4. 파일이 없고 `createMissingDailyNote`가 true이면 `app.vault.create(path, initialContent)`로 생성한다.
5. 파일이 없고 자동 생성이 꺼져 있으면 `Notice`를 표시하고 종료한다.
6. `mode`에 맞는 leaf를 가져온다.
7. `leaf.openFile(file, { active: true })` 또는 Obsidian API에 맞는 open state로 파일을 연다.

열기 모드:

- 현재 탭: `app.workspace.getLeaf(false)`
- 새 탭: `app.workspace.getLeaf('tab')`
- split: `app.workspace.getLeaf('split')`
- 새 창: `app.workspace.getLeaf('window')`

`Mod+Enter`의 기본값은 사용자 요구에 맞춰 `window`로 둔다. 단, 모바일에서는 popout window가 지원되지 않을 수 있으므로 `tab` 또는 현재 leaf로 fallback한다.

## 날짜 포맷 구현

1차 버전에서는 `moment`를 우선 사용한다. Obsidian 플러그인 환경에서는 `moment`가 널리 쓰이며, Daily notes 포맷과도 맞추기 쉽다.

```ts
const fileName = moment(date).format(settings.dateFormat);
```

파일 경로 생성 시 주의할 점:

- 폴더가 비어 있으면 `YYYY-MM-DD.md`
- 폴더가 있으면 `Daily/YYYY-MM-DD.md`
- 중복 슬래시를 제거한다.
- 파일명에 Obsidian에서 사용할 수 없는 문자가 들어가지 않도록 검증한다.

## 모바일 대응

모바일에서는 동일한 `CalendarModal`을 재사용한다.

모바일 전용 고려사항:

- `Platform.isMobile`로 모바일 환경을 감지한다.
- `Mod+Enter`가 물리 키보드에서만 의미 있으므로, 날짜 선택 후 하단에 현재 탭 열기와 새 탭 열기 버튼을 제공한다.
- popout window가 불가능한 환경에서는 새 탭 또는 현재 탭으로 fallback한다.
- 오른쪽 하단 메뉴 노출을 위해 모바일 전용 command를 등록하고, 노출이 불안정하면 ribbon icon도 함께 제공한다.

## 구현 단계

1. Obsidian sample plugin 기반으로 프로젝트를 초기화한다.
2. `manifest.json`에 플러그인 ID, 이름, 최소 앱 버전을 설정한다.
3. `main.ts`에서 설정 로드와 command 등록을 구현한다.
4. `CalendarModal`의 정적 캘린더 렌더링을 구현한다.
5. 날짜 이동 키보드 이벤트를 붙인다.
6. `Enter`와 `Mod+Enter`에서 `openDailyNote`를 호출한다.
7. 파일 생성, 폴더 생성, 템플릿 삽입 로직을 구현한다.
8. 설정 탭을 추가한다.
9. 모바일 command와 ribbon fallback을 추가한다.
10. 스타일을 데스크톱/모바일에서 각각 조정한다.
11. 테스트 vault에서 실제 Daily note 생성과 열기를 검증한다.

## 테스트 계획

수동 테스트:

- 단축키로 캘린더가 열린다.
- 방향키로 날짜 선택이 이동한다.
- 월 경계에서 이전/다음 월로 자연스럽게 넘어간다.
- `Enter`로 선택 날짜의 Daily note가 현재 탭에서 열린다.
- 파일이 없으면 설정에 따라 새 Daily note가 생성된다.
- `Cmd+Enter`로 macOS에서 새 창 또는 설정된 새 leaf에 열린다.
- Windows/Linux에서는 `Ctrl+Enter`가 동일하게 동작한다.
- 모바일에서 `Calendar` 명령이 실행되고 동일한 모달이 열린다.
- 모바일에서 팝업이 화면 밖으로 넘치지 않는다.

자동 테스트 후보:

- 날짜 포맷 결과 테스트
- 주 시작 요일별 캘린더 그리드 계산 테스트
- 월 이동과 선택 날짜 보정 테스트
- Daily note 경로 생성 테스트
- 폴더 path 정규화 테스트

## 리스크와 대응

- 모바일 햄버거 메뉴에 command가 항상 원하는 위치로 노출된다는 보장이 약하다.
  - 대응: 모바일 전용 command와 ribbon icon fallback을 함께 제공한다.
- Core Daily notes 설정을 읽는 내부 API는 버전 변경에 취약할 수 있다.
  - 대응: 자체 설정을 1차 기준으로 두고, Core 설정 연동은 선택 기능으로 분리한다.
- popout window는 모바일이나 일부 환경에서 동작하지 않을 수 있다.
  - 대응: `Platform.isMobile` 또는 예외 처리로 새 탭 fallback을 적용한다.
- 날짜 포맷이 잘못되면 잘못된 파일명이 만들어질 수 있다.
  - 대응: 설정 저장 시 샘플 path를 보여주고, 금지 문자를 검증한다.

## 1차 버전 완료 기준

- 데스크톱에서 command palette와 단축키로 캘린더 팝업을 열 수 있다.
- 키보드만으로 날짜 선택과 Daily note 열기가 가능하다.
- `Enter`와 `Mod+Enter`의 열기 위치가 분리된다.
- 없는 Daily note를 자동 생성할 수 있다.
- 모바일에서 command 또는 ribbon icon으로 같은 캘린더를 열 수 있다.
- 설정에서 Daily note 폴더와 날짜 포맷을 변경할 수 있다.
