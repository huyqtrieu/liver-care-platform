# Ghép Gan — design system

Outpatient follow-up support app for liver transplant candidates and recipients — children (PELD band, under 12)
and patients aged 12 and over (MELD band) — and the transplant workflow (Khoa Gan mật tụy & Ghép gan). It supports,
and does not replace, the hospital EMR/HIS. Scope sources: `PHÂN LOẠI CHỨC NĂNG APP CHO BN VÀ NVYT.docx` and the
"App Ghép Gan" brief. Feature-to-screen map: `FEATURES.md`.

| App             | Users                                                                                  | Stack                               |
| --------------- | -------------------------------------------------------------------------------------- | ----------------------------------- |
| `apps/web`      | Doctors and nurses (triage, records, AI review), head, admin (overview, staff, export) | Next.js 16 + Tamagui                |
| `apps/mobile`   | Caregivers, doctors, nurses                                                            | Expo SDK 58 + Expo Router + Tamagui |
| `packages/ui`   | Shared components and tokens. **The only component library.**                          | Tamagui 3                           |
| `packages/core` | Types, PELD, triage rules, formatting, mock API                                        | Plain TS                            |

## Why Tamagui

It is the one library that renders the same components on React Native and on Next.js.
gluestack-ui v5 dropped Next.js (June 2026). HeroUI and React Native Reusables need two separate
packages for web and native. Any new screen must use `@liver-care/ui`. Do not add a second component kit.

## Look: the client's reference

The client supplied a reference (soft medical app) and asked the whole platform to follow it:
pale ground, white cards, medical blue, round avatars, chat bubbles, and on mobile a floating tab bar with
a round "+" button.

It is a healthcare product, so the chrome stays calm and the data carries the colour:

- **One soft blue for everyone.** Staff and families share the same muted blue. Solid blue marks only the primary action. The open nav item and tab are
  tinted (`brandSoft` with `brand` text), and counts are neutral unless they mean danger.
- **No decoration beside data.** No icon chip before a section heading, no online dot, no pill for the normal
  state ("Hoạt động", "Thành công" are quiet text; only exceptions get a `Pill`).
- **A note must add something.** No description that restates the title and no hint repeated on every row. Never
  cut the decision-support label, danger and privacy warnings, consent text, or the source of a threshold.

## Tokens (`packages/ui/src/config.ts`)

| Token                                      | Hex                               | Use                                                                                                         |
| ------------------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `brand`                                    | `#3A6CAE`                         | Primary actions, active nav, links. Muted on purpose; white text on it is 5.34:1. The logo keeps `#2563EB`. |
| `brandSoft` / `brandTint`                  | `#EBF2FA` / `#D7E5F4`             | Secondary buttons, selected rows, chart fill                                                                |
| `ink` / `inkMuted` / `inkSubtle`           | `#1B2437` / `#5F6B80` / `#5B6779` | Text levels. `inkSubtle` clears AA on both surface and paper.                                               |
| `paper`                                    | `#F3F5F9`                         | Ground                                                                                                      |
| `control`                                  | `#7F8B9E`                         | Edge of inputs and checkboxes, at least 3:1 on surface and paper. `line` stays for dividers.                |
| `surface` / `surfaceMuted`                 | `#FFFFFF` / `#F4F7FB`             | Cards / inner wells, sent chat bubbles                                                                      |
| `danger`                                   | `#B42318`                         | Needs action now, out-of-range values. Clears AA on `dangerSoft`. Never decorative.                         |
| `caution`                                  | `#AD4F08`                         | Watch. Amber-brown on purpose: yellow means jaundice and stool colour here.                                 |
| `stable`                                   | `#15803D`                         | No concern. Clears AA on `stableSoft`.                                                                      |
| `orange`, `pink`, `sky`, `mint` (+ `Soft`) |                                   | Category icon chips only, never status. `sky` (`#0369A1`) also colours video visit times.                   |
| `stageWell`, `stageControl`, `stageAlert`  |                                   | Video room only, on its dark `ink` ground                                                                   |

Elevation: `card` (soft, small), `raised` (hover, popovers), `chip` (round buttons). Shadows are neutral.
Radius scale: 4 (swatches, skeleton lines), 8 (nav rows, inner tabs), 12 (buttons, inputs, tracks), 16 (cards,
panels), round (chips, avatars). Do not add other values.

