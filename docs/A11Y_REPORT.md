# SaansSaathi — Accessibility Audit Report (WCAG 2.2 AA)

## Automated Gate (`@axe-core/playwright`)

Executed against the production Next.js build (`apps/web/tests/e2e/saanssaathi.spec.ts`) with tags `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`:

| Route                              | Critical Violations | Serious Violations | Status |
| ---------------------------------- | ------------------: | -----------------: | ------ |
| `/` (Breath Budget Home)           |                   0 |                  0 | PASS   |
| `/planner` (Smog Day Planner)      |                   0 |                  0 | PASS   |
| `/room-doctor` (Room Doctor)       |                   0 |                  0 | PASS   |
| `/swaps` (Two-Ledger Swap Engine)  |                   0 |                  0 | PASS   |
| `/emergency` (Smog Emergency Mode) |                   0 |                  0 | PASS   |
| `/circles` (Mohalla Circles)       |                   0 |                  0 | PASS   |
| `/school` (School Air Mode)        |                   0 |                  0 | PASS   |

## Implemented WCAG 2.2 AA & Inclusion Features

- **Colour-blind safe status encoding:** Every Breath Budget ring, School decision, and status badge pairs colour + distinct Lucide icon + explicit text label (`Safe`, `Watch`, `High`, `Severe`, `GO`, `MODIFY`, `NO-GO`).
- **Accessible chart alternatives:** Every Recharts visualization (`AccessibleChart`) includes a one-click **Show Data Table** toggle rendering semantic `<table>`, `<caption>`, `<th scope="col|row">` data and an `aria-label` summary.
- **Keyboard & focus:** Skip-to-main-content link, visible `3px` `:focus-visible` outlines, full keyboard reachability across navigation, modals, accordion receipts, and sliders.
- **Touch targets:** `.tap-target` enforces `>= 44px × 44px` interactive controls across mobile and desktop.
- **Elders & low-vision support:** Dedicated **Large Text** (`120%` root scale), **High Contrast** theme toggle, `prefers-reduced-motion` support, and free browser-native **Web Speech API** voice input + read-aloud output (`en-IN`, `hi-IN`, `gu-IN`, `bn-IN`, `pa-IN`, `ur-IN`).
- **Multilingual + RTL:** Full UI dictionaries for English, Hindi, Gujarati, Bengali, Punjabi, and Urdu — switching to Urdu automatically sets `<html lang="ur" dir="rtl">` (verified in Playwright E2E).
- **Live announcements:** Emergency red-flag alerts use `role="alert"`; voice copilot responses use `aria-live="polite"`.
