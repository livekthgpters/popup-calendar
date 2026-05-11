# Popup Calendar Plugin 구현 계획 v2

## 1. 이번 계획의 기준

이 문서는 `popup-calendar-codex.md`와 `popup-calendar-cc.md`를 비교한 뒤, 로컬 Obsidian 셋업을 반영해 다시 작성한 구현 계획이다. 기존 파일은 수정하지 않는다.

`ctx7`로 Obsidian 개발자 문서를 확인했고, 구현 근거는 다음 API를 기준으로 둔다.

- `Plugin.addCommand(...)`: 커맨드와 기본 단축키 등록
- `Command.mobileOnly`: 모바일 전용 커맨드 등록
- `Modal`: 캘린더 팝업 구현
- `Plugin.addRibbonIcon(...)`: 리본/모바일 메뉴 fallback 진입점
- `Workspace.getLeaf(false | 'tab' | 'split' | 'window')`: 현재 탭, 새 탭, split, popout window 선택
- `WorkspaceLeaf.openFile(file, openState?)`: 선택한 Daily note 열기
- `PluginSettingTab`: 설정 화면 구현

## 2. 두 계획 비교와 채택 방향

`popup-calendar-cc.md`에서 가져올 점:

- Daily Notes와 Journals/Periodic 계열 설정을 최대한 자동으로 따른다.
- 날짜에 노트 존재 여부 dot 표시를 둔다.
- `T`, `Shift+PageUp/PageDown`, 클릭, 더블클릭, 모바일 롱프레스, 스와이프까지 UX 범위를 명확히 한다.
- 캘린더 UI를 `CalendarModal`과 `CalendarView`로 분리해 재사용성을 높인다.

`popup-calendar-codex.md`에서 유지할 점:

- 내부 API나 특정 커뮤니티 플러그인 API에 과하게 묶이지 않는다.
- 모바일 햄버거 메뉴 노출은 Obsidian 버전/플랫폼에 따라 달라질 수 있으므로 command와 ribbon fallback을 모두 둔다.
- `Mod+Enter`의 기본 동작은 사용자 요구에 맞춰 새 창을 우선하되, 모바일/미지원 환경에서는 안전하게 fallback한다.
- 자체 설정 fallback을 반드시 둔다.

최종 방향:

- 1차 구현은 외부 의존성 없이 Obsidian API와 vault 파일 접근으로 구현한다.
- 로컬 셋업에서는 Journals와 Core Daily Notes 설정이 일치하므로, `daily-notes.json` 값을 우선 기본값으로 쓰고, Journals 설정은 dot/auto-create 정책을 참고한다.
- 추후 `obsidian-daily-notes-interface` 도입은 선택 사항으로 남긴다. 현재 요구에는 직접 경로 계산과 템플릿 복사가 더 단순하고 통제 가능하다.

## 3. 로컬 Obsidian 셋업 반영

현재 열려 있는 vault:

```text
/Users/tkim/Documents/tk-obsidian
```

확인한 설정:

- Core Daily Notes: 활성화
- Journals 커뮤니티 플러그인: 활성화, 버전 `2.1.10`
- Templater: 활성화
- Theme: Minimal, 시스템 라이트/다크 모드
- Daily note folder: `Notes/Daily Notes`
- Daily note format: `YYYY-MM-DD-ddd`
- Daily note template: `Notes/Templates/00 Daily Note Template.md`
- Journals template: `Notes/Templates/00 Daily Note Template.md`
- Journals autoCreate: `true`
- Journals confirmCreation: `true`
- Journals has-note decoration: bottom center dot
- 기존 hotkey:
  - `journals::open-today's-note`: `Mod+Shift+D`
  - `editor:toggle-checklist-status`: `Mod+Enter`
  - `editor:open-link-in-new-leaf`: `Mod+Shift+Enter`
  - `Shift+Enter`: editor fold

이 플러그인의 기본 설정은 위 값을 반영한다.

```ts
const DEFAULT_SETTINGS = {
  dailyNoteFolder: 'Notes/Daily Notes',
  dateFormat: 'YYYY-MM-DD-ddd',
  templatePath: 'Notes/Templates/00 Daily Note Template.md',
  createMissingDailyNote: true,
  confirmBeforeCreate: false,
  weekStartsOn: 'monday',
  openWithEnter: 'current',
  openWithModEnter: 'window',
  openWithModShiftEnter: 'split',
  showExistingNoteDot: true,
  mobileOpenMode: 'current',
  mobileLongPressOpenMode: 'tab'
};
```

단축키 기본값은 충돌을 피해야 한다. `Mod+Shift+D`는 이미 Journals가 쓰고 있으므로 플러그인 manifest/command에는 기본 hotkey를 넣지 않고, 사용자가 Hotkeys 설정에서 지정하도록 한다. 추천 단축키는 `Mod+Alt+D` 또는 `Mod+Alt+C`로 문서화한다.