Spacing on mobile: page margin 16, page gap 20, card padding 16, list row 16 × 12 with gap 12. New code uses 4, 8, 12, 16,
20 or 24. Anything else needs a one-line comment saying why (the composer's 6px inset is the only one).

## Type

Plus Jakarta Sans, weights 400 to 700: geometric like the reference, full Vietnamese, and a `tnum`
feature. `Num` sets `tabular-nums`, so clinical figures line up. (IBM Plex Sans was used before the
reference; Be Vietnam Pro was rejected because it has no `tnum`.) Scale (px): 12, 14, 16, 18, 21, 24, 30,
36, 48. Sentence case everywhere. `Caption` defaults to 13/18px; tab-bar labels are 12px. Use 12px only
for non-essential metadata on patient surfaces — instructions and status text must stay 13px or larger.

## Components added for this look

`Avatar` (initials), `IconBadge` (round coloured chip), `IconButton` (round, optional count
badge), `Pill`, `StatCard` (number, then label and one line of context; `tone` colours it only above
zero), `SectionHead` (heading + count + action),
`SearchField`, `Icon` (Lucide, token colours), `Sparkline` and `AreaChart` (SVG, by real dates, dashed
reference limit), tinted `TabBar`, pill-track `Segmented`. Icons: `lucide-react-native` + `react-native-svg`
(aliased to `@tamagui/react-native-svg` on web); Tamagui's own v3 icon package is not stable yet.

Every field shows its name: `FieldLabel` above chips and segments, `TextField` carries its own. A list longer than about
eight choices is a `SelectField` (`apps/web/components/record/`), not chips. An action that reaches the family at once and
has no undo, such as stopping a medicine, asks first in the same row.

Mobile only, in `apps/mobile/src/lib`: `Page`, `ScreenHeader`, `ListRow`, `ApptRow`, `ScoreChip` (PELD/MELD tile) and
`CheckCircle` (round tick of a tappable row). A list card is `<Surface overflow="hidden">`; never rebuild it from a stack.
A stack that acts as a control spreads `tap(onPress)` (`lib/tap.ts`), which makes VoiceOver and TalkBack announce it. It
reads as one element, so a second button goes beside it (`ListRow` `action`), and an `aria-label` must not hide a
severity, dose or status that the row shows. Screens that load data pass `onRefresh` to `Page` and show `q.error`.
Text uses `Body`, `Heading` or `Caption`, not a raw `Text` with the same size and weight.

No coloured stripe on one edge of a card, tab or block (`borderLeftWidth` + accent colour): to make a block stand
out, give it a soft fill (`$surfaceMuted`, a tint's `Soft`) or put the state in a `Pill`/`Notice`.

## Controls and density

Controls follow the input, not the platform name. Tamagui's `touchable` media (`pointer: coarse`; always
true on native) gets the generous size; pointer devices keep the compact desktop table. Set both
`height` and `minHeight` in the primitive so the base Button `min-height` cannot win. On touch `height` is `auto` and the
table gives the `minHeight`, so a label grows with the phone's text size instead of being cut.

| Control                              | Touch               | Pointer             |
| ------------------------------------ | ------------------- | ------------------- |
| `Btn` primary / danger               | 48                  | 40                  |
| `Btn` secondary / quiet              | 44                  | 36                  |
| `Btn size="sm"`                      | 44                  | 32                  |
| `Chip`, `Segmented`, record `TabBar` | 44                  | 32                  |
| `SearchField` / `TextField`          | at least 44         | 40 / 44             |
| `IconButton`                         | 44 × 44, 20px glyph | 36 × 36, 18px glyph |

`Btn` takes `size?: 'sm' | 'md'` (default `md`); `compact` is gone. Never set `height` or icon `size` at a
call site — add a token instead. Keep the 56px tab/FAB, 66–67px medicine rows and focus-visible rings.

**Tables and narrow screens.** The admin tables use `DataTable`. Below `xl` and `md`, hide side columns with
`hideBelow`; a hidden fact that matters (record code, time, a refused access) moves under the name instead of
disappearing. Flex columns never go under 96px, and a row that still does not fit scrolls sideways. Numbers inside a
caption stay plain caption text: `Num` is for values that stand alone. A change since the last result is muted; only
the value itself turns red.

## Wellness layer

The patient home has a calm layer that yields to clinical alerts: a one-line Today summary from real
data (next appointment, doses left), the medicine and next action lead while time is small metadata,
neutral “chưa ghi hôm nay” copy for unlogged doses, search moved after the day's work, and symptom
choices grouped into Thường gặp / Dấu hiệu nguy hiểm using the existing `dangerKeys`. The patient
library defaults to Chăm sóc tại nhà; danger signs stay one tap away. The child's pale-stool alert
still replaces the opening.

The form for patients outside the PELD band (`isChild` false in `apps/mobile/src/lib/who.ts`, i.e. aged 12
and over) also has an explicit “Hôm nay không có dấu hiệu bất thường” choice. It saves a stable report
(`noSymptoms: true`) visible in the record but excluded from the triage queue and open-report counts. It is
**hidden for children** (`isChild`, under 12): they report through the stool card. Opening it to children
awaits clinical sign-off. The server rejects `noSymptoms: true` sent together with any other sign. A single home-care card links to the
existing nutrition article for the patient's age group and is hidden while the pale-stool alert is
active.

The two nutrition articles are still marked draft in `packages/core/src/articles.ts`: record their review date
before release. Remaining sign-off: the no-symptoms path for children.

## The eight principles, and where they live

1. **Visual hierarchy.** Each screen leads with the thing someone must act on. On the triage page,
   danger reports come first, the danger count comes first in the header, and red only marks
   danger. On a patient record, PELD is the first number. On the admin page, unhandled danger
   reports lead and the other stats sit beside it, smaller.
2. **Proximity.** Identity and the reason a report needs attention sit together, and actions
   sit apart from them. A caregiver's name sits next to their phone number. Each lab value sits
   next to its trend. On the stool card, colours 1–3 are grouped apart from 4–7.
3. **Optical alignment.** Figures inside step circles are nudged 1px down. Icons sit in round chips
   centred on the circle, not the glyph box. The Disclosure button's text lines up with the text edge
   through a negative margin, not with its padding box.
4. **Tabular numbers.** Every clinical number renders through `Num` (`tabular-nums`, Plus Jakarta
   Sans `tnum`). Number columns are right-aligned. Decimals use a comma (`1,60`, `38,9 °C`).
5. **Skeletons.** `SkeletonRow` copies a list row's shape: avatar, two lines, and a trailing
   number. The record page has its own `HeaderSkeleton`. The pulse stops when reduced motion is on.
6. **Empty states.** Each one says what will appear and how it gets there, and offers an action
   when there is one, for example "Xóa tìm kiếm" (clear search).
7. **Optimistic UI.** `useOptimistic` applies the change first, then sends the request. If the
   request fails, it rolls back and shows a `Notice` that says what was undone. Used for "Đã xem"
   (mark as seen), staff on/off, and on mobile for doses, symptom reports and messages. Use the dev
   button "Giả lập mất mạng" (simulate network loss) to make the next write fail.
8. **Progressive disclosure.** `Disclosure` keeps the basics visible. Uses: reviewed reports,
   labs that are not PELD inputs, advanced export columns (with a privacy warning when phone
   numbers are included).

## Domain element

The **stool colour card** (thẻ màu phân) for children: the symptom input (`StoolCardPicker`) and a 7-day
strip on staff lists (`StoolStrip`), pale days underlined in red. Patients aged 12 and over (MELD band) do not see it. The on-screen swatch is
a hint; the printed card stays the reference.

## Open decisions for the department

- Severity score: PELD under 12 years, MELD 3.0 (OPTN 2023) from 12 years, following the OPTN age rule.
- PELD formula: the app uses the classic UNOS 2002 formula. OPTN changed it on 2023-07-13, and the
  two formulas give different numbers. The department must choose one.
- Triage thresholds in `packages/core/src/triage.ts` are placeholders and need clinical sign-off. V1 spec
  (SRS FR-209): the server result is authoritative and stored with its `rulesetVersion`; offline, the app shows
  a temporary result computed from the last signed ruleset it cached, marked "tạm tính theo bộ luật vX — chờ
  xác nhận", or static safety guidance when no ruleset is cached. **Prototype today:** the result screen always
  computes triage on the device and has no "chờ xác nhận" label (`docs/04-quality/PROTOTYPE-GAPS.md` GAP-02). Open
  clinical gaps (fever after Kasai, seizures, untriaged notes, …) are tracked in `docs/04-quality/HAZARD-LOG.md`.
- V1 spec: every score, triage result and AI-review screen carries the label "Công cụ hỗ trợ — bác sĩ quyết
  định cuối cùng" (`decisionSupportLabel` in `packages/ui/src/clinical.tsx`). **Prototype today:** only
  `ScoreValue` at `large`/`hero` size shows it; queue cells, the triage result and AI review do not yet
  (GAP-07). Scores show the sample date and "thiếu dữ liệu" when inputs are not from the same draw.
- Danger-alert acknowledgement and escalation (SRS FR-1207, FR-1702): V1 spec, not in the prototype (GAP-01).
  Today the queue only has a one-tap optimistic "Đã xem". The ack screen must separate "Đã nhận (ack)" from
  "Đã xử lý" (with an outcome), show time since report, escalation level and owner, and ask for confirmation
  with undo on mobile.
- Notifications (push and local medication reminders, SRS FR-1201…FR-1208): V1 spec, not in the prototype
  (GAP-03). Lock-screen text carries no health data; the copy table per event needs legal review. The bell on
  the caregiver home screen currently opens Messages.
- `/login/activate` is the first-login consent screen ("Đồng ý sử dụng"), not an account-activation screen
  (GAP-08). Adding a family member is done at the nurses' desk in the prototype; the in-app link request in
  SRS FR-1501 is pending a decision (GAP-09).
- "Gọi khoa ngay" dials a placeholder number: a real on-call number must be configured before the M8 pilot,
  which uses real data (GAP-10). The
  caution copy "Khoa sẽ xem trong ngày" must match the review SLA and on-call hours (FR-1207, chờ khoa).
- Stool card swatches are approximate screen colours. Calibrate them against the printed card the
  department uses.
