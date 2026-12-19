# Scale — Design Specification

Taken from the code. Where this file and the code disagree, the code wins. Update this file in the same PR as any change to the look.

## 1. Brand Slot

| Slot | Value |
| :--- | :--- |
| **Name** | Scale |
| **Themes** | `Classic` (default OLED dark), `Night` (red OLED dark), `Retro` (Swiss print dark) |
| **Paper & Ink** | Classic `#000000` / `#ffffff`; Night `#000000` / `#ff3b30`; Retro `#141414` / `#f2efe9` |
| **Primary Accent** | Classic `#ff9f0a` (P3 `color(display-p3 1 0.62 0.04)`); Night `#ff3b30`; Retro `#d93829` |
| **Semantic State Colours** | On-target: Classic `#30d158`, Night `#ff6961`, Retro `#88b590`; Over-target: Classic `#ff453a`, Night `#ff9a8b`, Retro `#d93829` (always paired with shape/hatch/proportion encoding) |
| **Interface Font** | `system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif` (`"Helvetica Neue", Helvetica, Arial, sans-serif` in Retro) |
| **Icon Idea** | Two-colour full-bleed Swiss balance beam over a solid triangular fulcrum (`#ff9f0a` on `#000000`, ~60% canvas) |

## 2. Colour Roles

All components reference semantic CSS custom properties defined on `html.look-<name>`:
- `--bg`, `--surface`, `--surface-2`, `--surface-3`
- `--text`, `--text-dim`, `--text-muted`
- `--border`, `--border-strong`
- `--accent`, `--accent-text`, `--accent-soft`
- `--ok`, `--ok-bg`, `--ok-border`
- `--over`, `--over-bg`, `--over-border`, `--over-stripe`
- Dev-only: `--dev-hit` (`#ffd60a`), `--dev-bad` (`#ff453a`)

## 3. Type Scale (Whole Pixels)

| Role | Size / Weight |
| :--- | :--- |
| Sheet numeric input | `40px` / `650` (`tabular-nums`) |
| Hero weight readout | `26px` / `650` (`tabular-nums`) |
| Sheet title | `18px` / `650` |
| Brand title | `17px` / `650` |
| Section heading / primary button | `14px` / `650` |
| Stat value / segment label | `13px` / `650` |
| Body / supporting text | `12px` / `500` |
| Micro labels / calendar numerals | `11px` / `600` (`tabular-nums`) |

## 4. Copy Rules
- Short, plain, warm, sentence case.
- Never use punishing words (`wrong`, `failed`, `incorrect`).
- Never append `"mode"` to theme names (`Classic`, `Night`, `Retro`).
- Keep numeric tracking concise and honest (`7d on target`, `7d balance`, `Streak`).

## 5. Motion & Interaction Laws
- Animate `transform` and `opacity` only; zero `border-radius`, `width`, `height`, `box-shadow`, `clip-path`, or `filter` animations.
- Pointer-tracked `.is-pressed` state with 8 px drag-exit cancellation (`touchDragExit`) and Web Animations spring release (`320ms cubic-bezier(0.3, 1.6, 0.5, 1)`).
- Segmented thumbs and bottom sheets use `cubic-bezier(0.32, 0.72, 0, 1)` (`380–420ms`).
- All interactive tap targets maintain a ≥ 44×44 pt hit area.
- Native `<input type="checkbox" switch>` haptics on primary non-scrolling buttons + `navigator.vibrate(10)` on Android.
- `prefers-reduced-motion: reduce` collapses durations to `1ms` and disables JS springs.