## 4. 목표 기능

데스크톱:

- 커맨드 팔레트 또는 사용자가 지정한 단축키로 캘린더 팝업을 연다.
- 팝업이 열리면 오늘 날짜에 포커스를 둔다.
- 키보드만으로 날짜를 이동한다.
- `Enter`는 현재 leaf에서 Daily note를 연다.
- `Mod+Enter`는 새 창 popout으로 Daily note를 연다.
- `Mod+Shift+Enter`는 split 또는 새 탭으로 Daily note를 연다.
- 이미 존재하는 Daily note는 dot으로 표시한다.

모바일:

- `Calendar` 리본 액션을 추가해 모바일 오른쪽 하단 메뉴/리본 메뉴에서 실행 가능하게 한다.
- 모바일 전용 command도 등록해 Obsidian command picker와 모바일 toolbar 설정 후보에 나타나게 한다.
- 날짜 탭은 현재 leaf에서 연다.
- 날짜 롱프레스는 `Menu` 기반 액션 메뉴를 띄워 현재 탭, 새 탭, split 중 선택하게 한다.
- 좌우 스와이프로 월을 이동한다.

비목표:

- 주간/월간/분기/연간 노트 생성은 1차 범위에서 제외한다.
- 외부 캘린더 연동은 제외한다.
- Journals 플러그인의 내부 UI나 private API를 직접 조작하지 않는다.

## 5. 파일 구조

```text
calendar-plugin/
  manifest.json
  package.json
  tsconfig.json
  esbuild.config.mjs
  versions.json
  styles.css
  src/
    main.ts
    calendar-modal.ts
    calendar-view.ts
    daily-note-service.ts
    settings.ts
    date-utils.ts
    mobile.ts
    types.ts
```

역할:

- `main.ts`: 플러그인 lifecycle, command, ribbon icon, setting tab 등록
- `calendar-modal.ts`: `Modal` 상속, 키보드/터치 이벤트 연결, open action dispatch
- `calendar-view.ts`: 월간 6x7 그리드 렌더링, 선택 상태, today, dot marker
- `daily-note-service.ts`: Daily note 경로 계산, 존재 여부 인덱싱, 템플릿 기반 생성, 파일 열기
- `settings.ts`: 설정 모델, 설정 로드/저장, 설정 탭
- `date-utils.ts`: moment 기반 날짜 계산, 포맷, 월/주 이동
- `mobile.ts`: long press, swipe, mobile fallback open mode 처리
- `types.ts`: `OpenMode`, `PluginSettings`, `CalendarDay` 등 공용 타입

## 6. 설정 로드 전략

우선순위:

1. 플러그인 자체 저장 설정
2. Core Daily Notes 설정과 Journals 설정에서 감지한 값
3. 로컬 셋업에 맞춘 기본값

Core Daily Notes 설정은 다음 값을 참고한다.

```json
{
  "format": "YYYY-MM-DD-ddd",
  "folder": "Notes/Daily Notes",
  "template": "Notes/Templates/00 Daily Note Template"
}
```

주의:

- Core Daily Notes의 template 값에는 `.md`가 없을 수 있다.
- Journals 설정에는 `.md`가 포함된 템플릿 경로가 있다.
- 구현에서는 템플릿 path를 resolve할 때 `.md` 유무를 모두 시도한다.

템플릿 resolve 순서:

1. 설정값 그대로 찾기
2. `.md`가 없으면 `.md`를 붙여 찾기
3. 파일이 없으면 빈 Daily note 생성
4. 생성 후 `Notice`로 템플릿 누락을 알려준다.

## 7. Daily note 생성/열기 설계

경로 계산:

```ts
const basename = moment(date).format(settings.dateFormat);
const path = normalizePath(`${settings.dailyNoteFolder}/${basename}.md`);
```

로컬 기준 예:

```text
2026-05-11 -> Notes/Daily Notes/2026-05-11-Mon.md
```

생성 절차:

1. `app.vault.getAbstractFileByPath(path)`로 파일 존재 여부 확인
2. 파일이 있고 `TFile`이면 그대로 사용
3. 파일이 없으면 parent folder 존재 여부 확인
4. folder가 없으면 `app.vault.createFolder(...)`로 필요한 폴더 생성
5. 템플릿 파일을 읽어 content 구성
6. `app.vault.create(path, content)`로 생성
7. 생성된 파일을 선택한 leaf에서 연다

템플릿 처리:

- 1차 구현은 템플릿 파일 내용을 그대로 복사한다.
- Templater가 활성화되어 있어도 Templater private API를 호출하지 않는다.
- 추후 옵션으로 `app.commands.executeCommandById('templater-obsidian:...')` 방식의 템플릿 후처리를 실험할 수 있다.

열기 모드:

