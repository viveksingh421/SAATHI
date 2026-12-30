# Scheme Saathi — UI Design System

A premium, fintech-inspired mobile design system for **Scheme Saathi: One Profile. Many Opportunities!**
The system is engineered for trust, simplicity, accessibility and transparency — deliberately avoiding
the dated look of typical government portals.

## 1. Brand Identity

| Role | Name | Hex | Usage |
|---|---|---|---|
| Primary | Deep Emerald Green | `#0B6B4F` | Headlines, primary actions, active states, brand mark |
| Secondary | Midnight Navy | `#10243E` | Headings on light surfaces, dark cards |
| Accent | Royal Gold | `#C9942A` | Highlights, high-match emphasis, CTAs, taglines |
| Background | Warm Ivory | `#FAF8F3` | App canvas |
| Supporting | Saffron | `#E58033` | Warnings, warm accents, sign-out |
| Supporting | Light Green | `#D9F0E2` | Success backgrounds, soft accents |

Full token definitions live in [`src/theme/colors.ts`](../src/theme/colors.ts).

### Accessibility
- Body text (`#12263F`) on Warm Ivory/white exceeds **WCAG AA** contrast.
- Royal Gold text uses the accessible dark variant (`#8C6310`) on light surfaces.
- All interactive elements meet minimum 44pt touch targets.

## 2. Typography

Two typefaces, loaded via `expo-font` (see [`App.tsx`](../App.tsx)):

- **Plus Jakarta Sans** — display/headings (trustworthy, modern, geometric).
- **DM Sans** — body/UI text (highly legible at small sizes).

Scale (defined in [`src/theme/typography.ts`](../src/theme/typography.ts)):

| Token | Size / Weight | Use |
|---|---|---|
| `hero` | 34 / ExtraBold | Splash & hero titles |
| `display` | 28 / Bold | Page hero, lockup |
| `title` | 22 / Bold | Screen titles |
| `subtitle` | 18 / SemiBold | Emphasis sub-text |
| `heading` | 16 / SemiBold | Card headings |
| `body` / `bodyMedium` / `bodyBold` | 15 / 400·500·600 | Body copy |
| `small` / `smallMedium` / `smallBold` | 13 | Secondary text |
| `caption` | 11.5 / Medium | Labels, meta |
| `overline` | 10.5 / Bold, tracked | Section eyebrows |
| `button` | 15 / SemiBold | Button labels |

## 3. Spacing, Radius & Elevation

- **Spacing** (`src/theme/spacing.ts`): 4pt scale — `xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 20`, `xxl 24`, `xxxl 32`.
- **Radius** (`src/theme/radii.ts`): `xs 6`, `sm 10`, `md 14`, `lg 18`, `xl 22`, `xxl 28`, `pill 999`.
- **Elevation** (`src/theme/shadows.ts`): subtle tiers — `sm`, `md`, `lg`, `floating`, using native elevation (Android) and shadow props (iOS/web).

## 4. Component Library

Reusable primitives in [`src/components/ui`](../src/components/ui):

| Component | File | Purpose |
|---|---|---|
| `Text` (`AppText`) | `Text.tsx` | Type-safe text with the typography scale |
| `Card` / `CardSection` | `Card.tsx` | Rounded surface with subtle shadow |
| `Button` / `TextButton` | `Button.tsx` | Primary, secondary, ghost, gold, danger; loading & disabled states |
| `InputField` / `PasswordField` | `InputField.tsx` | Labelled inputs with hint/error and visibility toggle |
| `SearchBar` | `SearchBar.tsx` | Rounded search with clear & voice affordances |
| `FilterChip` | `FilterChip.tsx` | Selectable filter pills |
| `Badge` | `Badge.tsx` | Tone-mapped status pills |
| `ProgressIndicator` / `CircleProgress` | `ProgressIndicator.tsx` | Linear & circular progress |
| `Dialog` | `Dialog.tsx` | Bottom confirmation modal |
| `Screen` / `ScreenSection` | `Screen.tsx` | Safe-area screen shell |
| `ScreenHeader` | `ScreenHeader.tsx` | Back-aware top header |
| `EmptyState` / `LoadingState` | `States.tsx` | Consistent empty & loading surfaces |

Domain components in [`src/components/domain`](../src/components/domain):

| Component | Purpose |
|---|---|
| `SchemeCard` | Scheme listing with match score, benefit, deadline |
| `DocumentCard` | Vault document with verification status |
| `NotificationCard` | Notification with category & unread dot |
| `ProfileCard` | Profile summary with completion gauge |
| `ApplicationCard` | Application tracker with stage progress |

Brand asset in [`src/components/brand/Logo.tsx`](../src/components/brand/Logo.tsx):
emerald shield glyph with a royal gold chevron, used in `Logo` and `BrandLockup`.

## 5. Navigation Architecture

- **Auth / entry stack** (`src/navigation/RootNavigator.tsx`):
  `Splash → Welcome → Onboarding | Login | Register → Main`
- **Bottom tab bar** (`src/navigation/MainTabs.tsx`): **Home · Discover · AI Assistant · Applications · Profile**
- **Push screens**: Scheme Detail, Application Detail, Document Vault, Document Detail,
  Profile Edit, Notifications, Settings, Help & Support.
- All routes are typed via `RootStackParamList` / `MainTabParamList` (`src/navigation/types.ts`).

## 6. Screens

1. **Splash** — animated brand mark + tagline.
2. **Welcome** — hero, value highlights, Get Started / Sign In / Create profile.
3. **Onboarding** — 4 swipeable slides with animated indicators.
4. **Login** — validated mobile + password, consent banner, social-style entry.
5. **Registration** — sectioned profile form with consent checkbox.
6. **Home dashboard** — greeting, profile, quick actions, in-focus tracker, suggestions, alerts.
7. **Discover** — search, category filters, sorting, highest-match hero, empty states.
8. **Profile** — verified details, completion gauge, menu, document summary.
9. **AI Assistant** — chat UI with suggestion chips and illustrative replies.
10. **Document Vault** — filterable document list with verification status and actions.

Plus detail screens: Scheme Detail, Application Detail, Document Detail, Profile Edit,
Notifications, Settings, Help & Support — all navigable, no dead buttons.

## 7. Sample Content

Realistic sample data lives in [`src/data`](../src/data): schemes, documents, applications,
notifications, profile and onboarding slides. All content is illustrative; eligibility and
benefits must always be confirmed on official government portals.
