# Ghép Gan — design system

Management app for liver transplant candidates, children and adults, and the transplant workflow
(Khoa Gan mật tụy & Ghép gan). Scope sources: `PHÂN LOẠI CHỨC NĂNG APP CHO BN VÀ NVYT.docx` and the
"App Ghép Gan" brief. Feature-to-screen map: `FEATURES.md`.

| App | Users | Stack |
|---|---|---|
| `apps/web` | Doctors (triage, records), admin (overview, staff, export) | Next.js 16 + Tamagui |
| `apps/mobile` | Caregivers, doctors, nurses | Expo SDK 58 + Expo Router + Tamagui |
| `packages/ui` | Shared components and tokens. **The only component library.** | Tamagui 3 |
| `packages/core` | Types, PELD, triage rules, formatting, mock API | Plain TS |

## Why Tamagui

It is the one library that renders the same components on React Native and on Next.js.
gluestack-ui v5 dropped Next.js (June 2026). HeroUI and React Native Reusables need two separate
packages for web and native. Any new screen must use `@gan/ui`. Do not add a second component kit.

## Look: the client's reference

The client supplied a reference (soft medical app) and asked the whole platform to follow it:
pale grey-blue ground with a faint lavender and mint wash (web), white cards with large radius and soft
wide shadows, bright medical blue, round avatars with a green online dot, colourful icons in round chips,
pill search fields, chat bubbles, and on mobile a floating tab bar with a round blue "+" button.

## Tokens (`packages/ui/src/config.ts`)

| Token | Hex | Use |
|---|---|---|
| `brand` | `#2563EB` | Primary actions, active nav, links. Darker than the reference's sky blue so white text keeps AA contrast. |
| `brandSoft` / `brandTint` | `#EAF1FE` / `#D5E4FD` | Secondary buttons, selected rows, chart fill |
| `ink` / `inkMuted` / `inkSubtle` | `#1B2437` / `#5F6B80` / `#98A2B3` | Text levels |
| `paper` | `#EEF2F7` | Ground |
| `surface` / `surfaceMuted` | `#FFFFFF` / `#F4F7FB` | Cards / inner wells, sent chat bubbles |
| `danger` | `#DC2626` | Needs action now, out-of-range values. Never decorative. |
| `caution` | `#B45309` | Watch. Amber-brown on purpose: yellow means jaundice and stool colour here. |
| `stable` | `#16A34A` | No concern |
| `orange`, `pink`, `sky`, `mint` (+ `Soft`) | | Category icon chips only, never status |

Elevation: `card` (soft, wide), `raised` (hover, popovers), `chip` (round buttons, avatars), `glow` (blue
shadow under primary buttons, active nav and the FAB). Radius: cards 22, inputs and tabs 14, buttons 12,
chips and avatars round.

## Type

Plus Jakarta Sans, weights 400 to 700: geometric like the reference, full Vietnamese, and a `tnum`
feature. `Num` sets `tabular-nums`, so clinical figures line up. (IBM Plex Sans was used before the
reference; Be Vietnam Pro was rejected because it has no `tnum`.) Scale (px): 12, 14, 16, 18, 21, 24, 30,
36, 48. Sentence case everywhere.

## Components added for this look

`Avatar` (initials, online dot), `IconBadge` (round coloured chip), `IconButton` (round, optional count
badge), `Pill`, `StatCard` (KPI with skeleton while loading), `SectionHead` (icon + heading + count),
`SearchField`, `Icon` (Lucide, token colours), `Sparkline` and `AreaChart` (SVG, by real dates, dashed
reference limit), pill `TabBar`, pill-track `Segmented`. Icons: `lucide-react-native` + `react-native-svg`
(aliased to `@tamagui/react-native-svg` on web); Tamagui's own v3 icon package is not stable yet.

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
strip on staff lists (`StoolStrip`), pale days underlined in red. Adults do not see it.

## Open decisions for the department

- Severity score: PELD under 12 years, MELD 3.0 (OPTN 2023) from 12 years, following the OPTN age rule.
- PELD formula: the app uses the classic UNOS 2002 formula. OPTN changed it on 2023-07-13, and the
  two formulas give different numbers. The department must choose one.
- Triage thresholds in `packages/core/src/triage.ts` are placeholders and need clinical sign-off.
- Stool card swatches are approximate screen colours. Calibrate them against the printed card the
  department uses.