```ts
type OpenMode = 'current' | 'tab' | 'split' | 'window';
```

- `current`: `app.workspace.getLeaf(false)`
- `tab`: `app.workspace.getLeaf('tab')`
- `split`: `app.workspace.getLeaf('split')`
- `window`: `app.workspace.getLeaf('window')`

fallback:

- `window`가 실패하면 `tab`
- 모바일에서 `window`는 사용하지 않고 `tab` 또는 `current`
- 파일 생성 실패 시 모달은 닫지 않고 `Notice`를 표시

## 8. 커맨드와 진입점

등록할 command:

```ts
this.addCommand({
  id: 'open-popup-calendar',
  name: 'Open popup calendar',
  callback: () => this.openCalendar()
});

this.addCommand({
  id: 'open-popup-calendar-mobile',
  name: 'Calendar',
  mobileOnly: true,
  callback: () => this.openCalendar()
});
```

리본 fallback:

```ts
this.addRibbonIcon('calendar-days', 'Calendar', () => this.openCalendar());
```

설계 판단:

- 기본 hotkey는 넣지 않는다. 로컬 hotkey 충돌이 이미 있다.
- README와 설정 화면에 추천 hotkey만 표시한다.
- 모바일 햄버거 메뉴에 강제로 특정 위치를 삽입하는 API는 쓰지 않는다.
- 모바일에서는 ribbon action이 가장 안정적인 진입점이고, command는 command picker/mobile toolbar 후보로 제공한다.

## 9. 캘린더 UX 상세

초기 상태:

- 모달 open 시 `selectedDate = today`
- `visibleMonth = selectedDate.startOf('month')`
- 오늘 날짜 버튼에 focus

키보드:

- `ArrowLeft`: -1일
- `ArrowRight`: +1일
- `ArrowUp`: -7일
- `ArrowDown`: +7일
- `PageUp`: -1개월
- `PageDown`: +1개월
- `Shift+PageUp`: -1년
- `Shift+PageDown`: +1년
- `Home`: 현재 주의 첫날
- `End`: 현재 주의 마지막 날
- `T`: 오늘로 이동
- `Enter`: `openWithEnter`
- `Mod+Enter`: `openWithModEnter`
- `Mod+Shift+Enter`: `openWithModShiftEnter`
- `Escape`: 닫기

로컬 hotkey 충돌 대응:

- 모달 내부 keydown에서는 `preventDefault()`와 `stopPropagation()`을 호출한다.
- 특히 `Mod+Enter`, `Mod+Shift+Enter`, `Shift+Enter`는 현재 Obsidian 전역/에디터 hotkey와 충돌하므로 모달이 열려 있을 때 캘린더가 우선 처리해야 한다.

마우스/터치:

- 날짜 클릭: 선택만 수행
- 날짜 더블클릭: 현재 leaf로 열기
- 모바일 날짜 탭: 현재 leaf로 열기
- 모바일 날짜 롱프레스: 액션 메뉴
- 좌우 스와이프: 이전/다음 월

접근성:

- 날짜 grid에 `role="grid"` 적용
- 날짜 버튼에 `role="gridcell"` 또는 button semantics 유지
- 선택 날짜는 `aria-selected="true"`
- 오늘은 `aria-current="date"`
- 월 라벨은 `aria-live="polite"`

## 10. Dot marker와 인덱싱

로컬 Journals 설정에는 `has-note` decoration이 bottom center dot으로 설정되어 있다. 플러그인도 같은 의미의 dot을 표시한다.

인덱싱 방식:

- 모달 open 시 Daily note folder의 markdown 파일 목록을 한 번 읽는다.
- `settings.dateFormat`으로 parse 가능한 파일만 `Set<string>`에 저장한다.
- key는 `YYYY-MM-DD`로 normalize한다.
- 생성 직후 해당 날짜 key를 Set에 추가한다.

주의:

- `Notes/Daily Notes`에는 daily note 외에 주간/월간/분기/회고 파일도 많다.
- 따라서 단순히 폴더 내 모든 파일에 dot을 찍으면 안 된다.
- `YYYY-MM-DD-ddd.md` 형식으로 parse되는 파일만 daily note로 취급한다.

## 11. 모바일 세부 계획

로컬 `app.json`의 `mobileToolbarCommands`는 현재 editor 명령 위주다. 플러그인이 사용자의 설정 파일을 자동으로 수정하지는 않는다.

대신 다음을 제공한다.

- `Calendar` 모바일 전용 command
- `calendar-days` ribbon icon
- README에 모바일 toolbar에 추가할 command ID 안내

모바일 UX:

- 모달 최대 폭은 `min(360px, calc(100vw - 24px))`
- 날짜 버튼 최소 크기 40px
- 하단 액션 bar 제공:
  - `Open`
  - `New tab`
- 물리 키보드가 있는 모바일에서는 데스크톱 keybinding도 동작하게 둔다.

## 12. 스타일 기준

Minimal 테마와 시스템 라이트/다크 모드를 기준으로 Obsidian CSS 변수를 사용한다.

사용할 변수:

- `--background-primary`
- `--background-secondary`
- `--text-normal`
- `--text-muted`
- `--text-faint`
- `--interactive-accent`
- `--interactive-hover`
- `--background-modifier-border`

UI 원칙:

- 카드처럼 과하게 꾸미지 않고 Obsidian native modal처럼 보이게 한다.
- 선택 날짜는 accent background와 명확한 focus ring을 준다.
- 오늘은 outline 또는 작은 marker로 표시한다.
- 기존 note dot은 Journals와 유사하게 bottom center 작은 원으로 표시한다.
- 모바일에서 텍스트/버튼 겹침이 없도록 grid cell 크기를 고정한다.

## 13. 구현 단계

1. Obsidian sample plugin 기반 프로젝트 셋업
2. `manifest.json` 작성
   - `id`: `popup-calendar`
   - `name`: `Popup Calendar`
   - `isDesktopOnly`: `false`
3. TypeScript/esbuild 설정
4. 설정 모델과 기본값 작성
5. Daily Notes/Core/Journals 설정 감지 함수 작성
6. `daily-note-service.ts` 작성
   - path 계산
   - folder 생성
   - template resolve
   - note 생성
   - leaf open
7. `calendar-view.ts` 작성
   - 6주 x 7일 grid
   - today/selected/outside-month/existing-note 상태
8. `calendar-modal.ts` 작성
   - keyboard handling
   - mouse/touch handling
   - mobile action bar
9. `main.ts`에서 command/ribbon/settings 연결
10. `styles.css` 작성
11. 로컬 vault에 설치해 실제 설정으로 테스트
12. README 작성

## 14. 테스트 체크리스트

로컬 셋업 기준:

- [ ] `2026-05-11` 선택 시 `Notes/Daily Notes/2026-05-11-Mon.md`가 열린다.
- [ ] 없는 날짜 선택 시 `Notes/Templates/00 Daily Note Template.md` 내용으로 새 노트가 만들어진다.
- [ ] `2026-05-04`처럼 현재 비어 있는 날짜에 새 note가 생성된다.
- [ ] `Notes/Daily Notes` 안의 주간/월간/분기 파일에는 dot marker가 잘못 붙지 않는다.
- [ ] `Mod+Shift+D`와 충돌하지 않도록 기본 hotkey가 비어 있다.
- [ ] 모달 내부 `Mod+Enter`가 editor checklist hotkey보다 우선한다.
- [ ] `Mod+Enter`가 데스크톱에서 popout window를 시도하고 실패 시 새 탭으로 fallback한다.
- [ ] 모바일에서 ribbon/menu로 Calendar를 열 수 있다.
- [ ] 모바일에서 tap과 long press가 구분된다.
- [ ] Minimal 테마 라이트/다크에서 날짜, dot, 선택 상태가 모두 보인다.

일반 테스트:

- [ ] 방향키 이동
- [ ] 월/연 이동
- [ ] 오늘 점프
- [ ] 월 경계 이동
- [ ] 윤년 2월 29일
- [ ] DST 변경일
- [ ] 템플릿 누락
- [ ] Daily note folder 누락
- [ ] 빈 vault root fallback

## 15. 리스크와 결정 사항

리스크:

- Journals 내부 API에 의존하면 버전 변경에 취약하다.
- 모바일 햄버거 메뉴 위치는 플러그인이 완전히 통제하기 어렵다.
- Templater 실행까지 자동화하면 private API나 command timing 이슈가 생길 수 있다.
- `window` leaf는 모바일이나 일부 데스크톱 환경에서 실패할 수 있다.

결정:

- 1차 버전은 Journals 설정을 읽어 기본값으로 반영하되, Journals API는 호출하지 않는다.
- 템플릿은 파일 내용을 복사하는 방식으로 시작한다.
- 모바일 메뉴는 command + ribbon fallback으로 해결한다.
- 기본 hotkey는 비워 두고 추천 hotkey만 안내한다.

## 16. 1차 완료 기준

- 로컬 vault의 Daily note 셋업을 자동 감지한다.
- 캘린더 팝업에서 키보드만으로 날짜 선택과 열기가 가능하다.
- `Enter`, `Mod+Enter`, `Mod+Shift+Enter` 동작이 분리된다.
- `YYYY-MM-DD-ddd` 포맷의 기존 Daily note에 dot이 표시된다.
- 없는 Daily note는 로컬 템플릿으로 생성된다.
- 모바일에서 Calendar 진입점과 터치 UX가 동작한다.
- 설정 화면에서 folder, format, template, open mode, dot marker를 조정할 수 있다.
